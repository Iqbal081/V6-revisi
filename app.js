// app.js — ChainForge V6
'use strict';

// ── MENU ─────────────────────────────────────────────────────────────────────
const MENU=[
  {group:'ERC-20 Token',items:[
    {id:'erc20-eth', chain:'ethereum',type:'erc20',name:'ERC-20',sub:'Ethereum Mainnet'},
    {id:'erc20-base',chain:'base',    type:'erc20',name:'ERC-20',sub:'Base'},
    {id:'erc20-bsc', chain:'bsc',     type:'erc20',name:'BEP-20',sub:'BNB Chain'},
    {id:'erc20-arb', chain:'arbitrum',type:'erc20',name:'ERC-20',sub:'Arbitrum'},
    {id:'erc20-poly',chain:'polygon', type:'erc20',name:'ERC-20',sub:'Polygon'},
    {id:'erc20-avax',chain:'avalanche',type:'erc20',name:'ERC-20',sub:'Avalanche',isNew:true},
    {id:'erc20-op',  chain:'optimism',type:'erc20',name:'ERC-20',sub:'Optimism',isNew:true},
  ]},
  {group:'Solana SPL',items:[
    {id:'spl-sol',chain:'solana',type:'spl',name:'SPL Token',sub:'Solana Mainnet'},
  ]},
  {group:'SUI Move',items:[
    {id:'move-sui',chain:'sui',type:'move',name:'Move Coin',sub:'Export package → deploy via CLI'},
  ]},
];
const allItems=MENU.flatMap(g=>g.items);

// ── INIT ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded',async()=>{
  buildSidebar();selectItem('erc20-base');
  renderPriceBar();
  const ok=await tryReconnect();
  if(ok)onWalletConnected(false);
  document.getElementById('statDeploys').textContent=AppState.deploys;
  document.getElementById('statDeploys2').textContent=AppState.deploys;
});

// ── PRICE BAR ─────────────────────────────────────────────────────────────────
function renderPriceBar(){
  const bar=document.getElementById('priceBar');if(!bar)return;
  const items=[
    {sym:'ETH',col:'#627EEA'},{sym:'BNB',col:'#F0B90B'},{sym:'MATIC',col:'#8247E5'},
    {sym:'SOL',col:'#9945FF'},{sym:'SUI',col:'#4DA2FF'},{sym:'AVAX',col:'#E84142'},
  ];
  bar.innerHTML=items.map(({sym,col})=>{
    const p=AppState.prices[sym]||{usd:0,chg:0};
    const chgCls=p.chg>=0?'up':'dn',sign=p.chg>=0?'+':'';
    const priceStr=p.usd>=100?'$'+p.usd.toLocaleString('en',{maximumFractionDigits:2}):'$'+p.usd.toFixed(4);
    return`<div class="pb-item"><div class="pb-dot" style="background:${col}"></div><span class="pb-sym">${sym}</span><span class="pb-price">${priceStr}</span><span class="pb-chg ${chgCls}">${sign}${p.chg.toFixed(1)}%</span></div>`;
  }).join('');
}

// ── SIDEBAR ───────────────────────────────────────────────────────────────────
function buildSidebar(){
  const sb=document.getElementById('sidebarEl');sb.innerHTML='';
  for(const grp of MENU){
    const sec=el('div','sb-section');
    sec.innerHTML=`<div class="sb-label">${grp.group}</div>`;
    for(const item of grp.items){
      const c=CHAINS[item.chain];
      const btn=el('button','sb-item'+(item.id===AppState.selId?' active':''));
      btn.innerHTML=`<div class="sb-icon">${c.svg}</div><div style="flex:1;min-width:0"><div class="sb-name">${item.name}</div><div class="sb-sub">${item.sub}</div></div><span class="tag ${c.tag}">${c.short}</span>${item.isNew?'<span class="sb-new">NEW</span>':''}`;
      btn.onclick=()=>{Sounds.click();selectItem(item.id);};
      sec.appendChild(btn);
    }
    sb.appendChild(sec);
  }
  // footer
  const{total}=calcTotal(AppState.activeFeats,AppState.selType);
  const c=CHAINS[AppState.selChain];
  const ft=el('div','sb-footer');
  ft.innerHTML=`
    <div class="sb-fee-row"><span>Base fee</span><span>$${BASE_FEE}</span></div>
    <div class="sb-fee-row"><span>Per feature</span><span>+$${FEAT_PRICE}</span></div>
    <div class="sb-fee-row total"><span>Total</span><span id="sbTotal">$${total}</span></div>`;
  sb.appendChild(ft);
}

