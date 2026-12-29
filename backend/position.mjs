    function b64Bytes(value) {
      const bin = atob(value);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }

    function view(bytes) {
      return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    }

    function u128(bytes, offset) {
      let n = 0n;
      for (let i = 15; i >= 0; i--) n = (n << 8n) + BigInt(bytes[offset + i]);
      return n;
    }

    function u64(bytes, offset) {
      let n = 0n;
      for (let i = 7; i >= 0; i--) n = (n << 8n) + BigInt(bytes[offset + i]);
      return n;
    }

    function sqrtPriceX64AtTick(tick) {
      return BigInt(Math.floor(Math.pow(1.0001, tick / 2) * 2 ** 64));
    }

    function solPerWbtcFromTick(tick) {
      const btcPerSol = Math.pow(1.0001, tick) * 10;
      return 1 / btcPerSol;
    }

    function solPerWbtcFromSqrtX64(sqrtPriceX64) {
      const sqrt = Number(sqrtPriceX64) / 2 ** 64;
      const btcPerSol = sqrt * sqrt * 10;
      return 1 / btcPerSol;
    }

    function divToken(raw, decimals) {
      return Number(raw) / 10 ** decimals;
    }

    function positionAmounts(liquidityRaw, tickLower, tickUpper, sqrtPriceX64) {
      const q64 = 1n << 64n;
      const L = liquidityRaw;
      const sqrtL = sqrtPriceX64AtTick(tickLower);
      const sqrtU = sqrtPriceX64AtTick(tickUpper);
      let amountA = 0n;
      let amountB = 0n;

      if (sqrtPriceX64 <= sqrtL) {
        amountA = L * (sqrtU - sqrtL) * q64 / (sqrtL * sqrtU);
      } else if (sqrtPriceX64 >= sqrtU) {
        amountB = L * (sqrtU - sqrtL) / q64;
      } else {
        amountA = L * (sqrtU - sqrtPriceX64) * q64 / (sqrtPriceX64 * sqrtU);
        amountB = L * (sqrtPriceX64 - sqrtL) / q64;
      }

      return {
        solAmount: divToken(amountA, 9),
        btcAmount: divToken(amountB, 8)
      };
    }


    function parsePosition(bytes) {
      const dv = view(bytes);
      let p = 8 + 32 + 32;
      const liquidityRaw = u128(bytes, p); p += 16;
      const tickLower = dv.getInt32(p, true); p += 4;
      const tickUpper = dv.getInt32(p, true); p += 4;
      const feeCheckpointA = u128(bytes, p); p += 16;
      const feeOwedSolRaw = u64(bytes, p); p += 8;
      const feeCheckpointB = u128(bytes, p); p += 16;
      const feeOwedWbtcRaw = u64(bytes, p);
      return { liquidityRaw, tickLower, tickUpper, feeOwedSolRaw, feeOwedWbtcRaw, feeCheckpointA, feeCheckpointB };
    }

    function parsePool(bytes) {
      const dv = view(bytes);
      let p = 8 + 32 + 1 + 2 + 2 + 2 + 2;
      const poolLiquidityRaw = u128(bytes, p); p += 16;
      const sqrtPriceX64 = u128(bytes, p); p += 16;
      const tickCurrent = dv.getInt32(p, true);
      return { poolLiquidityRaw, sqrtPriceX64, tickCurrent, feeGrowthA: u128(bytes,165), feeGrowthB: u128(bytes,245), tickSpacing: dv.getUint16(41,true) };
    }


    function base58(bytes) {
      const alphabet="123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
      let n=0n,out=""; for(const b of bytes)n=(n<<8n)+BigInt(b);
      while(n){out=alphabet[Number(n%58n)]+out;n/=58n;}
      for(const b of bytes){if(b!==0)break;out="1"+out;} return out;
    }
    async function orcaToken(mint, request=fetch){
      const res=await request("https://api.orca.so/v2/solana/tokens/"+mint,{signal:AbortSignal.timeout(12000)});
      if(!res.ok)throw new Error("preço Orca "+res.status);
      const j=await res.json(),p=Number(j.data?.priceUsdc);
      if(!(p>0))throw new Error("preço Orca indisponível"); return p;
    }
    async function positionFees(position,pool,solanaRpc,config){
      const addresses=config.tickArrays;
      const starts=[position.tickLower,position.tickUpper].map(t=>Math.floor(t/(88*pool.tickSpacing))*88*pool.tickSpacing);
      if(starts.some(t=>!addresses[t]))throw new Error("range alterado: reconectar tick arrays");
      const result=await solanaRpc("getMultipleAccounts",[starts.map(t=>addresses[t]),{encoding:"base64"}]);
      const readTick=async tick=>{
        const index=tick===position.tickLower?0:1,start=starts[index],account=result?.value?.[index];
        if(!account || account.owner!=="whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc")throw new Error("tick array indisponível");
        const b=b64Bytes(account.data[0]);
        if(b.length!==9988 || view(b).getInt32(8,true)!==start || base58(b.slice(9956,9988))!==config.whirlpool)throw new Error("tick array inválido");
        const o=12+((tick-start)/pool.tickSpacing)*113;
        if(!b[o])throw new Error("tick não inicializado");
        return {a:u128(b,o+33),b:u128(b,o+49)};
      };
      const [lo,hi]=await Promise.all([readTick(position.tickLower),readTick(position.tickUpper)]);
      const wrap=n=>BigInt.asUintN(128,n);
      const fee=(global,l,h,checkpoint,owed)=>{
        const below=pool.tickCurrent>=position.tickLower?l:wrap(global-l);
        const above=pool.tickCurrent<position.tickUpper?h:wrap(global-h);
        const inside=wrap(global-below-above);
        return owed+position.liquidityRaw*wrap(inside-checkpoint)/(1n<<64n);
      };
      return {a:fee(pool.feeGrowthA,lo.a,hi.a,position.feeCheckpointA,position.feeOwedSolRaw),
              b:fee(pool.feeGrowthB,lo.b,hi.b,position.feeCheckpointB,position.feeOwedWbtcRaw)};
    }


