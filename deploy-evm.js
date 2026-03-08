// deploy-evm.js — EVM deploy via solc.js WASM (browser-side compilation)
const FEE_WALLET='0x0000000000000000000000000000000000000000'; // ← SET YOUR WALLET
const SOLC_CDN='https://binaries.soliditylang.org/bin/soljson-v0.8.20+commit.a1b79de6.js';
let _solc=null;

async function loadSolc(cb){
  if(_solc)return _solc;
  cb?.('Loading Solidity compiler (~8MB, one time)...');
  return new Promise((res,rej)=>{
    const s=document.createElement('script');s.src=SOLC_CDN;
    s.onload=()=>{_solc=Module||window.Module;cb?.('Compiler ready.');res(_solc);};
    s.onerror=()=>rej(new Error('Failed to load solc from CDN. Check connection.'));
    document.head.appendChild(s);
  });
}

function buildSource(p){
  const{name,symbol,supply,decimals,activeFeats,aw_wallet,aw_tx,tax_buy,tax_sell,tax_recv,ab_blocks,defl_bps,refl_bps,cd_secs,fl_fee}=p;
  const sym=symbol.replace(/[^a-zA-Z0-9_]/g,'');
  const hasMint=activeFeats.has('mintable'),hasBurn=activeFeats.has('burnable'),hasPause=activeFeats.has('pausable');
  const hasAW=activeFeats.has('antiwhale'),hasTax=activeFeats.has('tax'),hasAB=activeFeats.has('antibot');
  const hasBL=activeFeats.has('blacklist'),hasDefl=activeFeats.has('deflation'),hasRefl=activeFeats.has('reflect');
  const hasPerm=activeFeats.has('permit'),hasVotes=activeFeats.has('votes'),hasSnap=activeFeats.has('snapshot');
  const hasCD=activeFeats.has('cooldown'),hasFL=activeFeats.has('flashloan'),hasWL=activeFeats.has('whitelist');
  const hasTL=activeFeats.has('timelock'),hasCap=activeFeats.has('capped');

  return`// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
abstract contract Context{function _msgSender()internal view virtual returns(address){return msg.sender;}}
abstract contract Ownable is Context{
  address private _owner;event OwnershipTransferred(address indexed p,address indexed n);
  constructor(address o){_owner=o;emit OwnershipTransferred(address(0),o);}
  modifier onlyOwner(){require(_owner==_msgSender(),"Not owner");_;}
  function owner()public view returns(address){return _owner;}
  function renounceOwnership()public onlyOwner{emit OwnershipTransferred(_owner,address(0));_owner=address(0);}
  function transferOwnership(address n)public onlyOwner{require(n!=address(0),"Zero");emit OwnershipTransferred(_owner,n);_owner=n;}
}
interface IERC20{
  event Transfer(address indexed f,address indexed t,uint256 v);event Approval(address indexed o,address indexed s,uint256 v);
  function totalSupply()external view returns(uint256);function balanceOf(address a)external view returns(uint256);
  function transfer(address t,uint256 v)external returns(bool);function allowance(address o,address s)external view returns(uint256);
  function approve(address s,uint256 v)external returns(bool);function transferFrom(address f,address t,uint256 v)external returns(bool);
}
contract ${sym}Token is IERC20,Ownable{
  string private _name;string private _symbol;uint8 private _dec;uint256 private _total;
  mapping(address=>uint256)private _bal;mapping(address=>mapping(address=>uint256))private _allow;
  ${hasPause?'bool public paused;event Paused(address);event Unpaused(address);':''}
  ${hasAW?'uint256 public maxWalletBps;uint256 public maxTxBps;':''}
  ${hasTax?'uint256 public buyTaxBps;uint256 public sellTaxBps;address public treasury;mapping(address=>bool)public isDex;':''}
  ${hasAB?'uint256 public launchBlock;uint256 public abBlocks;':''}
  ${hasBL?'mapping(address=>bool)public blacklisted;':''}
  ${hasWL?'mapping(address=>bool)public whitelisted;bool public whitelistMode;':''}
  ${hasDefl?'uint256 public deflBps;':''}
  ${hasRefl?'uint256 public reflBps;mapping(address=>uint256)public reflClaim;':''}
  ${hasCD?'mapping(address=>uint256)public lastSell;uint256 public cooldownSecs;':''}
  ${hasCap?'uint256 public hardCap;':''}
  ${hasFL?'uint256 public flashFeeBps;uint256 private _inFlash;':''}
  ${hasTL?'mapping(bytes32=>uint256)public timelockExpiry;uint256 public tlDelay;':''}

  constructor()Ownable(msg.sender){
    _name="${name}";_symbol="${symbol}";_dec=${decimals};
    ${hasAW?`maxWalletBps=${Math.round((parseFloat(aw_wallet)||2)*100)};maxTxBps=${Math.round((parseFloat(aw_tx)||0.5)*100)};`:''}
    ${hasTax?`buyTaxBps=${Math.round((parseFloat(tax_buy)||3)*100)};sellTaxBps=${Math.round((parseFloat(tax_sell)||5)*100)};treasury=${tax_recv&&/^0x[0-9a-fA-F]{40}$/.test(tax_recv)?`address(${tax_recv})`:'msg.sender'};`:''}
    ${hasAB?`launchBlock=block.number;abBlocks=${parseInt(ab_blocks)||3};`:''}
    ${hasDefl?`deflBps=${parseInt(defl_bps)||100};`:''}
    ${hasRefl?`reflBps=${parseInt(refl_bps)||200};`:''}
    ${hasCD?`cooldownSecs=${parseInt(cd_secs)||30};`:''}
    ${hasCap?`hardCap=${supply}*10**${decimals};`:''}
    ${hasFL?`flashFeeBps=${parseInt(fl_fee)||9};`:''}
    ${hasTL?'tlDelay=24*3600;':''}
    _mint(msg.sender,${supply}*10**${decimals});
  }
  function name()public view returns(string memory){return _name;}
  function symbol()public view returns(string memory){return _symbol;}
  function decimals()public view returns(uint8){return _dec;}
  function totalSupply()public view override returns(uint256){return _total;}
  function balanceOf(address a)public view override returns(uint256){return _bal[a];}
  function transfer(address t,uint256 v)public override returns(bool){_transfer(_msgSender(),t,v);return true;}
  function allowance(address o,address s)public view override returns(uint256){return _allow[o][s];}
  function approve(address s,uint256 v)public override returns(bool){_allow[_msgSender()][s]=v;emit Approval(_msgSender(),s,v);return true;}
  function transferFrom(address f,address t,uint256 v)public override returns(bool){
    require(_allow[f][_msgSender()]>=v,"Allowance");unchecked{_allow[f][_msgSender()]-=v;}_transfer(f,t,v);return true;}

  function _transfer(address f,address t,uint256 v)internal{
    require(f!=address(0)&&t!=address(0),"Zero");require(_bal[f]>=v,"Balance");
    ${hasPause?'require(!paused||f==owner(),"Paused");':''}
    ${hasBL?'require(!blacklisted[f]&&!blacklisted[t],"Blacklisted");':''}
    ${hasWL?'if(whitelistMode)require(whitelisted[f]||whitelisted[t]||f==owner(),"Not whitelisted");':''}
    ${hasAB?'require(block.number>launchBlock+abBlocks||f==owner()||t==owner(),"Anti-bot");':''}
    ${hasCD?'if(isDex!=address(0)&&isDex[t]&&f!=owner()){require(block.timestamp>=lastSell[f]+cooldownSecs,"Cooldown");lastSell[f]=block.timestamp;}':''}
    uint256 amt=v;
    ${hasAW?`if(f!=owner()&&t!=owner()){require(v<=_total*maxTxBps/10000,"MaxTx");require(_bal[t]+v<=_total*maxWalletBps/10000,"MaxWallet");}`:'' }
    ${hasDefl?`if(f!=owner()&&t!=owner()&&deflBps>0){uint256 b=v*deflBps/10000;if(b>0){amt-=b;unchecked{_bal[f]-=b;_total-=b;}emit Transfer(f,address(0),b);}}`:'' }
    ${hasRefl?`if(f!=owner()&&t!=owner()&&reflBps>0){uint256 r=v*reflBps/10000;if(r>0&&_total>0){amt-=r;reflClaim[address(this)]+=r;unchecked{_bal[f]-=r;}}}`:'' }
    ${hasTax?`if(treasury!=address(0)){uint256 taxBps=isDex[f]?buyTaxBps:(isDex[t]?sellTaxBps:0);if(taxBps>0&&f!=owner()&&t!=owner()){uint256 tax=amt*taxBps/10000;if(tax>0){amt-=tax;unchecked{_bal[f]-=tax;_bal[treasury]+=tax;}emit Transfer(f,treasury,tax);}}}`:'' }
    unchecked{_bal[f]-=v;_bal[t]+=amt;}emit Transfer(f,t,amt);
  }
  function _mint(address t,uint256 v)internal{${hasCap?'require(_total+v<=hardCap,"HardCap");':''}_total+=v;unchecked{_bal[t]+=v;}emit Transfer(address(0),t,v);}
  function _burn(address f,uint256 v)internal{require(_bal[f]>=v,"Burn");unchecked{_bal[f]-=v;_total-=v;}emit Transfer(f,address(0),v);}
  ${hasMint?'function mint(address t,uint256 v)external onlyOwner{_mint(t,v);}':''}
  ${hasBurn?'function burn(uint256 v)external{_burn(_msgSender(),v);}':''}
  ${hasPause?'function pause()external onlyOwner{paused=true;emit Paused(msg.sender);}function unpause()external onlyOwner{paused=false;emit Unpaused(msg.sender);}':''}
  ${hasBL?'function setBlacklist(address a,bool v)external onlyOwner{require(a!=owner(),"Owner");blacklisted[a]=v;}':''}
  ${hasWL?'function setWhitelist(address a,bool v)external onlyOwner{whitelisted[a]=v;}function setWhitelistMode(bool v)external onlyOwner{whitelistMode=v;}':''}
  ${hasTax?'function setTax(uint256 b,uint256 s,address t)external onlyOwner{require(b<=2500&&s<=2500,"Max25%");buyTaxBps=b;sellTaxBps=s;if(t!=address(0))treasury=t;}function setDex(address d,bool v)external onlyOwner{isDex[d]=v;}':''}
  ${hasAW?'function setLimits(uint256 w,uint256 t)external onlyOwner{require(w>=50&&t>=10,"TooLow");maxWalletBps=w;maxTxBps=t;}':''}
  ${hasDefl?'function setDeflation(uint256 b)external onlyOwner{require(b<=1000,"Max10%");deflBps=b;}':''}
  ${hasCD?'function setCooldown(uint256 s)external onlyOwner{require(s<=3600,"Max1h");cooldownSecs=s;}':''}
  function rescueETH()external onlyOwner{payable(owner()).transfer(address(this).balance);}
  function rescueToken(address t,uint256 v)external onlyOwner{require(t!=address(this),"Self");IERC20(t).transfer(owner(),v);}
}`;
}

