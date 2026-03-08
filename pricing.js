// pricing.js
const FALLBACK={ETH:3200,BNB:600,MATIC:0.8,SOL:180,SUI:3,AVAX:35};
const AppState={
  prices:Object.fromEntries(Object.entries(FALLBACK).map(([k,v])=>[k,{usd:v,chg:0}])),
  selId:'erc20-base',selChain:'base',selType:'erc20',
  activeFeats:new Set(),logoDataUrl:null,
  deploys:parseInt(localStorage.getItem('cf_deploys')||'0'),
};

async function fetchPrices(){
  try{
    const r=await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum,binancecoin,matic-network,solana,sui,avalanche-2&vs_currencies=usd&include_24hr_change=true',{signal:AbortSignal.timeout(7000)});
    if(!r.ok)throw 0;
    const d=await r.json();
    const map={ETH:'ethereum',BNB:'binancecoin',MATIC:'matic-network',SOL:'solana',SUI:'sui',AVAX:'avalanche-2'};
    for(const[sym,cid]of Object.entries(map)){
      if(d[cid])AppState.prices[sym]={usd:d[cid].usd||FALLBACK[sym],chg:d[cid].usd_24h_change||0};
    }
  }catch(_){}
  if(typeof renderPriceBar==='function')renderPriceBar();
  if(typeof renderSummary==='function')renderSummary();
}
fetchPrices();setInterval(fetchPrices,60000);

function nativeUSD(chainKey){const n=CHAINS[chainKey]?.native;return AppState.prices[n]?.usd||FALLBACK[n]||3200;}
function feeNative(chainKey,usd){return(usd/nativeUSD(chainKey)).toFixed(6);}
function feeWei(chainKey,usd){return ethers.parseEther((usd/nativeUSD(chainKey)).toFixed(8));}