export async function readPosition(config,solanaRpc,request=fetch){
        const result = await solanaRpc("getMultipleAccounts", [[config.position, config.whirlpool], { encoding: "base64" }]);
        const accounts = result && result.value;
        if (!accounts || !accounts[0] || !accounts[1]) throw new Error("conta da pool nao encontrada");
        const posBytes = b64Bytes(accounts[0].data[0]);
        const program = "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc";
        if(accounts.some(a=>a.owner!==program) || base58(posBytes.slice(8,40))!==config.whirlpool || base58(posBytes.slice(40,72))!==config.positionMint) throw new Error("posição não pertence à pool");
        const position = parsePosition(posBytes);
        const poolBytes = b64Bytes(accounts[1].data[0]);
        if(base58(poolBytes.slice(101,133))!=="So11111111111111111111111111111111111111112" || base58(poolBytes.slice(181,213))!=="3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh")throw new Error("Tokens da pool incompatíveis");
        const pool = parsePool(poolBytes);
        const amounts = positionAmounts(position.liquidityRaw, position.tickLower, position.tickUpper, pool.sqrtPriceX64);
        const lowerA = solPerWbtcFromTick(position.tickLower);
        const upperA = solPerWbtcFromTick(position.tickUpper);

        const nextOnchain = {
          solAmount: amounts.solAmount,
          btcAmount: amounts.btcAmount,
          lower: Math.min(lowerA, upperA),
          upper: Math.max(lowerA, upperA),
          poolRatio: solPerWbtcFromSqrtX64(pool.sqrtPriceX64),
          tickCurrent: pool.tickCurrent,
          tickLower: position.tickLower, tickUpper: position.tickUpper,
          liquidityRaw: position.liquidityRaw.toString(),
          feeOwedSolRaw: position.feeOwedSolRaw.toString(),
          feeOwedWbtcRaw: position.feeOwedWbtcRaw.toString(),
          source: "onchain"
        };
        const [solToken, btcToken, feesRaw] = await Promise.all([
          orcaToken("So11111111111111111111111111111111111111112",request),
          orcaToken("3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh",request),
          positionFees(position,pool,solanaRpc,config)
        ]);
return {onchain:nextOnchain,positionValuation:{solUsd:solToken,btcUsd:btcToken,feesUsd:Number(feesRaw.a)/1e9*solToken+Number(feesRaw.b)/1e8*btcToken}};
}
