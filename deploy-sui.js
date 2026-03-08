// deploy-sui.js — Export Move package (honest: Move needs CLI to compile)
async function generateSUI(params){
  const{name,symbol,supply,decimals,description,activeFeats}=params;
  const keepCap=activeFeats.has('treasury'),addFreeze=activeFeats.has('freeze'),addIcon=activeFeats.has('icon');
  const iconUrl=addIcon?(document.getElementById('fi-mv-icon')?.value||''):'';
  const mod=symbol.toLowerCase().replace(/[^a-z0-9_]/g,'_');
  const supRaw=BigInt(supply)*BigInt(10**parseInt(decimals));
  const SYM=symbol.toUpperCase();

  const toml=`[package]\nname="${mod}"\nversion="1.0.0"\nedition="2024.beta"\n\n[dependencies]\nSui={git="https://github.com/MystenLabs/sui.git",subdir="crates/sui-framework/packages/sui-framework",rev="framework/mainnet"}\n\n[addresses]\n${mod}="0x0"\n`;

  const move=`module ${mod}::${mod} {
  use std::option;
  use sui::coin::{Self,Coin,TreasuryCap${addFreeze?',DenyCap':''}};
  use sui::transfer;
  use sui::tx_context::{Self,TxContext};
  use sui::url::{Self,Url};

  public struct ${SYM} has drop {}

  fun init(witness:${SYM},ctx:&mut TxContext){
    let(treasury${addFreeze?',deny_cap':''},metadata)=coin::create_regulated_currency(
      witness,${decimals},b"${SYM}",b"${name}",b"${description||name}",
      ${iconUrl?`option::some(url::new_unsafe_from_bytes(b"${iconUrl}"))`:'option::none<Url>()'},
      ${addFreeze},ctx);
    transfer::public_freeze_object(metadata);
    ${keepCap
      ?`transfer::public_transfer(treasury,tx_context::sender(ctx));${addFreeze?`\n    transfer::public_transfer(deny_cap,tx_context::sender(ctx));`:''}`
      :`let coins=coin::mint(&mut treasury,${supRaw.toString()},ctx);\n    transfer::public_transfer(coins,tx_context::sender(ctx));\n    coin::treasury_into_supply(treasury);${addFreeze?`\n    transfer::public_transfer(deny_cap,tx_context::sender(ctx));`:''}`}
  }
${keepCap?`
  public fun mint(cap:&mut TreasuryCap<${SYM}>,amount:u64,recipient:address,ctx:&mut TxContext){
    coin::mint_and_transfer(cap,amount,recipient,ctx)}
  public fun burn(cap:&mut TreasuryCap<${SYM}>,coin:Coin<${SYM}>){coin::burn(cap,coin);}`:''}}`;

  const sh=`#!/bin/bash\n# Deploy ${name} on SUI Mainnet\n# Requirements: sui CLI >= 1.15, funded wallet\nset -e\necho "Building..."\nsui move build --lint\necho "Deploying..."\nsui client publish --gas-budget 200000000\necho "Done!"`;

  const md=`# ${name} (${SYM})\n\n- Symbol: ${SYM}\n- Decimals: ${decimals}\n- Supply: ${Number(supply).toLocaleString()}\n- Fixed supply: ${!keepCap}\n\n## Deploy\n\`\`\`bash\nsui move build && sui client publish --gas-budget 200000000\n\`\`\``;

  if(typeof JSZip!=='undefined'){
    const z=new JSZip(),f=z.folder(mod);
    f.file('Move.toml',toml);f.file('deploy.sh',sh);f.file('README.md',md);
    f.folder('sources').file(mod+'.move',move);
    const blob=await z.generateAsync({type:'blob'});
    dl(blob,mod+'_move.zip');
    return{exported:true,mod,format:'zip'};
  }
  dl(new Blob([[`=== Move.toml ===\n`,toml,`\n\n=== sources/${mod}.move ===\n`,move,`\n\n=== deploy.sh ===\n`,sh].join('')],{type:'text/plain'}),mod+'_move.txt');
  return{exported:true,mod,format:'txt'};
}
function dl(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();URL.revokeObjectURL(u);}
