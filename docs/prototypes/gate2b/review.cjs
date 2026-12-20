// Build the local review gallery from existing PNGs. No backend or application imports.
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('@playwright/test');
const root = path.resolve(__dirname, '../../../../../EVLiter-QA-Evidence/gate2b-2026-12-16');
const states = require(path.join(root, 'state-manifest.json'));
const qa = require(path.join(root, 'results.json'));
const copy = require(path.join(root, 'copy-by-state.json'));
const save = (file, text) => fs.writeFileSync(path.join(root,file), text+'\n');
if (qa.errors.length || qa.interactions.some(t=>t.result!=='PASS')) throw Error('Resolve capture findings first.');
const modes = {
  before:['Gate 2 · Original', 'Gate 2B · Proposed'],
  paletteA:['A · Green neutrals', 'B · Crisp neutrals'],
  expanded:['Expanded · 216 px', 'Compact · 104 px']
};
const review = ['home','demo','station','route','navigation','start','active','complete','vehicle','activity','auth','signup','vin','manual','review'];
const comparisons=[];
const sizes={desktop:[1536,1024],tablet:[768,1024],mobile:[390,844]};
for (const [id,scene] of Object.entries(states)) {
 for (const [device,view] of Object.entries(scene.views)) {
  for (const mode of Object.keys(modes)) {
   if(!view[mode] || (mode==='before'&&!review.includes(id)))continue;
   comparisons.push({id,device,mode,files:[view[mode],view.after],sheet:'pairs/'+mode+'-'+device+'-'+id+'.png'});
  }
 }
}
const clean = w=>w.replaceAll('|','\\|').replaceAll('\n',' ').replace(/\s+/g,' ').trim();
function inventory(){
 const lines=[
 '# Gate 2B copy inventory','',
 'Each list combines the three rendered viewport sizes for the named scene. It includes labels for assistive technology, closed disclosures, select options, placeholders, example values and embedded map text. Repeated text is listed once per state. See copy-by-state.json in the evidence directory for the exact strings by size. A before entry and an after entry on the same row need not correspond one to one. The three new scene IDs have no previous screen.','',
 '## Editorial decisions','',
 '| Context | Gate 2 treatment | Gate 2B treatment |',
 '|---|---|---|',
 '| Discovery | Introductory heading, instructions, listings and current car | “Where to charge?” and “Charging stations” with count. Vehicle remains one tap away. |',
 '| Search | “Find the right stop” | “Filters”. Unknown connectors disable compatibility. |',
 '| Selection | Generic fixture names and multiple status metrics | Named demo stops. Show rated kW and listed connectors. Combine unknowns on one line and disclose operating status. |',
 '| Navigation | Persistent navigation and instructions about navigation | Show the turn, road, ETA and direct exit. Keep “Demo” visible and require an explicit demo action. |',
 '| Initiation | Create a session record and validation commentary | “Start session”. Check first. “EV-LITE tracks your session. It doesn’t start or stop the charger.” appears once. |',
 '| Session | Record terminology | “End session” and “Session complete”. Retain “App-managed” and measurement status. |',
 '| Activity | Recorded usage and session records | “Charging overview” and “Sessions”. Explain incomplete totals only when relevant or on request. |',
 '| Vehicle | Extensive confirmation and source text | Compact “Type unspecified · Unverified” and “Exact trim unconfirmed”. Keep evidence in a disclosure. |',
 '| Setup | Technical lookup language | “Couldn’t identify vehicle” with retry and manual entry. An unresolved save asks for a status check. |',
 '| Account | Implementation language | Direct sign-in, reset and sign-out actions. Explicit prototype warnings prevent real credential use. |',
 '',
 '## Interaction-only and reviewer text','',
 '“View session” and “View active session” return to the active stop. “Resume demo journey” restores a minimized illustration. Dynamic station names, connector text, power, session minutes, counts, date fragments and sheet expand/collapse labels follow the selected fixture. The single filtered count is “1”. The recovery toast reads “Preview only · no email sent”. Account toasts are in the Account row. Native browser validation messages vary by locale. No real account action runs.','',
 'The review bar uses G2B, Review screen, Palette proposal, Rail proposal, B · Neutral proposal, A · Existing palette, Compact rail, Expanded rail and DESIGN REVIEW · FICTIONAL DATA. Scene titles below populate its selector. Prototype outcomes, fixture controls and the token specimen are reviewer tools. Browser title suffix is EV-LITE Gate 2B.',''
 ];
 for(const [id,{name}] of Object.entries(states)){
  const all=key=>[...new Set(Object.values(copy[id]).flatMap(o=>o[key]||[]).map(clean).filter(Boolean))];
  const before=all('before'),after=all('after');
  const list=xs=>xs.length?xs.map(x=>'“'+x+'”').join(' · '):'—';
  lines.push('## '+name+' ('+id+')','',
   '**Removed or replaced**  '+list(before.filter(x=>!after.includes(x))),'',
   '**Introduced or revised**  '+list(after.filter(x=>!before.includes(x))),'',
   '**Retained**  '+list(after.filter(x=>before.includes(x))),'');
 }
 fs.writeFileSync(path.join(__dirname,'COPY_INVENTORY.md'),lines.join('\n'));
}

