// Public DTOs are allowlists, never an RPC response or a spread of private records.
const finite=(object, keys)=>Object.fromEntries(keys.filter(k=>Number.isFinite(object?.[k])).map(k=>[k,object[k]]));
const yes=(object,keys)=>Object.fromEntries(keys.filter(k=>typeof object?.[k]==='boolean').map(k=>[k,object[k]]));
const kind=(s,allowed)=>allowed.includes(s)?s:undefined;
const eventKinds=['deposit','withdrawal','fees','fee-reinvestment','range-migration','wallet-migration','open','reset','fund'];
const bytesToHex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
export async function createAlias(secret){
  if(typeof secret!=='string'||secret.length<32)throw Error('Missing alias configuration');
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return async (v)=>typeof v==='string'&&v?'ref_'+bytesToHex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(v))):undefined;
}
const aliases=async (o,fields,alias)=>Object.fromEntries(await Promise.all(fields.filter(k=>typeof o?.[k]==='string'&&o[k]).map(async k=>[k,await alias(o[k])])));
const eventNums=['time','slot','order','sol','btc','usd','transactionFeeSol','feeSol','feeWbtc','feeUsd','reinvestedUsd','netExitUsd','baseUsd','pnlUsd','pnlPercent','proceedsUsd','stageCostUsd','stagePnlUsd','unpriced'];
const sumNums=['collectedSol','collectedBtc','collectedUsd','depositedSol','depositedBtc','depositedUsd','externalCapitalUsd','withdrawnUsd','netFlowUsd','reinvestmentCompatibleUsd','unpriced'];
export async function projectLedger(l,alias){
  const ev=async e=>({...finite(e,eventNums),...await aliases(e,['id','signature','position'],alias),kind:kind(e.kind,eventKinds),source:kind(e.source,['user-reported-net','exchange-deposit-confirmed'])});
  const iso=typeof l.updatedAt==='string'&&Number.isFinite(Date.parse(l.updatedAt))?new Date(l.updatedAt).toISOString():null;
  return {version:l.version,position:await alias(l.position),updatedAt:iso,status:kind(l.status,['open','closed']),
    events:await Promise.all((l.events||[]).map(ev)),pastPositions:await Promise.all((l.pastPositions||[]).map(ev)),
    summary:finite(l.summary,sumNums),opening:finite(l.opening,['count','sol','btc','time','completedAt']),
    closure:l.closure?await ev(l.closure):null,closures:await Promise.all((l.closures||[]).map(ev))};
}
export async function projectRanges(rows,alias){
  return Promise.all(rows.map(async r=>({...finite(r,['time','slot','order','tickLower','tickUpper','lower','upper','percent','number','closedAt','activeCheckedAt','feeUsd']),...yes(r,['funded','changed','initial','walletChanged','active']),...await aliases(r,['position','signature','closeSignature'],alias),kind:kind(r.kind,eventKinds),opening:r.opening?finite(r.opening,['sol','btc','completedAt']):null,closeSource:r.closedAt?'Fechamento confirmado na Solana':undefined})));
}
export function projectPosition(p){
  const o=p.onchain||{},v=p.positionValuation||{};
  const big=Object.fromEntries(['liquidityRaw','feeOwedSolRaw','feeOwedWbtcRaw'].filter(k=>typeof o[k]==='string'&&/^\d{1,40}$/.test(o[k])).map(k=>[k,o[k]]));
  return {onchain:{...finite(o,['solAmount','btcAmount','lower','upper','poolRatio','tickCurrent','tickLower','tickUpper']),...big,source:'onchain'},positionValuation:finite(v,['solUsd','btcUsd','feesUsd'])};
}
const costLabels=['Coleta','Migração de carteira','Reaplicação com swap','Montagem / liquidez','Mudança de faixa / carteira','Reaplicação','Retirada / faixa','Liquidez','Aporte','Tentativa falha','Outra operação','Possível swap','Movimento WBTC','Possível swap (falhou)','Movimento WBTC (falhou)'];
export async function projectCosts(c,alias){
  return {...yes(c,['complete','knownOnly']),rows:await Promise.all((c.rows||[]).map(async r=>({...finite(r,['time','fee']),...yes(r,['candidate']),...await aliases(r,['sig','position'],alias),label:kind(r.label,costLabels)||'Outra operação'})))};
}
export function projectRecovery(r){return {entry:{...finite(r.entry,['time','btc','sol']),...yes(r.entry,['approx'])},swap:r.swap?finite(r.swap,['sol','btc','ratio']):null};}
export function createHandler({position,ledger,ranges,alias,origin,costs,recovery}){
  if(!origin)throw Error('Missing public origin');
  const cache=new Map(),pending=new Map();
  const routes={'/api/position':[5000,async()=>projectPosition(await position())],'/api/ledger':[30000,async()=>projectLedger(await ledger(),alias)],'/api/ranges':[60000,async()=>projectRanges(await ranges(),alias)]};
  if(costs){routes['/api/costs']=[30000,async()=>projectCosts(await costs(false),alias)];routes['/api/costs-known']=[30000,async()=>projectCosts(await costs(true),alias)];}
  if(recovery)routes['/api/recovery']=[60000,async()=>projectRecovery(await recovery())];
  const response=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':origin,'Vary':'Origin','X-Content-Type-Options':'nosniff'}});
  return async request=>{
    const url=new URL(request.url);
    if(request.method!=='GET')return response({error:'Método não permitido'},405);
    if(url.search||!Object.hasOwn(routes,url.pathname))return response({error:'Rota não encontrada'},404);
    const [ttl,load]=routes[url.pathname],cached=cache.get(url.pathname);
    if(cached&&Date.now()-cached.at<ttl)return response(cached.value);
    try{
      if(!pending.has(url.pathname))pending.set(url.pathname,Promise.resolve().then(load).then(value=>{cache.set(url.pathname,{at:Date.now(),value});return value}).finally(()=>pending.delete(url.pathname)));
      return response(await pending.get(url.pathname));
    }catch(e){
      const message=String(e?.message||'');
      const reason=/^RPC_HTTP_[0-9]{3}$/.test(message)?message:message==='RPC_RESPONSE_ERROR'||message==='RPC_TRANSPORT'?message:/^preço Orca/.test(message)?'PRICE_UNAVAILABLE':/tick array|range alterado/.test(message)?'TICK_ARRAY_UNAVAILABLE':/posição não pertence|Tokens da pool|conta da pool/.test(message)?'POSITION_UNAVAILABLE':'DATA_UNAVAILABLE';
      return response({error:'Consulta temporariamente indisponível',reason},503);
    }
  };
}
