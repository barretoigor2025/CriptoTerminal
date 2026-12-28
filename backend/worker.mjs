import {createLedger} from './ledger.mjs';
import {createRanges} from './ranges.mjs';
import {readPosition} from './position.mjs';
import {createAlias,createHandler} from './privacy.mjs';
const defaultRpc=['https://api.mainnet-beta.solana.com','https://solana-rpc.publicnode.com'];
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
  const l=createLedger(config),r=createRanges(config);
  let lastLedger=privateJSON(env,'POOL_LEDGER'),lastRanges=privateJSON(env,'POOL_RANGES');
  async function rpc(method,params){
    for(const endpoint of defaultRpc){
      try{
        const res=await request(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(8000)});
        if(!res.ok)continue;
        const data=await res.json();if(data.error)continue;
        return data.result;
      }catch{}
    }
    throw Error('RPC unavailable');
  }
  return createHandler({alias,origin:env.POOL_PUBLIC_ORIGIN,
    position:()=>readPosition(config,rpc,request),
    ledger:async()=>{lastLedger=await l.scanLedger(lastLedger,rpc,l.hourlyPrices);return lastLedger},
    ranges:async()=>{lastRanges=await r.scanRangeLog(lastRanges,rpc);return r.rangeRows(lastRanges)}
  });
}
let handlerPromise;
export default {async fetch(request,env){
  try{
    if(!handlerPromise)handlerPromise=initialize(env).catch(err=>{handlerPromise=null;throw err});
    return await (await handlerPromise)(request);
  }catch{return new Response(JSON.stringify({error:'Serviço indisponível'}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});}
}};
