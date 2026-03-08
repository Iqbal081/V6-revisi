// features.js — All features, fully mapped to Solidity params
const BASE_FEE=15, FEAT_PRICE=5;

const FEATS_ERC20=[
  // ── Supply Management ──────────────────────────────────────────────────────
  {id:'mintable',  cat:'Supply',  icon:'🔨', name:'Mintable',         price:5,  free:false, desc:'Owner can mint new tokens after deploy. Optionally set a hard cap.',
   inputs:[{id:'mint-cap',label:'Max Supply Cap',ph:'0 = unlimited',hint:'0 means no cap',type:'number'}]},
  {id:'burnable',  cat:'Supply',  icon:'🔥', name:'Burnable',         price:0,  free:true,  desc:'Any holder can permanently destroy their own tokens, reducing total supply.',inputs:[]},
  {id:'capped',    cat:'Supply',  icon:'🔒', name:'Hard Supply Cap',  price:5,  free:false, desc:'Immutably cap the maximum supply. Cannot be raised after deploy.',
   inputs:[{id:'hard-cap',label:'Maximum Supply',ph:'1000000000',hint:'Cannot be changed after deploy',type:'number'}]},

  // ── Access Control ─────────────────────────────────────────────────────────
  {id:'pausable',  cat:'Control', icon:'⏸', name:'Pausable',         price:5,  free:false, desc:'Owner can pause ALL transfers in an emergency. Unpause to resume.',inputs:[]},
  {id:'blacklist', cat:'Control', icon:'🚫', name:'Blacklist',        price:5,  free:false, desc:'Owner can permanently block specific addresses from sending or receiving.',inputs:[]},
  {id:'whitelist', cat:'Control', icon:'✅', name:'Whitelist Mode',   price:5,  free:false, desc:'Only whitelisted addresses can transact. All others blocked by default.',inputs:[]},
  {id:'timelock',  cat:'Control', icon:'⏰', name:'Timelock',         price:5,  free:false, desc:'Admin actions require a delay before execution. Prevents rug pulls.',
   inputs:[{id:'tl-delay',label:'Delay (hours)',ph:'24',hint:'Hours before admin actions take effect',type:'number'}]},
  {id:'multisig',  cat:'Control', icon:'🔑', name:'Multi-sig Ready',  price:5,  free:false, desc:'Emit events compatible with Gnosis Safe and multi-sig governance tools.',inputs:[]},

  // ── Trading Protection ─────────────────────────────────────────────────────
  {id:'antibot',   cat:'Trading', icon:'🤖', name:'Anti-Bot',         price:5,  free:false, desc:'Block all non-owner trades for the first N blocks after launch.',
   inputs:[{id:'ab-blocks',label:'Blocked Blocks',ph:'3',hint:'1–10 blocks after deploy. Stops snipers.',type:'number',validate:v=>parseInt(v)>=1&&parseInt(v)<=10}]},
  {id:'antiwhale', cat:'Trading', icon:'🐳', name:'Anti-Whale',       price:5,  free:false, desc:'Enforce per-wallet max balance and per-tx max amount.',
   inputs:[{id:'aw-wallet',label:'Max Wallet %',ph:'2',hint:'e.g. 2 = max 2% of supply per wallet',type:'number',validate:v=>parseFloat(v)>=0.1&&parseFloat(v)<=100},
           {id:'aw-tx',    label:'Max Tx %',    ph:'0.5',hint:'e.g. 0.5 = max 0.5% per transaction',type:'number',validate:v=>parseFloat(v)>=0.01&&parseFloat(v)<=100}]},
  {id:'cooldown',  cat:'Trading', icon:'❄', name:'Transfer Cooldown', price:5,  free:false, desc:'Force a minimum time between sells per wallet. Stops rapid dump attacks.',
   inputs:[{id:'cd-secs',label:'Cooldown (seconds)',ph:'30',hint:'Minimum seconds between sells per wallet',type:'number',validate:v=>parseInt(v)>=5&&parseInt(v)<=3600}]},
  {id:'maxsell',   cat:'Trading', icon:'📊', name:'Max Daily Sell',   price:5,  free:false, desc:'Limit how much any wallet can sell per 24-hour period.',
   inputs:[{id:'ms-pct',label:'Max Sell/Day %',ph:'1',hint:'% of total supply per wallet per day',type:'number',validate:v=>parseFloat(v)>=0.01&&parseFloat(v)<=50}]},

  // ── Tax & Fees ─────────────────────────────────────────────────────────────
  {id:'tax',       cat:'Tax',     icon:'💸', name:'Transfer Tax',     price:5,  free:false, desc:'Auto-collect buy and sell tax. Route to treasury wallet.',
   inputs:[{id:'tax-buy', label:'Buy Tax %',  ph:'3',    hint:'% on DEX buys (max 25%)',type:'number',validate:v=>parseFloat(v)>=0&&parseFloat(v)<=25},
           {id:'tax-sell',label:'Sell Tax %', ph:'5',    hint:'% on DEX sells (max 25%)',type:'number',validate:v=>parseFloat(v)>=0&&parseFloat(v)<=25},
           {id:'tax-recv',label:'Treasury',   ph:'0x...',hint:'Where tax goes. Default: deployer',type:'text',full:true,validate:v=>/^0x[0-9a-fA-F]{40}$/.test(v)||v===''}]},
  {id:'deflation', cat:'Tax',     icon:'📉', name:'Deflationary',     price:5,  free:false, desc:'Auto-burn a % of every transfer, permanently shrinking supply.',
   inputs:[{id:'defl-bps',label:'Burn Rate (bps)',ph:'100',hint:'100 bps = 1% burned per transfer. Max 1000.',type:'number',validate:v=>parseInt(v)>=1&&parseInt(v)<=1000}]},
  {id:'reflect',   cat:'Tax',     icon:'💎', name:'Reflect Rewards',  price:5,  free:false, desc:'Redistribute a % of every transfer proportionally to all holders.',
   inputs:[{id:'refl-bps',label:'Reflect Rate (bps)',ph:'200',hint:'200 bps = 2% redistributed per tx',type:'number',validate:v=>parseInt(v)>=1&&parseInt(v)<=1000}]},
  {id:'buybback',  cat:'Tax',     icon:'🔄', name:'Auto Buyback',     price:5,  free:false, desc:'Collect sell tax into contract and auto-buyback tokens from DEX.',
   inputs:[{id:'bb-pct',label:'Buyback %',ph:'2',hint:'% of sell tax used for buyback',type:'number',validate:v=>parseFloat(v)>=0.1&&parseFloat(v)<=100}]},

  // ── Tokenomics & Vesting ───────────────────────────────────────────────────
  {id:'vesting',   cat:'Vest',    icon:'⏳', name:'Vesting Schedule', price:5,  free:false, desc:'Lock team/investor tokens with cliff + linear vesting.',
   inputs:[{id:'vest-cliff',label:'Cliff (days)',ph:'90',hint:'Days before any tokens release',type:'number'},
           {id:'vest-dur',  label:'Duration (days)',ph:'365',hint:'Total vesting period after cliff',type:'number'},
           {id:'vest-ben',  label:'Beneficiary',ph:'0x...',hint:'Address receiving vested tokens',type:'text',full:true}]},
  {id:'lock',      cat:'Vest',    icon:'🔐', name:'Liquidity Lock',   price:5,  free:false, desc:'Lock LP tokens in contract for N days post-launch.',
   inputs:[{id:'lock-days',label:'Lock (days)',ph:'180',hint:'Days LP tokens are locked',type:'number'},
           {id:'lock-lp',  label:'LP Token Address',ph:'0x...',hint:'LP token contract to lock',type:'text',full:true}]},
  {id:'staking',   cat:'Vest',    icon:'🏦', name:'Staking Module',   price:5,  free:false, desc:'Built-in staking: deposit tokens, earn token rewards over time.',
   inputs:[{id:'stk-rate',label:'APY %',ph:'12',hint:'Annual percentage yield for stakers',type:'number',validate:v=>parseFloat(v)>=0.1&&parseFloat(v)<=10000}]},

  // ── Standards & Governance ─────────────────────────────────────────────────
  {id:'permit',    cat:'Std',     icon:'✍', name:'EIP-2612 Permit',  price:0,  free:true,  desc:'Gasless approvals via off-chain signatures. Required by Uniswap V3.',inputs:[]},
  {id:'votes',     cat:'Std',     icon:'🗳', name:'Governance Votes', price:5,  free:false, desc:'Token balance = voting weight. Compatible with OpenZeppelin Governor.',inputs:[]},
  {id:'snapshot',  cat:'Std',     icon:'📸', name:'Snapshot',         price:5,  free:false, desc:'Record historical balances at any block for governance proposals.',inputs:[]},
  {id:'flashloan', cat:'Std',     icon:'⚡', name:'Flash Loan',       price:5,  free:false, desc:'Allow ERC-3156 flash loans from this token contract.',
   inputs:[{id:'fl-fee',label:'Flash Loan Fee (bps)',ph:'9',hint:'9 bps = 0.09% per flash loan (Uniswap standard)',type:'number',validate:v=>parseInt(v)>=0&&parseInt(v)<=100}]},
  {id:'dividend',  cat:'Std',     icon:'💰', name:'Dividend Token',   price:5,  free:false, desc:'Proportional ETH/BNB dividend distribution to all holders.',inputs:[]},
];

