import {createLedger} from './ledger.mjs';
import {createRanges} from './ranges.mjs';
import {readPosition} from './position.mjs';
import {createOperations} from './operations.mjs';
import {createAlias,createHandler} from './privacy.mjs';
const defaultRpc=['https://solana-rpc.publicnode.com','https://api.mainnet-beta.solana.com'];
function privateJSON(env,key){
  const parts=[];
  for(let i=0;typeof env[key+'_'+i]==='string';i++)parts.push(env[key+'_'+i]);
  if(!parts.length)throw Error('Missing private configuration');
  return JSON.parse(parts.join(''));
}
export async function initialize(env,request=fetch){
  const config=privateJSON(env,'POOL_CONFIG');
  if(!config.position||!config.positionMint||!config.wallets?.length||!config.rangeSeed?.length||!config.tickArrays||!config.whirlpool||!Array.isArray(config.externalDeposits)||!Array.isArray(config.pastPositions))throw Error('Incomplete private configuration');
  const alias=await createAlias(env.POOL_ALIAS_KEY);
  // Optional authenticated endpoint is runtime-only and never echoed in errors or health.
  let endpoints=defaultRpc;
  if(env.POOL_RPC_URL){
    const endpoint=new URL(env.POOL_RPC_URL);
    if(endpoint.protocol!=='https:'||endpoint.hostname!=='mainnet.helius-rpc.com'||endpoint.username||endpoint.password||!endpoint.searchParams.get('api-key'))throw Error('Invalid RPC configuration');
    endpoints=[endpoint.href,...defaultRpc];
  }
  const l=createLedger(config),r=createRanges(config);
  let lastLedger=privateJSON(env,'POOL_LEDGER'),lastRanges=privateJSON(env,'POOL_RANGES');
  async function rpc(method,params){
    let failure='RPC_TRANSPORT';
    for(const endpoint of endpoints){
      try{
        const res=await request(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(8000)});
        if(!res.ok){failure='RPC_HTTP_'+res.status;continue;}
        const data=await res.json();if(data.error){failure='RPC_RESPONSE_ERROR';continue;}
        return data.result;
      }catch{}
    }
    throw Error(failure);
  }
  const ops=createOperations(config,rpc,request);
  let costsPending;
  return createHandler({alias,origin:env.POOL_PUBLIC_ORIGIN,
    position:()=>readPosition(config,rpc,request),
    ledger:async()=>{lastLedger=await l.scanLedger(lastLedger,rpc,l.hourlyPrices);return lastLedger},
    ranges:async()=>{lastRanges=await r.scanRangeLog(lastRanges,rpc);return ops.lifecycle(r.rangeRows(lastRanges),lastLedger)},
    recovery:ops.recovery,
    costs:knownOnly=>{if(!costsPending)costsPending=ops.costs(lastLedger,lastRanges,knownOnly).finally(()=>{costsPending=null});return costsPending}
  });
}
let handlerPromise;
async function checkUpstream(){
 const results=await Promise.all(defaultRpc.map(async(endpoint,index)=>{
   try{
     const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'getHealth'}),signal:AbortSignal.timeout(6000)});
     let code=null,ok=false;try{const j=await res.json();code=Number.isFinite(j.error?.code)?j.error.code:null;ok=j.result==='ok';}catch{}
     return {provider:index+1,http:res.status,code,ok};
   }catch(e){return {provider:index+1,http:null,code:null,ok:false,error:e?.name==='TimeoutError'?'timeout':'transport'};}
 }));
 return new Response(JSON.stringify({upstream:results}),{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
}

export default {async fetch(request,env){
  try{
    if(request.method==='GET'&&new URL(request.url).pathname==='/health'&&!new URL(request.url).search)return checkUpstream();
    if(!handlerPromise)handlerPromise=initialize(env).catch(err=>{handlerPromise=null;throw err});
    return await (await handlerPromise)(request);
  }catch{return new Response(JSON.stringify({error:'Serviço indisponível'}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});}
}};
