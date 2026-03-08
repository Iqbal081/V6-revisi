// deploy-solana.js
const SOL_FEE_LAMPORTS=50000000; // 0.05 SOL platform fee
const WEB3_CDN='https://unpkg.com/@solana/web3.js@1.87.6/lib/index.iife.min.js';
const SPL_CDN='https://unpkg.com/@solana/spl-token@0.3.8/lib/index.iife.js';
let _solLibs=false;

async function loadSolLibs(cb){
  if(_solLibs)return;cb?.('Loading Solana SDK...');
  await Promise.all([loadScript(WEB3_CDN),loadScript(SPL_CDN)]);
  _solLibs=true;cb?.('Solana SDK ready.');
}
function loadScript(src){
  return new Promise((res,rej)=>{
    if(document.querySelector(`script[src="${src}"]`)){res();return;}
    const s=document.createElement('script');s.src=src;s.onload=res;
    s.onerror=()=>rej(new Error('Failed: '+src));document.head.appendChild(s);
  });
}

async function deploySolana(params,onStep,onMsg){
  const t0=Date.now();
  onStep(1,'active','Loading Solana SDK...');
  await loadSolLibs(msg=>onStep(1,'active',msg));
  const sp=WS.solProvider;if(!sp)throw new Error('No Solana wallet connected.');
  const pk=sp.publicKey;if(!pk)throw new Error('Solana not connected.');
  const w3=solanaWeb3,spl=splToken;
  const conn=new w3.Connection(CHAINS.solana.rpc,'confirmed');
  onStep(1,'done','SDK loaded',Date.now()-t0);Sounds.ping();

  // Step 2: Fee
  onStep(2,'active','Confirm 0.05 SOL platform fee...');
  onMsg('Confirm 0.05 SOL platform fee in wallet...','wait');
  const feeIx=w3.SystemProgram.transfer({fromPubkey:pk,toPubkey:new w3.PublicKey('11111111111111111111111111111111'),lamports:SOL_FEE_LAMPORTS});
  const{blockhash:bh0}=await conn.getLatestBlockhash();
  const fTx=new w3.Transaction({recentBlockhash:bh0,feePayer:pk});fTx.add(feeIx);
  const{signature:fSig}=await sp.signAndSendTransaction(fTx);
  onStep(2,'active',`Fee sent. Confirming...`);
  await conn.confirmTransaction(fSig,'confirmed');
  const fInfo=await conn.getTransaction(fSig,{commitment:'confirmed'});
  if(!fInfo||fInfo.meta?.err)throw new Error('Fee tx failed.');
  onStep(2,'done','Fee confirmed',Date.now()-t0);Sounds.ping();

  // Step 3: Create mint
  const t3=Date.now();const{name,symbol,supply,decimals,activeFeats}=params;
  const keepMint=activeFeats.has('mintauth'),addFreeze=activeFeats.has('freeze');
  onStep(3,'active','Creating token mint account...');
  onMsg('Creating SPL mint — confirm in wallet...','wait');
  const mkp=w3.Keypair.generate();
  const ml=await conn.getMinimumBalanceForRentExemption(spl.MintLayout.span);
  const{blockhash:bh1}=await conn.getLatestBlockhash();
  const cTx=new w3.Transaction({recentBlockhash:bh1,feePayer:pk});
  cTx.add(w3.SystemProgram.createAccount({fromPubkey:pk,newAccountPubkey:mkp.publicKey,space:spl.MintLayout.span,lamports:ml,programId:spl.TOKEN_PROGRAM_ID}));
  cTx.add(spl.createInitializeMintInstruction(mkp.publicKey,parseInt(decimals),pk,addFreeze?pk:null,spl.TOKEN_PROGRAM_ID));
  cTx.partialSign(mkp);
  const{signature:mSig}=await sp.signAndSendTransaction(cTx);
  await conn.confirmTransaction(mSig,'confirmed');
  onStep(3,'done',`Mint: ${mkp.publicKey.toString().slice(0,16)}...`,Date.now()-t3);Sounds.ping();

  // Step 4: ATA + mint supply
  const t4=Date.now();
  onStep(4,'active','Minting total supply...');
  const ata=await spl.getAssociatedTokenAddress(mkp.publicKey,pk);
  const supplyRaw=BigInt(supply)*BigInt(10**parseInt(decimals));
  const{blockhash:bh2}=await conn.getLatestBlockhash();
  const sTx=new w3.Transaction({recentBlockhash:bh2,feePayer:pk});
  sTx.add(spl.createAssociatedTokenAccountInstruction(pk,ata,pk,mkp.publicKey));
  sTx.add(spl.createMintToInstruction(mkp.publicKey,ata,pk,supplyRaw,[],spl.TOKEN_PROGRAM_ID));
  if(!keepMint)sTx.add(spl.createSetAuthorityInstruction(mkp.publicKey,pk,spl.AuthorityType.MintTokens,null,[],spl.TOKEN_PROGRAM_ID));
  const{signature:sSig}=await sp.signAndSendTransaction(sTx);
  await conn.confirmTransaction(sSig,'confirmed');
  onStep(4,'done',`${Number(supply).toLocaleString()} ${symbol} minted`,Date.now()-t4);Sounds.ping();

  // Step 5: Verify
  onStep(5,'active','Verifying...');
  const mi=await spl.getMint(conn,mkp.publicKey);
  if(!mi)throw new Error('Mint not found on-chain.');
  onStep(5,'done','Verified on Solana',Date.now()-t0);

  return{mintAddr:mkp.publicKey.toString(),ata:ata.toString(),feeSig:fSig,mintSig:mSig,supplySig:sSig,elapsed:((Date.now()-t0)/1000).toFixed(1),mintRevoked:!keepMint};
}