// ── SELECT ITEM ───────────────────────────────────────────────────────────────
function selectItem(id){
  const item=allItems.find(i=>i.id===id);if(!item)return;
  AppState.selId=id;AppState.selChain=item.chain;AppState.selType=item.type;
  AppState.activeFeats=new Set();AppState.logoDataUrl=null;
  buildSidebar();renderPanel();renderSummary();
}

// ── RENDER PANEL ──────────────────────────────────────────────────────────────
function renderPanel(){
  const c=CHAINS[AppState.selChain],feats=getFeats(AppState.selType),spec=getLogoSpec(AppState.selChain);
  const isSol=AppState.selType==='spl',isSui=AppState.selType==='move';
  const label={erc20:'ERC-20 Token',spl:'SPL Token',move:'Move Coin'}[AppState.selType];
  const panel=document.getElementById('panelEl');
  panel.innerHTML=`<div class="panel-inner" id="panelInner">
    <!-- Header -->
    <div>
      <div class="sec-head"><span class="sec-lbl">Configure</span><div class="sec-line"></div></div>
      <div class="panel-title">${label} <span class="chain-dim">on ${c.name}</span></div>
      ${isSol?`<div class="notice info">Deploys via <strong>@solana/spl-token</strong> in-browser. Requires Phantom or OKX wallet with Solana.</div>`:''}
      ${isSui?`<div class="notice warn">Move programs need the Move CLI compiler. We generate a complete <strong>Move package ZIP</strong> — run <code>sui client publish</code> yourself.</div>`:''}
    </div>

    <!-- Logo -->
    <div>
      <div class="sec-head"><span class="sec-lbl">Token Logo</span><div class="sec-line"></div></div>
      <div class="logo-area" id="logoArea">
        <input type="file" id="logoInput" accept="image/png,image/svg+xml,image/webp" onchange="handleLogo(event)"/>
        <div class="logo-prev" id="logoPrev">🪙</div>
        <div>
          <div class="logo-title">Upload Token Logo</div>
          <div class="logo-spec">${spec.formats} · max ${spec.maxKB}KB · ${spec.size}×${spec.size}px square<br/><span style="opacity:.6">${spec.note}</span></div>
          <div class="logo-status" id="logoStatus"></div>
        </div>
      </div>
    </div>

    <!-- Params -->
    <div>
      <div class="sec-head"><span class="sec-lbl">Token Parameters</span><div class="sec-line"></div></div>
      ${renderParams(AppState.selType)}
    </div>

    <!-- Features -->
    ${feats.length?`
    <div>
      <div class="sec-head"><span class="sec-lbl">Features</span><div class="sec-line"></div><span class="sec-hint">click to add · <span id="featCount">0</span> selected</span></div>
      ${renderFeatCats(feats)}
      <div class="feat-grid" id="featGrid"></div>
    </div>`:''}
  </div>`;

  if(feats.length){
    buildFeatGrid(feats,'all');
    addFeatCatListeners(feats);
  }
  // Reconnect steps to right panel
  document.getElementById('deployBtn').addEventListener('click',handleDeploy);
}