async function renderPairs(browser){
 fs.mkdirSync(path.join(root,'pairs'),{recursive:true});
 const page=await browser.newPage({deviceScaleFactor:1});
 await page.goto(pathToFileURL(path.join(__dirname,'index.html')).href);
 await page.setContent(`<!doctype html><meta charset="utf-8"><style>
 @font-face{font-family:Inter;src:url("assets/InterVariable.woff2")}
 body{display:flex;gap:16px;background:#e7eaed;font:16px Inter,Arial;margin:0;color:#101114}
 figure{margin:0}header{box-sizing:border-box;padding:0 18px;height:76px;background:#fff;display:flex;align-items:center;justify-content:space-between}
 small{color:#525961;font-size:13px}b{display:block;font-size:19px;margin-bottom:4px}span{font-size:13px;font-weight:700;color:#006639}img{display:block}
 </style>`+'<figure><header><div><b></b><small></small></div><span></span></header><img></figure>'.repeat(2));
 for(const pair of comparisons){
  const [w,h]=sizes[pair.device];
  await page.setViewportSize({width:w*2+16,height:h+76});
  const src=pair.files.map(f=>'data:image/png;base64,'+fs.readFileSync(path.resolve(root,f)).toString('base64'));
  await page.evaluate(async({w,h,src,label,heading})=>{
   for (const [i,e] of [...document.querySelectorAll('figure')].entries()){
    e.querySelector('b').textContent=label[i];
    e.querySelector('small').textContent=heading;
    e.querySelector('span').textContent=w+' × '+h;
    const img=e.querySelector('img');img.src=src[i];await img.decode();
    if(img.naturalWidth!==w||img.naturalHeight!==h)throw Error('Unexpected input dimensions');
   }
   await document.fonts.ready;
  },{w,h,src,label:modes[pair.mode],heading:states[pair.id].name});
  await page.screenshot({path:path.join(root,pair.sheet)});
 }
 await page.close();
}

async function build(){
 inventory();
 const data=JSON.stringify({states,comparisons,modes,sizes});
 const html=fs.readFileSync(path.join(__dirname,'review.html'),'utf8').replace('/*DATA*/null',()=>data);
 save('index.html',html);
 save('comparisons.json',JSON.stringify(comparisons,null,2));
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  if(!process.argv.includes('--gallery'))await renderPairs(browser);
  const page=await browser.newPage();
  const issues=[];
  page.on('pageerror',e=>issues.push(e.message));
  page.on('requestfailed',()=>issues.push('Failed local request'));
  await page.goto(pathToFileURL(path.join(root,'index.html')).href);
  for(const [device,[width,height]] of Object.entries(sizes)){
    await page.setViewportSize({width,height});
    await page.selectOption('#device',device);
    await page.selectOption('#mode','before');
    await page.selectOption('#state','home');
    await page.locator('figure img').evaluateAll(els=>Promise.all(els.map(img=>img.decode())));
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))issues.push('gallery overflow '+device);
    await page.selectOption('#mode','paletteA');
    if(await page.locator('figure img').count()!==2)issues.push('palette view');
  }
  if(issues.length)throw Error(JSON.stringify(issues));
  console.log('Gallery loaded at three widths. Comparison count',comparisons.length);
 }finally{await browser.close()}
}
build().catch(e=>{console.error(e);process.exitCode=1});