const FEATS_SPL=[
  {id:'freeze',   cat:'Auth',   icon:'❄', name:'Freeze Authority',    price:5, free:false, desc:'Retain freeze authority to freeze individual token accounts.',inputs:[]},
  {id:'mintauth', cat:'Auth',   icon:'🔨', name:'Keep Mint Authority', price:0, free:true,  desc:'Retain mint authority to issue more tokens later.',inputs:[]},
  {id:'meta',     cat:'Meta',   icon:'📄', name:'Metaplex Metadata',   price:5, free:false, desc:'On-chain name/symbol/URI via Metaplex Token Metadata program.',
   inputs:[{id:'meta-uri',label:'Metadata URI',ph:'https://arweave.net/...',hint:'JSON with name, symbol, image, description',type:'text',full:true}]},
  {id:'immutable',cat:'Auth',   icon:'🔒', name:'Immutable Metadata',  price:0, free:true,  desc:'Freeze metadata so it can never be changed after deploy.',inputs:[]},
  {id:'transfer', cat:'Ctrl',   icon:'⚙', name:'Transfer Hook',       price:5, free:false, desc:'Custom program executes on every transfer (compliance, rewards).',inputs:[]},
];

const FEATS_MOVE=[
  {id:'treasury', cat:'Auth',   icon:'🔨', name:'Keep TreasuryCap',   price:0, free:true,  desc:'Transfer TreasuryCap to your wallet. Enables future minting.',inputs:[]},
  {id:'freeze',   cat:'Auth',   icon:'❄', name:'DenyCap (Freeze)',    price:5, free:false, desc:'Retain DenyCap to block specific addresses.',inputs:[]},
  {id:'icon',     cat:'Meta',   icon:'🖼', name:'On-chain Icon',       price:0, free:true,  desc:'Register token icon URL in CoinMetadata.',
   inputs:[{id:'mv-icon',label:'Icon URL',ph:'https://...',hint:'512×512 PNG',type:'text',full:true}]},
  {id:'regulated',cat:'Ctrl',   icon:'⚖', name:'Regulated Currency',  price:5, free:false, desc:'Use create_regulated_currency for compliance features.',inputs:[]},
];

function getFeats(type){
  if(type==='erc20') return FEATS_ERC20;
  if(type==='spl')   return FEATS_SPL;
  if(type==='move')  return FEATS_MOVE;
  return[];
}
function calcTotal(activeFeats,type){
  const feats=getFeats(type);
  let extra=0,rows=[];
  for(const fid of activeFeats){const d=feats.find(f=>f.id===fid);if(d){if(!d.free&&d.price>0)extra+=d.price;rows.push(d);}}
  return{base:BASE_FEE,extra,total:BASE_FEE+extra,rows};
}
