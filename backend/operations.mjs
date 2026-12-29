// All raw transaction processing stays inside the Worker.
export function createOperations(config,rpc,request=fetch) {
  const txOptions={encoding:'jsonParsed',commitment:'finalized',maxSupportedTransactionVersion:0};
  const accountOptions={encoding:'base64',commitment:'finalized'};
  const read=signature=>rpc('getTransaction',[signature,txOptions]);
  const history=(address,opts={})=>rpc('getSignaturesForAddress',[address,{limit:100,commitment:'finalized',...opts}]);
  const payerOf=tx=>typeof tx?.transaction?.message?.accountKeys?.[0]==='string'?tx.transaction.message.accountKeys[0]:tx?.transaction?.message?.accountKeys?.[0]?.pubkey;
  const recWsol='So11111111111111111111111111111111111111112';
  const recWbtc=config.wbtcMint;
    function recSwapRatio(tx,owner){
      if(!tx?.meta||tx.meta.err||!(/swap|route/i.test((tx.meta.logMessages||[]).join(" "))))return null;
      const keys=tx.transaction.message.accountKeys.map(k=>typeof k==="string"?k:k.pubkey);
      const instructions=[...tx.transaction.message.instructions,...(tx.meta.innerInstructions||[]).flatMap(i=>i.instructions)];
      const accounts=new Map();
      for(const balance of [...(tx.meta.preTokenBalances||[]),...(tx.meta.postTokenBalances||[])])accounts.set(keys[balance.accountIndex],{mint:balance.mint,owner:balance.owner});
      for(const ix of instructions){
        const p=ix.parsed;if(!p||!/^initializeAccount/.test(p.type))continue;
        const info=p.info;if(info.account&&info.mint&&info.owner)accounts.set(info.account,{mint:info.mint,owner:info.owner});
      }
      const totals=new Map([[recWsol,0],[recWbtc,0]]);
      for(const ix of instructions){
        const p=ix.parsed;if(!p||!["transfer","transferChecked"].includes(p.type))continue;
        const x=p.info,src=accounts.get(x.source),dst=accounts.get(x.destination),mint=x.mint||src?.mint||dst?.mint;
        if(!totals.has(mint))continue;
        const amount=Number(x.tokenAmount?.amount??x.amount)/(mint===recWsol?1e9:1e8);
        if(!Number.isFinite(amount))continue;
        totals.set(mint,totals.get(mint)+amount*((dst?.owner===owner?1:0)-(src?.owner===owner?1:0)));
      }
      const sol=totals.get(recWsol),btc=totals.get(recWbtc);
      return sol<0&&btc>0?{sol:-sol,btc,ratio:-sol/btc}:null;
    }
    async function recMinute(symbol,time){
      const bucket=Math.floor(time/60)*60;
      const start=new Date(bucket*1000).toISOString(),end=new Date((bucket+60)*1000).toISOString();
      const url="https://api.exchange.coinbase.com/products/"+symbol+"-USD/candles?granularity=60&start="+encodeURIComponent(start)+"&end="+encodeURIComponent(end);
      const response=await request(url,{signal:AbortSignal.timeout(7000)});
      if(!response.ok)throw Error("Preço histórico indisponível");
      const rows=await response.json(),row=rows.find(r=>r[0]===bucket);
      if(!(Number(row?.[4])>0))throw Error("Vela de 1 min indisponível");
      return Number(row[4]);
    }
  async function recovery(){
    const recOpening={time:1796276412,btc:57500,sol:68.5,approx:true};
    let time=recOpening.time,swap=null,sig=config.recSig;
    const tx=await read(sig);
    if(tx?.meta&&!tx.meta.err&&tx.blockTime){
      time=tx.blockTime;
      const owner=payerOf(tx);
      if(config.wallets.includes(owner)){
        swap=recSwapRatio(tx,owner);
        if(!swap)for(const row of (await history(owner,{before:sig,limit:15})||[]).filter(r=>!r.err&&r.blockTime>=time-900&&r.blockTime<=time)){
          const old=await read(row.signature),candidate=recSwapRatio(old,owner);
          if(candidate){swap=candidate;time=old.blockTime||time;break;}
        }
      }
    }
    let entry=recOpening;
    try{const [btc,sol]=await Promise.all([recMinute('BTC',time),recMinute('SOL',time)]);entry={btc,sol,time,approx:false};}catch{}
    return {entry,swap};
  }
  let costRows=new Map(),netPayers=new Map();
  const start=config.netStart;
  function register(sig,time,label,fee=null,position='',candidate=false){
    if(typeof sig!=='string'||!(time>=start))return;
    const old=costRows.get(sig);
    if(old&&!old.candidate&&candidate)return;
    costRows.set(sig,{sig,time,label,fee:Number.isSafeInteger(fee)&&fee>=0?fee:old?.fee??null,position:position||old?.position||'',candidate});
  }
  async function costs(ledger,ranges,knownOnly=false,previous=[]){
    for(const row of previous)register(row.sig,row.time,row.label,row.fee,row.position,row.candidate);
    for(const [sig,time,fee,kind,pos] of config.networkSeeds)
      register(sig,time,({fees:'Coleta',migration:'Migração de carteira',reinvestSwap:'Reaplicação com swap'})[kind]||'Montagem / liquidez',fee,pos);
    for(const e of config.pastPositions)register(e.signature,e.time,e.kind==='fee-reinvestment'?'Coleta':'Mudança de faixa / carteira',null,e.position);
    for(const e of config.archivedFeeDeposits)register(e.signature,e.time,'Reaplicação');
    for(const e of ledger?.events||[])register(e.signature,e.time,costRows.get(e.signature)?.label||(e.kind==='withdrawal'?'Retirada / faixa':e.kind==='fees'?'Coleta':'Liquidez'),Number.isFinite(e.transactionFeeSol)?Math.round(e.transactionFeeSol*1e9):null,config.position);
    for(const [sig] of config.externalDeposits)if(costRows.has(sig))costRows.get(sig).label='Aporte';
    let failures=0,requests=0;
    // Bound each read-only batch. Retry later rather than fake totals.
    const checked=async sig=>{if(requests++>=40){failures++;return null;}try{const tx=await read(sig);return tx?.meta&&Number.isSafeInteger(tx.meta.fee)&&tx.transaction.signatures[0]===sig?tx:null;}catch{failures++;return null;}};
    for(const row of costRows.values())if(row.fee===null&&failures<3){const tx=await checked(row.sig);if(tx){row.fee=tx.meta.fee;row.time=tx.blockTime||row.time;}}
    if(!knownOnly&&failures<3){
      const positions=[...new Set([...config.networkSeeds.map(x=>x[4]),config.position,...(ranges?.entries||[]).map(x=>x.position)].filter(Boolean))];
      for(const pos of positions){
        try{
          if(!netPayers.has(pos)){
            const sample=config.networkSeeds.find(x=>x[4]===pos)|| (ranges?.entries||[]).filter(x=>x.position===pos).map(x=>[x.signature])[0];
            if(sample){const payer=payerOf(await checked(sample[0]));if(config.wallets.includes(payer))netPayers.set(pos,payer);}
          }
          if(!netPayers.has(pos))continue;
          for(const item of await history(pos)){
            if(failures>=3)break;
            if(!item.blockTime||item.blockTime<start||costRows.has(item.signature))continue;
            const tx=await checked(item.signature);
            if(!tx||payerOf(tx)!==netPayers.get(pos))continue;
            const logs=tx.meta.logMessages?.join(' ')||'';
            const label=tx.meta.err?'Tentativa falha':/ClosePosition|DecreaseLiquidity/.test(logs)?'Retirada / faixa':/IncreaseLiquidity|OpenPosition/.test(logs)?'Montagem / liquidez':/CollectFees/.test(logs)?'Coleta':'Outra operação';
            register(item.signature,item.blockTime,label,tx.meta.fee,pos,label==='Outra operação');
          }
        }catch{failures++;}
        if(failures>=3)break;
      }
      for(const payer of new Set(netPayers.values())){
        if(failures>=3)break;
        try{
          const times=[...costRows.values()].filter(r=>!r.candidate&&netPayers.get(r.position)===payer).map(r=>r.time);
          for(const item of await history(payer,{limit:500})){
            if(failures>=3)break;
            if(costRows.has(item.signature)||item.blockTime<start||!times.some(time=>Math.abs(time-item.blockTime)<=1800))continue;
            const tx=await checked(item.signature);
            if(!tx||payerOf(tx)!==payer)continue;
            const logs=tx.meta.logMessages?.join(' ')||'';
            const wbtc=[...(tx.meta.preTokenBalances||[]),...(tx.meta.postTokenBalances||[])].some(b=>b.mint===config.wbtcMint);
            if(!wbtc&&!/swap|route/i.test(logs))continue;
            register(item.signature,item.blockTime,(/swap|route/i.test(logs)?'Possível swap':'Movimento WBTC')+(tx.meta.err?' (falhou)':''),tx.meta.fee,'',true);
          }
        }catch{failures++;}
      }
    }
    return {rows:[...costRows.values()],complete:failures===0,knownOnly};
  }
  const confirmed=new Map();
  const discriminator=data=>{
    const alphabet='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';let n=0n;
    for(const c of data){const v=alphabet.indexOf(c);if(v<0)return '';n=n*58n+BigInt(v);}
    const bytes=[];while(n){bytes.unshift(Number(n&255n));n>>=8n;}
    for(const c of data){if(c!=='1')break;bytes.unshift(0);}
    return bytes.slice(0,8).map(b=>b.toString(16).padStart(2,'0')).join('');
  };
  async function lifecycle(rows,ledger){
    const last=rows.at(-1);
    if(!last)return rows;
    let active=null;
    try{
      const account=(await rpc('getAccountInfo',[last.position,accountOptions]))?.value;
      const bytes=account?.data?.[0]?Uint8Array.from(atob(account.data[0]),c=>c.charCodeAt(0)):null;
      if(account===null)active=false;
      else if(bytes?.length>=88&&account.owner===config.program){
        const dv=new DataView(bytes.buffer),liquidity=bytes.slice(72,88).some(x=>x!==0);
        active=liquidity&&dv.getInt32(88,true)===last.tickLower&&dv.getInt32(92,true)===last.tickUpper;
      }
    }catch{}
    const result=[];
    for(const [i,row] of rows.entries()){
      const next=rows.slice(i+1).find(n=>n.position===row.position),key=row.position+':'+row.signature;
      const seed=config.pastPositions.filter(e=>e.position===row.position&&e.kind==='range-migration'&&e.time>=row.time&&(!next||e.time<=next.time)).sort((a,b)=>a.time-b.time)[0];
      let close=confirmed.get(key)||(seed?{closedAt:seed.time,closeSignature:seed.signature}:null);
      if(next?.kind==='reset'&&(!close||next.time<close.closedAt))close={closedAt:next.time,closeSignature:next.signature};
      if(!close&&!(i===rows.length-1&&active!==false)){
        try{
          let before;
          for(let page=0;page<3&&!close;page++){
            const list=await history(row.position,{until:row.signature,...(before?{before}:{})});
            if(!Array.isArray(list)||!list.length)break;
            for(const item of list){
              if(item.err||!Number.isFinite(item.blockTime)||item.blockTime<row.time||next&&item.blockTime>next.time)continue;
              const tx=await read(item.signature);
              if(!tx||tx.meta?.err||!Number.isFinite(tx.blockTime))continue;
              const ix=[...(tx.transaction?.message?.instructions||[]),...(tx.meta?.innerInstructions||[]).flatMap(g=>g.instructions||[])];
              if(ix.some(v=>v.programId===config.program&&v.accounts?.includes(row.position)&&v.data&&['7b86510031446262','01b6873b9b1963df','2924d8f51b556743'].includes(discriminator(v.data)))){close={closedAt:tx.blockTime,closeSignature:item.signature};break;}
            }
            if(list.length<100)break;before=list.at(-1).signature;
          }
        }catch{}
      }
      if(close)confirmed.set(key,close);
      const isActive=!close&&i===rows.length-1&&(active===true||(active===null&&row.position===config.position&&ledger?.status==='open'));
      const fees=config.pastPositions.filter(f=>f.position===row.position&&f.time>=row.time&&(!close||f.time<=close.closedAt));
      if(row.position===ledger?.position)for(const f of ledger.events||[])if(f.kind==='fees'&&f.time>=row.time&&(!close||f.time<=close.closedAt)&&!fees.some(x=>x.signature===f.signature))fees.push({...f,feeUsd:f.usd});
      const feeUsd=fees.length&&fees.every(f=>Number.isFinite(f.feeUsd))?fees.reduce((sum,f)=>sum+f.feeUsd,0):null;
      result.push({...row,...close,active:isActive,activeCheckedAt:isActive&&active!==null?Date.now()/1000:null,feeUsd});
    }
    return result;
  }
  return {recovery,costs,lifecycle};
}