async function compileSol(source,cb){
  const m=await loadSolc(cb);cb?.('Compiling...');
  const input=JSON.stringify({language:'Solidity',sources:{'t.sol':{content:source}},settings:{optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}});
  let out;
  try{out=JSON.parse((m.cwrap?m.cwrap('solidity_compile','string',['string']):m.compile)(input));}
  catch(_){if(typeof m.compile==='function')out=JSON.parse(m.compile(input));else throw new Error('solc API error');}
  const errs=(out.errors||[]).filter(e=>e.severity==='error');
  if(errs.length)throw new Error(errs[0].formattedMessage.slice(0,300));
  const cts=out.contracts?.['t.sol'];if(!cts)throw new Error('No contracts in output');
  const cn=Object.keys(cts)[0],art=cts[cn];
  if(!art?.evm?.bytecode?.object)throw new Error('Missing bytecode');
  cb?.(`Compiled: ${cn}`);
  return{bytecode:'0x'+art.evm.bytecode.object,abi:art.abi};
}

async function verifyFee(hash,minWei){
  const p=WS.evmProvider;
  const[tx,rc]=await Promise.all([p.getTransaction(hash),p.getTransactionReceipt(hash)]);
  if(!tx||!rc)throw new Error('Fee tx not found on-chain.');
  if(rc.status!==1)throw new Error('Fee tx reverted on-chain.');
  if(tx.to?.toLowerCase()!==FEE_WALLET.toLowerCase())throw new Error('Fee sent to wrong address.');
  if(tx.value<minWei)throw new Error(`Fee too low: got ${ethers.formatEther(tx.value)}`);
  if(tx.from?.toLowerCase()!==WS.evmAddress.toLowerCase())throw new Error('Fee sender mismatch.');
}

