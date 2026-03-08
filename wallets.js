// wallets.js
const WALLETS=[
  {id:'rabby',   name:'Rabby',          desc:'Security-first EVM',    ico:'🐰',detect:()=>!!window.ethereum?.isRabby,            getP:()=>window.ethereum,                               getSol:null,              chains:['evm'],           url:'https://rabby.io',             pop:true},
  {id:'okx',     name:'OKX Wallet',     desc:'EVM + Solana + more',   ico:'⭕',detect:()=>!!(window.okxwallet||window.ethereum?.isOKExWallet),getP:()=>window.okxwallet||window.ethereum,getSol:()=>window.okxwallet?.solana,chains:['evm','solana'],url:'https://okx.com/web3',         pop:true},
  {id:'binance', name:'Binance Web3',   desc:'Official Binance',      ico:'🟡',detect:()=>!!window.BinanceChain,                 getP:()=>window.BinanceChain||window.ethereum,          getSol:null,              chains:['evm'],           url:'https://binance.com/web3wallet',pop:true},
  {id:'bybit',   name:'Bybit Wallet',   desc:'Web3 by Bybit',         ico:'🟠',detect:()=>!!window.bybitWallet,                  getP:()=>window.bybitWallet||window.ethereum,           getSol:null,              chains:['evm'],           url:'https://bybit.com/en/web3',    pop:true},
  {id:'phantom', name:'Phantom',        desc:'Solana + EVM',          ico:'👻',detect:()=>!!(window.phantom?.solana||window.solana?.isPhantom),getP:()=>window.ethereum,getSol:()=>window.phantom?.solana||window.solana,chains:['evm','solana'],url:'https://phantom.app',          pop:true},
  {id:'coinbase',name:'Coinbase Wallet',desc:'Self-custody',          ico:'🔵',detect:()=>!!(window.coinbaseWalletExtension||window.ethereum?.isCoinbaseWallet),getP:()=>window.coinbaseWalletExtension||window.ethereum,getSol:null,chains:['evm'],url:'https://coinbase.com/wallet',pop:false},
  {id:'brave',   name:'Brave Wallet',   desc:'Built-in browser',      ico:'🦁',detect:()=>!!window.ethereum?.isBraveWallet,      getP:()=>window.ethereum,                               getSol:null,              chains:['evm'],           url:'https://brave.com',            pop:false},
  {id:'frame',   name:'Frame',          desc:'Desktop Web3',          ico:'🖼',detect:()=>!!window.ethereum?.isFrame,            getP:()=>window.ethereum,                               getSol:null,              chains:['evm'],           url:'https://frame.sh',             pop:false},
];

const WS={evmProvider:null,evmSigner:null,evmAddress:null,evmChainId:null,evmBalance:null,solProvider:null,solAddress:null,walletId:null,walletName:null,connected:false};

// Profile state
const Profile={username:localStorage.getItem('cf_username')||'',email:localStorage.getItem('cf_email')||'',avatar:localStorage.getItem('cf_avatar')||'',gmailLinked:!!localStorage.getItem('cf_gmail')};

async function connectEVM(wallet){
  const raw=wallet.getP();if(!raw)throw new Error(`${wallet.name} not installed.`);
  const p=new ethers.BrowserProvider(raw);
  await p.send('eth_requestAccounts',[]);
  const s=await p.getSigner(),addr=await s.getAddress();
  const net=await p.getNetwork();
  const bal=await p.getBalance(addr);
  WS.evmProvider=p;WS.evmSigner=s;WS.evmAddress=addr;WS.evmChainId=Number(net.chainId);
  WS.evmBalance=parseFloat(ethers.formatEther(bal)).toFixed(4);
  WS.walletId=wallet.id;WS.walletName=wallet.name;WS.connected=true;
  localStorage.setItem('cf_wallet',wallet.id);localStorage.setItem('cf_wname',wallet.name);

  // Watch for account/chain changes
  raw.on&&raw.on('accountsChanged',accs=>{if(!accs.length)disconnectWallet();else refreshWalletInfo();});
  raw.on&&raw.on('chainChanged',()=>refreshWalletInfo());
  return addr;
}