function renderParams(type){
  const n=CHAINS[AppState.selChain].native;
  if(type==='erc20')return`
    <div class="fg c2"><div class="field"><label>Token Name *</label><input id="p-name" placeholder="My Token" oninput="sanitize(this,'name')"/></div>
    <div class="field"><label>Symbol * <span style="color:var(--muted);font-size:7px">(letters only)</span></label><input id="p-sym" placeholder="MTK" maxlength="10" oninput="sanitize(this,'sym')"/></div></div>
    <div class="fg c3"><div class="field"><label>Total Supply *</label><input type="number" id="p-sup" placeholder="1,000,000,000" min="1" max="999999999999999"/></div>
    <div class="field"><label>Decimals</label><input type="number" id="p-dec" value="18" min="0" max="18"/></div>
    <div class="field"><label>Est. Market Cap</label><input id="p-mcap" placeholder="$0" readonly style="color:var(--dim)"/></div></div>`;
  if(type==='spl')return`
    <div class="fg c2"><div class="field"><label>Token Name *</label><input id="p-name" placeholder="My SPL Token"/></div>
    <div class="field"><label>Symbol *</label><input id="p-sym" placeholder="MST" maxlength="10" oninput="sanitize(this,'sym')"/></div></div>
    <div class="fg c2"><div class="field"><label>Total Supply *</label><input type="number" id="p-sup" placeholder="1000000000"/></div>
    <div class="field"><label>Decimals</label><input type="number" id="p-dec" value="9" min="0" max="9"/></div></div>`;
  return`
    <div class="fg c2"><div class="field"><label>Coin Name *</label><input id="p-name" placeholder="My Coin"/></div>
    <div class="field"><label>Symbol *</label><input id="p-sym" placeholder="MC" maxlength="10" oninput="sanitize(this,'sym')"/></div></div>
    <div class="fg c2"><div class="field"><label>Total Supply *</label><input type="number" id="p-sup" placeholder="1000000000"/></div>
    <div class="field"><label>Decimals</label><input type="number" id="p-dec" value="9" min="0" max="9"/></div></div>
    <div class="fg c1"><div class="field"><label>Description</label><input id="p-desc" placeholder="Short description for CoinMetadata"/></div></div>`;
}

