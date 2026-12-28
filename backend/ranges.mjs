export function createRanges(config){
const POOL = "B5EwJVDuAauzUEEdwvbuXzbFFgEYnUqqS37TUM1c4PQA";
const CYCLE_START = 1796276412;
const WALLETS = config.wallets;
// Aberturas históricas decodificadas de transações finalizadas da Orca.
const SEED = config.rangeSeed;

const PROGRAM = "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc";
const OPEN = {
  "87802f4d0f98f031": {offset:9,poolIndex:5,posIndex:2},
  "f21d86303a6e0e3c": {offset:10,poolIndex:6,posIndex:2},
  "d42f5f5c726683fa": {offset:8,poolIndex:5,posIndex:2}
};
const RESET = "a47bb48dc264a0af";
const INCREASE = {"2e9cf3760dcdfbb2":3,"851d59df45eeb00a":5,"effb097cd2c6352b":5,"dfcf453ec78e82fd":5};
const DECREASE = {"a026d06f68445c01":3,"3a7fbc3e4f52c460":5};
const FEES = {"a498cf631eba13b6":2,"cf755fbfe5b4e20f":2};
const MINTS = ["So11111111111111111111111111111111111111112","3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh"];
const OPENING_SECONDS = 300;

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const asHex = bytes => [...bytes].map(b=>b.toString(16).padStart(2,"0")).join("");
function decode58(s){
  let n=0n;
  for(const c of s){const i=ALPHABET.indexOf(c);if(i<0)throw Error("base58 inválido");n=n*58n+BigInt(i);}
  const out=[];while(n){out.unshift(Number(n&255n));n>>=8n;}
  for(let i=0;i<s.length&&s[i]==="1";i++)out.unshift(0);
  return Uint8Array.from(out);
}
function ticks(data,offset){
  if(data.length<offset+8)return null;
  const v=new DataView(data.buffer,data.byteOffset,data.byteLength);
  const tickLower=v.getInt32(offset,true),tickUpper=v.getInt32(offset+4,true);
  return tickLower>=-443636&&tickUpper<=443636&&tickLower<tickUpper?{tickLower,tickUpper}:null;
}
function instructions(tx){
  const outer=tx.transaction?.message?.instructions||[];
  const inner=new Map((tx.meta?.innerInstructions||[]).map(x=>[x.index,x.instructions]));
  return outer.flatMap((ix,i)=>[ix,...(inner.get(i)||[])]);
}
function parseRangeTransaction(tx,signature){
  if(!tx||tx.meta?.err||!Number.isFinite(tx.blockTime)||tx.blockTime<CYCLE_START)return [];
  const result=[];
  for(const [order,ix] of instructions(tx).entries()){
    if(ix.programId!==PROGRAM||typeof ix.data!=="string"||!Array.isArray(ix.accounts))continue;
    const a=ix.accounts, data=decode58(ix.data), method=asHex(data.slice(0,8));
    const open=OPEN[method],reset=method===RESET;
    if(open||reset){
      const p=reset?{offset:8,poolIndex:2,posIndex:3}:open;
      const owner=a[1],position=a[p.posIndex],range=ticks(data,p.offset);
      if(a[p.poolIndex]!==POOL||!WALLETS.includes(owner)||!position||!range)continue;
      result.push({position,owner,signature,time:tx.blockTime,slot:tx.slot,order,...range,funded:reset,kind:reset?"reset":"open"});
    }else if(Object.hasOwn(INCREASE,method)&&a[0]===POOL){
      // Orca liquidity instructions index the position at 3 (v1) or 5 (v2).
      const position=a[INCREASE[method]];
      if(position)result.push({kind:"fund",position,signature,time:tx.blockTime,slot:tx.slot,order});
    }
  }
  return result;
}
// Confirm only actual SPL transfers into the two Orca pool vaults, scoped to
// the relevant position and liquidity instruction. Never use maxima or wallet balances.
function rangeFundingEvents(tx, position, signature){
  if(!tx?.meta||tx.meta.err)return [];
  const message=tx.transaction.message, mintByAccount=new Map();
  for(const balance of [...(tx.meta.preTokenBalances||[]),...(tx.meta.postTokenBalances||[])]){
    const key=message.accountKeys[balance.accountIndex];
    mintByAccount.set(typeof key==="string"?key:key.pubkey,balance.mint);
  }
  const events=[];
  for(const [index,outer] of (message.instructions||[]).entries()){
    const inner=tx.meta.innerInstructions?.find(group=>group.index===index)?.instructions||[];
    const group=[{...outer,stackHeight:1},...inner];
    for(const [ordinal,ix] of group.entries()){
      if(ix.programId!==PROGRAM||!ix.data)continue;
      const method=asHex(decode58(ix.data).slice(0,8)), a=ix.accounts||[];
      const posIndex=INCREASE[method]??DECREASE[method]??FEES[method];
      if(a[0]!==POOL||posIndex==null||a[posIndex]!==position)continue;
      if(Object.hasOwn(DECREASE,method)||Object.hasOwn(FEES,method)){
        events.push({kind:"stop",signature,time:tx.blockTime,slot:tx.slot,order:index*10000+ordinal});
        continue;
      }
      const vaults=posIndex===3?[a[7],a[8]]:[a[11],a[12]];
      const raw=[0n,0n];
      for(let n=ordinal+1;n<group.length;n++){
        const child=group[n];
        if(child.stackHeight && child.stackHeight<=(ix.stackHeight??1))break;
        const parsed=child.parsed;
        if(!["transfer","transferChecked"].includes(parsed?.type))continue;
        const info=parsed.info,token=vaults.indexOf(info.destination);
        if(token<0)continue;
        const mint=info.mint||mintByAccount.get(info.destination);
        if(mint!==MINTS[token])throw Error("Mint do depósito não confirmado");
        raw[token]+=BigInt(info.tokenAmount?.amount??info.amount);
      }
      if(raw.every(n=>n===0n))throw Error("Depósito sem transferências confirmadas");
      events.push({kind:"deposit",signature,time:tx.blockTime,slot:tx.slot,
        order:index*10000+ordinal,sol:Number(raw[0])/1e9,btc:Number(raw[1])/1e8});
    }
  }
  return events;
}
function openingSnapshot(events){
  const orderedEvents=[...events].sort((a,b)=>a.slot-b.slot||a.order-b.order);
  const first=orderedEvents.find(e=>e.kind==="deposit");
  if(!first)return null;
  let sol=0,btc=0,completedAt=first.time;
  const signatures=[];
  for(const e of orderedEvents.slice(orderedEvents.indexOf(first))){
    if(e.time>first.time+OPENING_SECONDS||e.kind==="stop")break;
    if(e.kind!=="deposit")continue;
    sol+=e.sol;btc+=e.btc;completedAt=e.time;signatures.push(e.signature);
  }
  return {sol:Number(sol.toFixed(9)),btc:Number(btc.toFixed(8)),completedAt,
    signatures:[...new Set(signatures)],source:"opening-deposits"};
}
const validOpening=o=>o&&Number.isFinite(o.sol)&&o.sol>=0&&Number.isFinite(o.btc)&&o.btc>=0&&o.sol+o.btc>0&&Number.isFinite(o.completedAt)&&Array.isArray(o.signatures)&&o.signatures.length>0;

async function fetchOpening(entry,rpc){
  // The entry may be funded in a later transaction. Use the position history,
  // including the open/reset transaction, and stop before later fee collection.
  let before,rows=[];
  for(let page=0;;page++){
    if(page>=50)throw Error("Histórico de abertura incompleto");
    const chunk=await rpc("getSignaturesForAddress",[entry.position,{limit:100,until:entry.signature,...(before?{before}:{}),commitment:"finalized"}]);
    if(!Array.isArray(chunk))throw Error("Histórico de abertura indisponível");
    rows.push(...chunk.filter(r=>r.slot>=entry.slot));
    if(chunk.length<100)break;
    before=chunk.at(-1).signature;
  }
  rows.push({signature:entry.signature,slot:entry.slot,blockTime:entry.time});
  rows=rows.reverse();
  let events=[],first=null;
  for(const row of rows){
    if(row.err)continue;
    if(first!==null && row.blockTime>first+OPENING_SECONDS)break;
    const tx=await rpc("getTransaction",[row.signature,{encoding:"jsonParsed",maxSupportedTransactionVersion:0,commitment:"finalized"}]);
    if(!tx)throw Error("Transação de abertura indisponível");
    if(row.signature!==entry.signature&&parseRangeTransaction(tx,row.signature).some(e=>e.position===entry.position&&e.kind==="reset"))break;
    const decoded=rangeFundingEvents(tx,entry.position,row.signature);
    events.push(...decoded);
    if(first===null)first=decoded.find(e=>e.kind==="deposit")?.time??null;
    if(first!==null&&decoded.some((e,i)=>e.kind==="stop"&&(!decoded.some(x=>x.kind==="deposit")||decoded.slice(0,i).some(x=>x.kind==="deposit"))))break;
  }
  // Wait until all initial deposits can have finalized before freezing a snapshot.
  if(first===null||Date.now()/1000<first+OPENING_SECONDS+60)return null;
  return openingSnapshot(events);
}
async function enrichRangeOpenings(log,rpc){
  const merged=mergeRangeLogs(log);
  for(const entry of merged.entries){
    if(!entry.funded||validOpening(entry.opening))continue;
    try{
      const opening=await fetchOpening(entry,rpc);
      if(validOpening(opening))entry.opening=opening;
    }catch(e){/* leave absent, so a later refresh retries instead of showing 0 */}
  }
  return merged;
}

const key = e => e.position+":"+e.signature;
const ordered = (a,b) => a.slot-b.slot || (a.order??0)-(b.order??0) || a.signature.localeCompare(b.signature);
const valid = e => e && WALLETS.includes(e.owner)&&typeof e.signature==="string"&&typeof e.position==="string"&&Number.isFinite(e.slot)&&e.time>=CYCLE_START&&Number.isInteger(e.tickLower)&&Number.isInteger(e.tickUpper)&&e.tickLower>=-443636&&e.tickUpper<=443636&&e.tickLower<e.tickUpper;
function mergeRangeLogs(a,b){
  const rows=new Map(SEED.map(e=>[key(e),e]));
  for(const source of [a,b]){
    for(const e of source?.entries||[]){
      if(!valid(e))continue;
      const old=rows.get(key(e));rows.set(key(e),{...old,...e,funded:!!(old?.funded||e.funded),opening:validOpening(old?.opening)?old.opening:validOpening(e.opening)?e.opening:undefined});
    }
  }
  // A checkpoint covers every signature up to that block, after a successful full scan.
  const cursors={};
  for(const owner of WALLETS){
    const initial=[...SEED].reverse().find(e=>e.owner===owner);
    cursors[owner]={signature:initial.signature,slot:initial.slot};
    for(const s of [a,b]){
      const c=s?.cursors?.[owner];if(c?.signature&&Number.isFinite(c.slot)&&c.slot>=cursors[owner].slot)cursors[owner]=c;
    }
  }
  const checkedAt=[a?.checkedAt,b?.checkedAt].filter(Boolean).sort().at(-1)||null;
  return {version:1,pool:POOL,cycleStart:CYCLE_START,entries:[...rows.values()].sort(ordered),cursors,checkedAt};
}
function rangeRows(log){
  let previous=null,count=0;
  return mergeRangeLogs(log).entries.filter(e=>e.funded).map(e=>{
    const prices=[0.1/Math.pow(1.0001,e.tickLower),0.1/Math.pow(1.0001,e.tickUpper)].sort((a,b)=>a-b);
    const changed=!!previous&&(previous.tickLower!==e.tickLower||previous.tickUpper!==e.tickUpper);
    if(changed)count++;
    const row={...e,lower:prices[0],upper:prices[1],percent:100*(prices[1]-prices[0])/(prices[1]+prices[0]),changed,number:changed?count:null,initial:!previous,walletChanged:!!previous&&previous.owner!==e.owner};
    previous=e;
    return row;
  });
}
function applyTransactions(previous,changes){
  const log=mergeRangeLogs(previous),entries=new Map(log.entries.map(e=>[key(e),e]));
  for(const change of [...changes].sort(ordered)){
    if(change.kind==="fund"){
      const match=[...entries.values()].filter(e=>e.position===change.position&&ordered(e,change)<=0).sort(ordered).at(-1);
      if(match&&!match.funded)entries.set(key(match),{...match,funded:true});
    }else if(valid(change)){
      const old=entries.get(key(change));
      entries.set(key(change),{...old,...change,funded:!!(change.funded||old?.funded),opening:old?.opening});
    }
  }
  return {...log,entries:[...entries.values()].sort(ordered)};
}
async function scanRangeLog(previous,rpc){
  let log=mergeRangeLogs(previous);
  // Scan each known wallet, not a single position NFT, so fresh range NFTs are discovered automatically.
  for(const owner of WALLETS){
    const cursor=log.cursors[owner];
    let before,all=[];
    for(let page=0;;page++){
      if(page>=100)throw Error("Paginação incompleta do histórico; sem atualizar cursor");
      const list=await rpc("getSignaturesForAddress",[owner,{limit:100,until:cursor.signature,...(before?{before}:{}),commitment:"finalized"}]);
      if(!Array.isArray(list))throw Error("Histórico da carteira indisponível");
      all.push(...list);
      if(list.length<100)break;
      before=list.at(-1).signature;
    }
    const changes=[];
    for(const row of all.reverse()){
      if(row.err||row.slot<cursor.slot||row.signature===cursor.signature)continue;
      const tx=await rpc("getTransaction",[row.signature,{encoding:"jsonParsed",maxSupportedTransactionVersion:0,commitment:"finalized"}]);
      if(!tx)throw Error("Transação ainda indisponível; tentativa posterior");
      changes.push(...parseRangeTransaction(tx,row.signature));
    }
    log=applyTransactions(log,changes);
    const head=all.at(-1);
    if(head&&head.slot>=cursor.slot)log.cursors[owner]={signature:head.signature,slot:head.slot};
  }
  return enrichRangeOpenings({...log,checkedAt:new Date().toISOString()},rpc);
}


return {POOL,scanRangeLog,rangeRows,mergeRangeLogs};
}