async function connectSolana(wallet){
  const sp=wallet.getSol&&wallet.getSol();if(!sp)throw new Error(`${wallet.name} has no Solana support.`);
  const resp=await sp.connect();
  const addr=resp.publicKey?.toString()||sp.publicKey?.toString();
  if(!addr)throw new Error('Could not get Solana address.');
  WS.solProvider=sp;WS.solAddress=addr;WS.walletId=wallet.id;WS.walletName=wallet.name;WS.connected=true;
  // Get SOL balance via RPC
  try{
    const r=await fetch(CHAINS.solana.rpc,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'getBalance',params:[addr]})});
    const d=await r.json();WS.solBalance=(d.result?.value/1e9||0).toFixed(4);
  }catch(_){WS.solBalance='—';}
  localStorage.setItem('cf_wallet',wallet.id);localStorage.setItem('cf_wname',wallet.name);
  return addr;
}

async function refreshWalletInfo(){
  if(!WS.evmProvider||!WS.evmAddress)return;
  try{
    const net=await WS.evmProvider.getNetwork();WS.evmChainId=Number(net.chainId);
    const bal=await WS.evmProvider.getBalance(WS.evmAddress);
    WS.evmBalance=parseFloat(ethers.formatEther(bal)).toFixed(4);
    if(typeof onWalletConnected==='function')onWalletConnected(false);
  }catch(_){}
}

async function tryReconnect(){
  const wid=localStorage.getItem('cf_wallet');if(!wid||!window.ethereum)return false;
  try{
    const w=WALLETS.find(x=>x.id===wid);if(!w||!w.detect())return false;
    const p=new ethers.BrowserProvider(w.getP());
    const accs=await p.listAccounts();if(!accs.length)return false;
    const s=await p.getSigner(),addr=await s.getAddress(),net=await p.getNetwork();
    const bal=await p.getBalance(addr);
    WS.evmProvider=p;WS.evmSigner=s;WS.evmAddress=addr;WS.evmChainId=Number(net.chainId);
    WS.evmBalance=parseFloat(ethers.formatEther(bal)).toFixed(4);
    WS.walletId=wid;WS.walletName=localStorage.getItem('cf_wname')||'Wallet';WS.connected=true;
    return true;
  }catch(_){return false;}
}

async function switchToChain(chainKey){
  const c=CHAINS[chainKey];if(!c?.chainId||!WS.evmProvider)return;
  const hex='0x'+c.chainId.toString(16);
  try{await WS.evmProvider.send('wallet_switchEthereumChain',[{chainId:hex}]);}
  catch(e){
    if(e.code===4902||e?.data?.originalError?.code===4902){
      await WS.evmProvider.send('wallet_addEthereumChain',[{chainId:hex,chainName:c.name,rpcUrls:[c.rpc],nativeCurrency:{name:c.native,symbol:c.native,decimals:18},blockExplorerUrls:[c.exp]}]);
    }else throw e;
  }
  WS.evmProvider=new ethers.BrowserProvider(WS.evmProvider._provider||window.ethereum);
  WS.evmSigner=await WS.evmProvider.getSigner();
  await refreshWalletInfo();
}

function disconnectWallet(){
  Object.assign(WS,{evmProvider:null,evmSigner:null,evmAddress:null,evmChainId:null,evmBalance:null,solProvider:null,solAddress:null,walletId:null,walletName:null,connected:false});
  localStorage.removeItem('cf_wallet');localStorage.removeItem('cf_wname');
}

function getConnectedChainName(){
  if(!WS.connected)return'—';
  if(WS.solAddress)return'Solana';
  const found=Object.values(CHAINS).find(c=>c.chainId===WS.evmChainId);
  return found?.name||`Chain ${WS.evmChainId}`;
}

function getConnectedNative(){
  if(WS.solAddress)return'SOL';
  const found=Object.values(CHAINS).find(c=>c.chainId===WS.evmChainId);
  return found?.native||'ETH';
}