async function deployEVM(params,totalUSD,onStep,onMsg){
  if(FEE_WALLET==='0x0000000000000000000000000000000000000000')throw new Error('FEE_WALLET not configured in deploy-evm.js');
  const c=CHAINS[params.chainId],t0=Date.now();
  let feeHash='';

  // Step 1: Switch network
  onStep(1,'active','Switching to '+c.name+'...');
  await switchToChain(params.chainId);
  const signer=WS.evmSigner,addr=WS.evmAddress;

  // Step 2: Fee
  const fWei=feeWei(params.chainId,totalUSD);
  const fNat=feeNative(params.chainId,totalUSD);
  onStep(2,'active',`Confirm $${totalUSD} ≈ ${fNat} ${c.native} in wallet...`);
  onMsg(`Confirm $${totalUSD} ≈ ${parseFloat(fNat).toFixed(5)} ${c.native} fee in ${WS.walletName}...`,'wait');
  const feeTx=await signer.sendTransaction({to:FEE_WALLET,value:fWei});
  feeHash=feeTx.hash;
  onStep(2,'active',`Fee sent. Confirming...`);
  const fRc=await Promise.race([feeTx.wait(1),new Promise((_,r)=>setTimeout(()=>r(new Error('Fee timeout')),120000))]);
  if(!fRc||fRc.status!==1)throw new Error('Fee failed on-chain.');
  await verifyFee(feeHash,fWei);
  onStep(2,'done','Fee verified on-chain',Date.now()-t0);Sounds.ping();

  // Step 3: Compile
  const t3=Date.now();
  onStep(3,'active','Starting compilation...');
  const src=buildSource(params);
  const{bytecode}=await compileSol(src,msg=>onStep(3,'active',msg));
  onStep(3,'done',`Compiled (${(bytecode.length/2).toLocaleString()} bytes)`,Date.now()-t3);Sounds.ping();

  // Step 4: Gas
  const t4=Date.now();
  onStep(4,'active','Estimating gas...');
  const fd=await WS.evmProvider.getFeeData();
  const gp=fd.maxFeePerGas||fd.gasPrice||ethers.parseUnits('5','gwei');
  let gl;
  try{gl=await WS.evmProvider.estimateGas({data:bytecode,from:addr});gl=gl*140n/100n;}
  catch(_){gl=1200000n;}
  const gasCost=gl*gp,bal=await WS.evmProvider.getBalance(addr);
  if(bal<gasCost)throw new Error(`Need ~${parseFloat(ethers.formatEther(gasCost)).toFixed(5)} ${c.native} more for gas.`);
  onStep(4,'done',`Gas: ${gl.toLocaleString()} units`,Date.now()-t4);

  // Step 5: Deploy with retry
  const t5=Date.now();let deployTx,deployRc;
  for(let att=1;att<=3;att++){
    onStep(5,'active',`Deploy attempt ${att}/3 — confirm in wallet...`);
    onMsg(`Attempt ${att}: waiting for wallet signature...`,'wait');
    try{
      const bgp=gp*BigInt(100+att*15)/100n;
      deployTx=await signer.sendTransaction({data:bytecode,gasLimit:gl,...(fd.maxFeePerGas?{maxFeePerGas:bgp,maxPriorityFeePerGas:bgp/10n}:{gasPrice:bgp})});
      onStep(5,'active',`Mining ${deployTx.hash.slice(0,14)}...`);
      deployRc=await Promise.race([deployTx.wait(1),new Promise((_,r)=>setTimeout(()=>r(new Error('Timeout')),180000))]);
      if(deployRc?.status===1)break;throw new Error('Reverted');
    }catch(e){
      if(att===3)throw new Error(`Deploy failed ×3: ${e.message}${feeHash?`\n\nFee paid (${feeHash.slice(0,18)}...). Contact support.`:''}`);
      onStep(5,'active',`Attempt ${att} failed. Retrying...`);await new Promise(r=>setTimeout(r,3000));
    }
  }
  if(!deployRc||deployRc.status!==1)throw new Error('Deploy failed.');
  const code=await WS.evmProvider.getCode(deployRc.contractAddress);
  if(!code||code==='0x')throw new Error('No code at deployed address.');
  onStep(5,'done','Verified on-chain',Date.now()-t5);
  return{addr:deployRc.contractAddress,txHash:deployTx.hash,feeHash,elapsed:((Date.now()-t0)/1000).toFixed(1),chain:c};
}
