import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAlias,createHandler,projectLedger,projectRanges} from './privacy.mjs';
const wallet='WALLET_PRIVATE_TEST',sig='SIGNATURE_PRIVATE_TEST',pos='POSITION_PRIVATE_TEST',mint='MINT_PRIVATE_TEST';
const alias=await createAlias('test-only-string-long-enough-for-hmac');
const raw={version:3,position:pos,updatedAt:'2026-12-28T10:00:00Z',status:'open',events:[{id:sig+':0:0',signature:sig,owner:wallet,position:pos,sol:1.25,btc:.001,usd:130,time:1798440000,kind:'fees',error:wallet}],summary:{collectedUsd:130,unknown:wallet},opening:{sol:2,btc:.002,signatures:[sig]},signatures:[sig],prices:{},secret:wallet};
test('ledger preserves metrics and eliminates private references',async()=>{const out=await projectLedger(raw,alias);assert.equal(out.events[0].usd,130);assert.equal(out.summary.collectedUsd,130);assert.equal(out.events[0].signature,await alias(sig));for(const s of [wallet,sig,pos,mint])assert.ok(!JSON.stringify(out).includes(s));});
test('range projection preserves real timestamps, boundaries and opening amounts',async()=>{const out=await projectRanges([{owner:wallet,position:pos,signature:sig,lower:725,upper:950,time:1798440000,opening:{sol:2,btc:.002,signatures:[sig]},walletChanged:true}],alias);assert.equal(out[0].lower,725);assert.equal(out[0].opening.btc,.002);assert.equal(out[0].walletChanged,true);assert.ok(!JSON.stringify(out).includes(wallet));assert.ok(!JSON.stringify(out).includes(sig));});
test('http responses refuse RPC, unexpected methods and leak no error details; cache reads',async()=>{let calls=0;const h=createHandler({alias,origin:'https://example.test',ledger:async()=>{calls++;return raw},ranges:async()=>[],position:async()=>{throw Error(wallet)}});const get=p=>h(new Request('https://backend.test'+p));const a=await get('/api/ledger');assert.equal(a.status,200);assert.equal(a.headers.get('access-control-allow-origin'),'https://example.test');assert.ok(!(await a.text()).includes(sig));await get('/api/ledger');assert.equal(calls,1);assert.equal((await get('/api/rpc')).status,404);assert.equal((await get('/api/ledger?wallet='+wallet)).status,404);assert.equal((await h(new Request('https://backend.test/api/ledger',{method:'POST'}))).status,405);const err=await get('/api/position');assert.equal(err.status,503);assert.ok(!(await err.text()).includes(wallet));});
test('aliases are stable and use a keyed non-reversible digest',async()=>{assert.equal(await alias(sig),await alias(sig));assert.notEqual(await alias(sig),await alias(pos));const other=await createAlias('another-only-test-string-long-enough');assert.notEqual(await alias(sig),await other(sig));});
import {projectCosts,projectRecovery} from './privacy.mjs';
import {createOperations} from './operations.mjs';
test('cost and swap DTOs reject raw transaction payloads and payer identifiers',async()=>{
  const costs=await projectCosts({complete:true,rows:[{sig,position:pos,time:1,fee:5000,candidate:true,label:'Possível swap',payer:wallet,raw:{signature:sig}}]},alias);
  assert.equal(costs.rows[0].fee,5000);assert.equal(costs.rows[0].label,'Possível swap');assert.equal(costs.rows[0].sig,await alias(sig));
  assert.ok(!JSON.stringify(costs).includes(wallet));assert.ok(!JSON.stringify(costs).includes(sig));assert.ok(!JSON.stringify(costs).includes(pos));
  const rec=projectRecovery({entry:{time:1,btc:50000,sol:60,approx:false,wallet},swap:{sol:2,btc:.001,ratio:2000,sig}});
  assert.equal(rec.swap.ratio,2000);assert.ok(!JSON.stringify(rec).includes(wallet));assert.ok(!JSON.stringify(rec).includes(sig));
});
test('range lifecycle preserves previous confirmations and never invents a closed time when RPC is unavailable',async()=>{
  const config={position:pos,program:'test-program',pastPositions:[],wallets:[wallet],networkSeeds:[],archivedFeeDeposits:[],externalDeposits:[],netStart:0};
  const operations=createOperations(config,async()=>{throw Error('offline')});
  const rows=[{position:pos,signature:sig,time:100,lower:700,upper:900,tickLower:-9,tickUpper:-1}];
  const out=await operations.lifecycle(rows,{position:pos,status:'open',events:[]});
  assert.equal(out[0].active,true);assert.equal(out[0].activeCheckedAt,null);assert.equal(out[0].closedAt,undefined);
  assert.equal(out[0].time,100);
});
test('all public API paths return only projected fields',async()=>{
 const h=createHandler({alias,origin:'https://example.test',ledger:async()=>raw,ranges:async()=>[{owner:wallet,position:pos,signature:sig,time:1,lower:700,upper:900}],position:async()=>({onchain:{solAmount:2,btcAmount:.001,private:wallet},positionValuation:{feesUsd:10,secret:sig}}),costs:async()=>({complete:true,rows:[{sig,position:pos,fee:5000,time:1,label:'Coleta',owner:wallet}]}),recovery:async()=>({entry:{time:1,btc:50000,sol:60,approx:false},swap:{sol:2,btc:.001,ratio:2000,signature:sig}})});
 for(const path of ['/api/position','/api/ledger','/api/ranges','/api/costs','/api/costs-known','/api/recovery']){
  const res=await h(new Request('https://backend.test'+path));assert.equal(res.status,200,path);
  const body=await res.text();for(const value of [wallet,sig,pos,mint])assert.ok(!body.includes(value),path);
 }
});