function sanitize(el,mode){
  if(mode==='sym')el.value=el.value.replace(/[^A-Za-z0-9]/g,'').toUpperCase();
  if(mode==='name')el.value=el.value.replace(/[<>"'&\\]/g,'');
  // Update market cap estimate
  if(mode==='sym'||mode==='name'){
    const sup=parseFloat(document.getElementById('p-sup')?.value)||0;
    const mcEl=document.getElementById('p-mcap');
    if(mcEl&&sup)mcEl.value='~$'+(sup*0.0001).toLocaleString('en',{maximumFractionDigits:0})+' at $0.0001';
  }
}

// ── FEATURE CATS ──────────────────────────────────────────────────────────────
function renderFeatCats(feats){
  const cats=[...new Set(feats.map(f=>f.cat))];
  return`<div class="feat-cats"><button class="feat-cat-btn active" data-cat="all" onclick="filterFeat('all')">All</button>${cats.map(c=>`<button class="feat-cat-btn" data-cat="${c}" onclick="filterFeat('${c}')">${c}</button>`).join('')}</div>`;
}
function addFeatCatListeners(){}// inline onclick handles it
function filterFeat(cat){
  document.querySelectorAll('.feat-cat-btn').forEach(b=>b.classList.toggle('active',b.dataset.cat===cat));
  const feats=getFeats(AppState.selType);
  buildFeatGrid(feats,cat);
}
function buildFeatGrid(feats,cat='all'){
  const g=document.getElementById('featGrid');if(!g)return;
  const filtered=cat==='all'?feats:feats.filter(f=>f.cat===cat);
  g.innerHTML='';
  filtered.forEach(f=>{
    const on=AppState.activeFeats.has(f.id);
    const card=el('div','fc'+(on?' on':''));
    card.dataset.id=f.id;
    const subHtml=f.inputs.length?buildSubInputs(f):'';
    card.innerHTML=`<div class="fc-toggle" onclick="toggleFeat('${f.id}')">
      <div class="fc-chk"></div>
      <div style="flex:1">
        <div class="fc-cat">${f.cat}</div>
        <div style="display:flex;align-items:center;gap:5px"><span class="fc-icon">${f.icon}</span><span class="fc-name">${f.name}</span></div>
        <div class="fc-desc">${f.desc}</div>
        <div class="fc-price ${f.free?'free':'paid'}">${f.free?'✓ FREE':'+$'+f.price}</div>
      </div></div>${subHtml?`<div class="fc-sub">${subHtml}</div>`:''}`;
    g.appendChild(card);
  });
}

function buildSubInputs(f){
  let html='',row=[];
  const flush=n=>{if(!row.length)return;html+=`<div class="fi-row ${n>1?'c2':''}">${row.map(fi=>`<div class="fi"><label>${fi.label}</label><input id="fi-${fi.id}" placeholder="${fi.ph}" type="${fi.type||'text'}"/>${fi.hint?`<div class="fi-note">${fi.hint}</div>`:''}</div>`).join('')}</div>`;row=[];};
  for(const fi of f.inputs){
    if(fi.full){flush(row.length);html+=`<div class="fi-row"><div class="fi"><label>${fi.label}</label><input id="fi-${fi.id}" placeholder="${fi.ph}"/>${fi.hint?`<div class="fi-note">${fi.hint}</div>`:''}</div></div>`;}
    else{row.push(fi);if(row.length===2)flush(2);}
  }
  flush(row.length);return html;
}

function toggleFeat(id){
  Sounds.click();
  AppState.activeFeats.has(id)?AppState.activeFeats.delete(id):AppState.activeFeats.add(id);
  document.querySelector(`.fc[data-id="${id}"]`)?.classList.toggle('on');
  const cnt=AppState.activeFeats.size;
  const fc=document.getElementById('featCount');if(fc)fc.textContent=cnt;
  renderSummary();
  const sb=document.getElementById('sbTotal');
  if(sb)sb.textContent='$'+calcTotal(AppState.activeFeats,AppState.selType).total;
}

// ── RIGHT PANEL SUMMARY ───────────────────────────────────────────────────────
function renderSummary(){
  const rp=document.getElementById('rpanelSummary');if(!rp)return;
  const{base,extra,total,rows}=calcTotal(AppState.activeFeats,AppState.selType);
  const c=CHAINS[AppState.selChain];
  const px=nativeUSD(AppState.selChain);
  const nat=feeNative(AppState.selChain,total);
  rp.innerHTML=`
    <div class="rp-label">Order Summary</div>
    <div class="os-row"><span class="os-item">Base deploy</span><span class="os-price">$${base}</span></div>
    ${rows.map(d=>`<div class="os-row"><span class="os-item feat">${d.name}</span><span class="os-price ${d.free?'free':''}">${d.free?'FREE':'+$'+d.price}</span></div>`).join('')}
    <div class="os-total">
      <div class="os-total-l">Total</div>
      <div class="os-total-usd">$${total}</div>
      <div class="os-total-native">≈ ${parseFloat(nat).toFixed(5)} ${c.native} @ $${px.toLocaleString()}</div>
      <div class="os-chain-info">Chain: <strong>${c.name}</strong><br/>Gas: <strong>User pays</strong><br/>Retry: <strong>3× auto</strong><br/>Ownership: <strong>Full</strong></div>
    </div>`;
}

// ── LOGO ──────────────────────────────────────────────────────────────────────
function handleLogo(e){
  const file=e.target.files[0];if(!file)return;
  const spec=getLogoSpec(AppState.selChain),st=document.getElementById('logoStatus');
  st.className='logo-status';st.textContent='';
  if(file.size>spec.maxKB*1024){st.className='logo-status err';st.textContent=`✕ ${(file.size/1024).toFixed(0)}KB > ${spec.maxKB}KB limit`;return;}
  const r=new FileReader();
  r.onload=ev=>{
    const img=new Image();
    img.onload=()=>{
      if(img.width!==img.height){st.className='logo-status err';st.textContent=`✕ Must be square (got ${img.width}×${img.height})`;return;}
      AppState.logoDataUrl=ev.target.result;
      document.getElementById('logoPrev').innerHTML=`<img src="${AppState.logoDataUrl}"/>`;
      st.className='logo-status ok';st.textContent=`✓ ${file.name} · ${img.width}×${img.height}px`;
    };img.src=ev.target.result;
  };r.readAsDataURL(file);
}

// ── STEPS (right panel) ───────────────────────────────────────────────────────
function showSteps(){document.getElementById('stepsWrap').style.display='block';}
function setStep(n,state,txt,ms){
  const STEPS_LABELS={erc20:['Switch network','Pay platform fee','Compile contract','Estimate gas','Deploy & verify'],spl:['Load SDK','Pay platform fee','Create mint','Mint supply','Verify'],move:[]};
  for(let i=1;i<=5;i++){
    const num=document.getElementById('sn'+i),tx=document.getElementById('st'+i),tm=document.getElementById('stm'+i);
    if(!num)continue;
    if(i<n){num.className='step-num done';num.textContent='✓';tx.className='step-txt done';}
    else if(i===n){
      num.className='step-num '+state;num.textContent=state==='done'?'✓':state==='fail'?'✕':String(i);
      tx.className='step-txt'+(['active','fail'].includes(state)?' '+state:'');
      if(txt)tx.textContent=txt;if(ms&&tm)tm.textContent=(ms/1000).toFixed(1)+'s';
    }else{num.className='step-num';num.textContent=String(i);tx.className='step-txt';}
  }
}

// ── STATUS ────────────────────────────────────────────────────────────────────
function setStatus(msg,type){
  const el=document.getElementById('statusMsg');if(!el)return;
  el.className='status-msg show '+type;el.innerHTML=msg;
  if(type==='ok'||type==='err')el.scrollIntoView({behavior:'smooth',block:'nearest'});
}

// ── VALIDATE ──────────────────────────────────────────────────────────────────
function gv(id){return document.getElementById(id)?.value?.trim()||'';}
function validate(){
  const name=gv('p-name'),sym=gv('p-sym'),sup=gv('p-sup');
  if(!name){setStatus('Token name is required.','err');return false;}
  if(!sym){setStatus('Symbol is required.','err');return false;}
  if(!/^[A-Za-z0-9]+$/.test(sym)){setStatus('Symbol: letters and numbers only.','err');return false;}
  if(!sup||isNaN(+sup)||+sup<=0){setStatus('Valid total supply required.','err');return false;}
  if(+sup>999999999999999){setStatus('Supply too large (max 999,999,999,999,999).','err');return false;}
  for(const fid of AppState.activeFeats){
    const d=getFeats(AppState.selType).find(f=>f.id===fid);
    if(!d)continue;
    for(const inp of d.inputs){
      const v=gv('fi-'+inp.id);
      if(inp.validate&&v&&!inp.validate(v)){setStatus(`Invalid "${inp.label}" in ${d.name}.`,'err');return false;}
    }
  }
  return true;
}

// ── DEPLOY HANDLER ────────────────────────────────────────────────────────────
async function handleDeploy(){
  if(AppState.selType==='move'){
    if(!validate())return;
    const res=await generateSUI({name:gv('p-name'),symbol:gv('p-sym'),supply:gv('p-sup'),decimals:gv('p-dec')||'9',description:gv('p-desc'),activeFeats:AppState.activeFeats});
    setStatus(`📦 Exported <strong>${res.mod}_move.${res.format}</strong>. Run <code>sui move build && sui client publish --gas-budget 200000000</code>`,'ok');
    return;
  }
  if(!WS.connected){openWalletModal();return;}
  if(!validate())return;

  const btn=document.getElementById('deployBtn');
  btn.disabled=true;btn.classList.add('loading');
  showSteps();
  const{total}=calcTotal(AppState.activeFeats,AppState.selType);
  const params={
    chainId:AppState.selChain,
    name:gv('p-name'),symbol:gv('p-sym'),
    supply:gv('p-sup'),decimals:parseInt(gv('p-dec')||'18'),
    activeFeats:AppState.activeFeats,
    aw_wallet:gv('fi-aw-wallet'),aw_tx:gv('fi-aw-tx'),
    tax_buy:gv('fi-tax-buy'),tax_sell:gv('fi-tax-sell'),tax_recv:gv('fi-tax-recv'),
    ab_blocks:gv('fi-ab-blocks'),defl_bps:gv('fi-defl-bps'),refl_bps:gv('fi-refl-bps'),
    cd_secs:gv('fi-cd-secs'),fl_fee:gv('fi-fl-fee'),
  };

  try{
    let res;
    if(AppState.selType==='erc20'){
      res=await deployEVM(params,total,(n,s,t,ms)=>setStep(n,s,t,ms),setStatus);
      AppState.deploys++;localStorage.setItem('cf_deploys',AppState.deploys);
      updateStats();
      Sounds.success();
      showSuccessOverlay({name:params.name,symbol:params.symbol,address:res.addr,txHash:res.txHash,chain:res.chain,feats:[...AppState.activeFeats],total,elapsed:res.elapsed});
    }else if(AppState.selType==='spl'){
      res=await deploySolana(params,(n,s,t,ms)=>setStep(n,s,t,ms),setStatus);
      AppState.deploys++;localStorage.setItem('cf_deploys',AppState.deploys);
      updateStats();
      Sounds.success();
      setStatus(`✅ <strong>${params.name} (${params.symbol})</strong> on Solana<br/>Mint: <a href="https://solscan.io/token/${res.mintAddr}" target="_blank">${res.mintAddr.slice(0,20)}...</a><br/>Supply: <strong>${Number(params.supply).toLocaleString()}</strong> · Mint auth revoked: <strong>${res.mintRevoked}</strong><br/><a href="https://solscan.io/token/${res.mintAddr}" target="_blank">View on Solscan →</a>`,'ok');
    }
  }catch(e){
    console.error(e);Sounds.error();
    // Mark active step as failed
    for(let i=5;i>=1;i--){if(document.getElementById('sn'+i)?.classList.contains('active')){setStep(i,'fail',e.message?.slice(0,55)||'Error');break;}}
    setStatus('❌ '+( e.message||'Unknown error'),'err');
  }
  btn.disabled=false;btn.classList.remove('loading');
}

// ── SUCCESS OVERLAY ───────────────────────────────────────────────────────────
function showSuccessOverlay({name,symbol,address,txHash,chain,feats,total,elapsed}){
  const ov=document.getElementById('successOverlay');
  document.getElementById('so-name').textContent=`${name} (${symbol})`;
  document.getElementById('so-chain').textContent=chain.name;
  document.getElementById('so-addr').textContent=address;
  document.getElementById('so-addr').onclick=()=>navigator.clipboard.writeText(address);
  document.getElementById('so-explorer').href=`${chain.exp}/address/${address}`;
  document.getElementById('so-tx').href=`${chain.exp}/tx/${txHash}`;
  document.getElementById('so-feats').textContent=feats.length?feats.join(', '):'None';
  document.getElementById('so-total').textContent='$'+total;
  document.getElementById('so-elapsed').textContent=elapsed+'s';
  ov.classList.add('show');
  spawnConfetti();
}
function closeSuccessOverlay(){document.getElementById('successOverlay').classList.remove('show');}

function spawnConfetti(){
  const con=document.getElementById('confettiCon');con.innerHTML='';
  const cols=['#ff6b2b','#ffaa00','#00d4a0','#4da6ff','#a78bfa','#ff3b5c','#fff'];
  for(let i=0;i<80;i++){
    const c=el('div','confetti');
    c.style.cssText=`left:${Math.random()*100}%;background:${cols[i%cols.length]};width:${6+Math.random()*8}px;height:${6+Math.random()*8}px;border-radius:${Math.random()>.5?'50%':'3px'};animation-duration:${2+Math.random()*2}s;animation-delay:${Math.random()*1}s`;
    con.appendChild(c);
  }
  setTimeout(()=>con.innerHTML='',5000);
}

function updateStats(){
  document.querySelectorAll('[data-stat-deploys]').forEach(el=>el.textContent=AppState.deploys);
  document.getElementById('statDeploys').textContent=AppState.deploys;
  document.getElementById('statDeploys2').textContent=AppState.deploys;
}

// ── WALLET MODAL ──────────────────────────────────────────────────────────────
function openWalletModal(){
  buildWalletList();
  document.getElementById('walletOverlay').classList.add('show');
  document.getElementById('wspin').classList.remove('show');
  document.getElementById('werr').classList.remove('show');
  document.getElementById('wlistWrap').style.display='';
  showWalletTab('connect');
}
function closeWalletModal(){document.getElementById('walletOverlay').classList.remove('show');}

function showWalletTab(tab){
  document.querySelectorAll('.wtab').forEach(t=>t.classList.toggle('active',t.dataset.tab===tab));
  document.getElementById('wTabConnect').style.display=tab==='connect'?'':'none';
  document.getElementById('wTabProfile').style.display=tab==='profile'?'':'none';
}

function buildWalletList(){
  const det=[],all=[];
  for(const w of WALLETS)(w.detect()?det:all).push(w);
  document.getElementById('wDetSec').style.display=det.length?'':'none';
  document.getElementById('wDetList').innerHTML='';document.getElementById('wAllList').innerHTML='';
  det.forEach(w=>document.getElementById('wDetList').appendChild(makeWItem(w,true)));
  all.forEach(w=>document.getElementById('wAllList').appendChild(makeWItem(w,false)));
}
function makeWItem(w,isDet){
  const d=el('div','witem '+(isDet?'det':'ins'));
  d.innerHTML=`<div class="wico">${w.ico}</div><div style="flex:1"><div class="wname">${w.name}</div><div class="wdesc">${w.desc}</div></div><span class="wbadge ${isDet?'wb-det':w.pop?'wb-pop':'wb-ins'}">${isDet?'DETECTED':w.pop?'POPULAR':'INSTALL'}</span>`;
  d.onclick=()=>isDet?doConnect(w):window.open(w.url,'_blank');
  return d;
}
async function doConnect(wallet){
  document.getElementById('wlistWrap').style.display='none';
  const sp=document.getElementById('wspin');sp.classList.add('show');
  document.getElementById('wSpinMsg').textContent='Opening '+wallet.name+'...';
  document.getElementById('werr').classList.remove('show');
  try{
    const isSol=AppState.selType==='spl';
    if(isSol&&wallet.getSol)await connectSolana(wallet);
    else await connectEVM(wallet);
    closeWalletModal();onWalletConnected(true);Sounds.connect();
  }catch(e){
    sp.classList.remove('show');
    const err=document.getElementById('werr');err.classList.add('show');
    err.textContent=e.message?.slice(0,120)||'Connection failed.';
    setTimeout(()=>{err.classList.remove('show');document.getElementById('wlistWrap').style.display='';},3500);
  }
}

function onWalletConnected(animate){
  const addr=WS.evmAddress||WS.solAddress||'';
  const short=addr.length>20?addr.slice(0,6)+'...'+addr.slice(-4):addr;
  const native=getConnectedNative();
  const balance=WS.evmBalance||WS.solBalance||'—';
  const netName=getConnectedChainName();
  // Nav button
  const btn=document.getElementById('connectBtn');
  btn.classList.add('live');
  document.getElementById('connectLabel').textContent=short;
  // Conn bar
  document.getElementById('connBar').classList.add('show');
  document.getElementById('cb-wallet').textContent=WS.walletName;
  document.getElementById('cb-addr').textContent=short;
  document.getElementById('cb-net').textContent=netName;
  document.getElementById('cb-bal').textContent=`${balance} ${native}`;
  // Profile tab: pre-fill username if we have it
  if(animate){const inp=document.getElementById('profileUsername');if(inp&&!inp.value)inp.value=Profile.username;}
}

// ── PROFILE MODAL ─────────────────────────────────────────────────────────────
function saveProfile(){
  Profile.username=document.getElementById('profileUsername')?.value||'';
  Profile.email=document.getElementById('profileEmail')?.value||'';
  localStorage.setItem('cf_username',Profile.username);
  localStorage.setItem('cf_email',Profile.email);
  Sounds.ping();
  closeWalletModal();
}
function linkGmail(){
  // Simulate Gmail OAuth — in production, use Google OAuth2 flow
  const email=prompt('Enter your Gmail address to link:');
  if(!email||!email.includes('@'))return;
  Profile.email=email;Profile.gmailLinked=true;
  localStorage.setItem('cf_gmail',email);localStorage.setItem('cf_email',email);
  document.getElementById('profileEmail').value=email;
  document.getElementById('gmailBadge').className='gmail-badge on';
  document.getElementById('gmailBadge').textContent='LINKED';
  Sounds.ping();
}

function openProfileModal(){showWalletTab('profile');openWalletModal();}

// ── DISCONNECT ────────────────────────────────────────────────────────────────
function doDisconnect(){
  disconnectWallet();
  document.getElementById('connectBtn').classList.remove('live');
  document.getElementById('connectLabel').textContent='Connect Wallet';
  document.getElementById('connBar').classList.remove('show');
  Sounds.click();
}
async function doCopyAddr(){
  const addr=WS.evmAddress||WS.solAddress;
  if(addr)await navigator.clipboard.writeText(addr);
}
async function doSwitchNet(){
  const options=Object.values(CHAINS).filter(c=>c.cat==='evm').map(c=>`${c.name} (${c.chainId})`);
  // Simple prompt for now — in production use custom dropdown
  const input=prompt('Switch to chain ID:\n'+options.join('\n'));
  if(!input)return;
  const found=Object.values(CHAINS).find(c=>c.name.toLowerCase().includes(input.toLowerCase())||String(c.chainId)===input);
  if(found&&found.cat==='evm')await switchToChain(found.id);
}

// ── UTIL ──────────────────────────────────────────────────────────────────────
function el(tag,cls){const e=document.createElement(tag);if(cls)e.className=cls;return e;}
