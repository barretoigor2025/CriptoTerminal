import {readFile,writeFile,rename,mkdir} from "node:fs/promises";
import {dirname} from "node:path";
import {scanRangeLog,rangeRows} from "./pool-range-log.mjs";
const output=process.argv[2];
if(!output)throw Error("Informe o arquivo de saída");
let previous;
try{previous=JSON.parse(await readFile(output,"utf8"));}catch(e){if(e.code!=="ENOENT")throw e;}
async function rpc(method,params){
  // Archival RPC first; do not accept an empty fallback for historical signature scans.
  const endpoint="https://api.mainnet-beta.solana.com";
  for(let attempt=0;attempt<3;attempt++){
    try{
      const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params}),signal:AbortSignal.timeout(20000)});
      if(!response.ok)throw Error("RPC HTTP "+response.status);
      const body=await response.json();if(body.error)throw Error(body.error.message);
      return body.result;
    }catch(e){if(attempt===2)throw e;await new Promise(r=>setTimeout(r,(attempt+1)*2500));}
  }
}
const log=await scanRangeLog(previous,rpc);
await mkdir(dirname(output),{recursive:true});
await writeFile(output+".tmp",JSON.stringify(log,null,2)+"\n");
await rename(output+".tmp",output);
console.log(JSON.stringify({reajustes:rangeRows(log).filter(e=>e.changed).length,checkedAt:log.checkedAt,entries:log.entries.length}));
