export const POOL = "B5EwJVDuAauzUEEdwvbuXzbFFgEYnUqqS37TUM1c4PQA";
export const CYCLE_START = 1796276412;
export const WALLETS = ["7UzTyGbM5Ei83BV5UxBcqbxQdjauDGYrkNZ4M8pd6sNd", "9pToYgJPTw4UBvCZTuphm35xAKDH4kojcvcRkucecvQL"];
// Aberturas históricas decodificadas de transações finalizadas da Orca.
export const SEED = [
  {
    "position": "78Mx8Gq5tNfzYVUGUpxJSdWF7eRwVVv6hsHdJArgwtw2",
    "owner": "7UzTyGbM5Ei83BV5UxBcqbxQdjauDGYrkNZ4M8pd6sNd",
    "signature": "mLrHVXL73UKqxNkrrvTQBmLU1skTydo7f31ri8ZmB4XCNxLQdLmcDqJTXmHGU5L3Y2MhFEn5Ug793T89s9Un6YV",
    "time": 1796276412,
    "slot": 476856934,
    "tickLower": -90912,
    "tickUpper": -89712,
    "funded": true
  },
  {
    "position": "Cpm1tBQftghkhNA2FpEh4MB7fLensxgxoM4qopVAhugx",
    "owner": "7UzTyGbM5Ei83BV5UxBcqbxQdjauDGYrkNZ4M8pd6sNd",
    "signature": "3eHEWyECdz763RynU8ZKYRuBQNAo1vYQHcbAr2tiQCdzoehcPAR28QKH62hA4LyWLj56iS5PeGNgRkH3JhAYRHTM",
    "time": 1796319611,
    "slot": 477058029,
    "tickLower": -90552,
    "tickUpper": -89368,
    "funded": true
  },
  {
    "position": "7Qfm87VYruLmnnFQ6xUn7M6Ba7r31paBABaPbX3wpUEj",
    "owner": "7UzTyGbM5Ei83BV5UxBcqbxQdjauDGYrkNZ4M8pd6sNd",
    "signature": "32K17Pp1xWtTdT9Mahj3g1hwdYMyYYESqBsZfjYtPy4TiN2mc43EM6pLiYmmcikPfShdCBNRCdALbBE2W1X7EQEs",
    "time": 1796371445,
    "slot": 477299843,
    "tickLower": -89832,
    "tickUpper": -88832,
    "funded": true
  },
  {
    "position": "9c3AdwdVuuYao853L5dy3P3kpRQNdgWgUR7LuQ4BRYG4",
    "owner": "7UzTyGbM5Ei83BV5UxBcqbxQdjauDGYrkNZ4M8pd6sNd",
    "signature": "3cKZzdRQeznzEgAZNfZYRXurEp4QuSGTs6cQPsjDqRaJcSectWuEb6KPTRDo4mMwgLLT3NbGyi7jntTP7mxVthZB",
    "time": 1796391258,
    "slot": 477392343,
    "tickLower": -90432,
    "tickUpper": -89032,
    "funded": true
  },
  {
    "position": "3eqeZtxh8XYKWmQTTfN3Jr1A7DLmktoVbrVhcsrrXVNM",
    "owner": "7UzTyGbM5Ei83BV5UxBcqbxQdjauDGYrkNZ4M8pd6sNd",
    "signature": "5zQ92bPDM5RqQSZxLuHAJQBoCi5GMZMdhL6KFdpVxKwMSCJo9HtNemL7BYmPZPtFfxuamNYP7xTxUxuFugv5YuD2",
    "time": 1796557831,
    "slot": 478171095,
    "tickLower": -90192,
    "tickUpper": -88184,
    "funded": true
  },
  {
    "position": "3fb8PbNf6ugC2PcVYjuZXjXJqWtQfdcTQagYM3aiSUFy",
    "owner": "9pToYgJPTw4UBvCZTuphm35xAKDH4kojcvcRkucecvQL",
    "signature": "3QnU5xYWATvp5cMs83hK6wtVozBBhcyVLbD8EPmkKMbku5N1oGYFxe3cAATjXeU88YQFn3edqWFbEaKuvCsAVA6v",
    "time": 1796565059,
    "slot": 478204856,
    "tickLower": -90384,
    "tickUpper": -88176,
    "funded": true
  },
  {
    "position": "aTXd8GgJ46ynKksj3xuv5jbiLunkddB6JgBnJw8oAaN",
    "owner": "9pToYgJPTw4UBvCZTuphm35xAKDH4kojcvcRkucecvQL",
    "signature": "dWw6MsYZLkVqGe6adJbczK5G5emwd9jgComXUVyjPqEZee99f2qXc4fQKdB8EX61skTTyMc6bTnnVyBfs39VEet",
    "time": 1796979772,
    "slot": 480144831,
    "tickLower": -91064,
    "tickUpper": -89056,
    "funded": true
  }
];

const PROGRAM = "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc";
const OPEN = {
  "87802f4d0f98f031": {offset:9,poolIndex:5,posIndex:2},
  "f21d86303a6e0e3c": {offset:10,poolIndex:6,posIndex:2},
  "d42f5f5c726683fa": {offset:8,poolIndex:5,posIndex:2}
};
const RESET = "a47bb48dc264a0af";
const INCREASE = {"2e9cf3760dcdfbb2":3,"851d59df45eeb00a":5,"effb097cd2c6352b":5,"dfcf453ec78e82fd":5};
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
export function parseRangeTransaction(tx,signature){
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
const key = e => e.position+":"+e.signature;
const ordered = (a,b) => a.slot-b.slot || (a.order??0)-(b.order??0) || a.signature.localeCompare(b.signature);
const valid = e => e && WALLETS.includes(e.owner)&&typeof e.signature==="string"&&typeof e.position==="string"&&Number.isFinite(e.slot)&&e.time>=CYCLE_START&&Number.isInteger(e.tickLower)&&Number.isInteger(e.tickUpper)&&e.tickLower>=-443636&&e.tickUpper<=443636&&e.tickLower<e.tickUpper;
export function mergeRangeLogs(a,b){
  const rows=new Map(SEED.map(e=>[key(e),e]));
  for(const source of [a,b]){
    for(const e of source?.entries||[]){
      if(!valid(e))continue;
      const old=rows.get(key(e));rows.set(key(e),{...e,funded:!!(old?.funded||e.funded)});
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
export function rangeRows(log){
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
export function applyTransactions(previous,changes){
  const log=mergeRangeLogs(previous),entries=new Map(log.entries.map(e=>[key(e),e]));
  for(const change of [...changes].sort(ordered)){
    if(change.kind==="fund"){
      const match=[...entries.values()].filter(e=>e.position===change.position&&ordered(e,change)<=0).sort(ordered).at(-1);
      if(match&&!match.funded)entries.set(key(match),{...match,funded:true});
    }else if(valid(change)){
      const old=entries.get(key(change));
      entries.set(key(change),{...change,funded:!!(change.funded||old?.funded)});
    }
  }
  return {...log,entries:[...entries.values()].sort(ordered)};
}
export async function scanRangeLog(previous,rpc){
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
  return {...log,checkedAt:new Date().toISOString()};
}
