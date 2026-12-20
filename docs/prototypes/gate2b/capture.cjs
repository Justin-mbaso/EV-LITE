// Offline review only. Writes to the external evidence directory.
const {chromium}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../../../../../EVLiter-QA-Evidence/gate2b-2026-12-16');
const old=path.join(root,'../gate2-2026-12-16');
const url=(p='.')=>pathToFileURL(path.resolve(__dirname,p,'index.html')).href;
const sizes={desktop:[1536,1024],tablet:[768,1024],mobile:[390,844]};
const samples=['home','demo','station','route','navigation','start','active','complete','vehicle','activity','auth','vin','review'];
const quick=process.argv.includes('--preview');
const qa={errors:[],states:{},interactions:[],contrast:[],outputs:[]},words={};
const save=(name,obj)=>fs.writeFileSync(path.join(root,name),JSON.stringify(obj,null,2)+'\n');
const assert=(value,msg)=>{if(!value) throw new Error(msg)};
async function render(page){
 await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))});
}
function copy(){
 const nodes=[...document.querySelectorAll('#app *')].filter(el=>el.getClientRects().length||el.closest('details,select'));
 return [...new Set(nodes.flatMap(el=>[...[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()),el.placeholder,el.getAttribute('aria-label'),el.getAttribute('data-toast'),el.getAttribute('alt'),el.tagName==='INPUT'&&el.type!=='password'&&el.getAttribute('value')]).filter(Boolean))];
}
function geometry(){
 const issues=[];
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const box=e=>e.getBoundingClientRect();
 if(document.documentElement.scrollWidth>innerWidth)issues.push('page overflow');
 for (const e of document.querySelectorAll('main, .panel-content, .session-main, .vehicle-hero, .summary, .field, .auth-form, .station-row,.searchbar,.navigation,.steps,.history-row,.destinations,.review-bar')){
  if(visible(e)&&e.scrollWidth>e.clientWidth+1)issues.push('overflow '+e.className);
 }
 for(const e of document.querySelectorAll('.map-tools button,.map-attribution,.drive-actions button,.map-pin,.searchbar button')){
  if(!visible(e))continue;
  const r=box(e),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  if(e.classList.contains('map-attribution')){
   for (const pin of document.querySelectorAll('.map-pin')) {
    const b=box(pin);
    if(visible(pin)&&r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top)issues.push('attribution intersects pin');
   }
  }
  if(!e.contains(hit))issues.push('covered '+e.className+' '+(e.getAttribute('aria-label')||''));
 }
 for (const e of document.querySelectorAll('#app button,summary,select,.brand[href]'))if(visible(e)&&(box(e).width<43.99||box(e).height<43.99))issues.push('target '+e.className+' '+e.textContent.slice(0,30));
 if(![...document.fonts].some(f=>f.family==='Inter'&&f.status==='loaded')||!document.fonts.check('700 18px Inter'))issues.push('Inter missing');
 if([...document.images].some(i=>!i.naturalWidth))issues.push('image error');
 return {issues,scrollHeight:document.documentElement.scrollHeight,sheetOverflow:document.querySelector('.panel-content')?.scrollHeight-document.querySelector('.panel-content')?.clientHeight||0};
}
async function run(){
 fs.mkdirSync(root,{recursive:true});
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  qa.browser=browser.version();
  const page=await browser.newPage({reducedMotion:'reduce'});page.setDefaultTimeout(6000);page.setDefaultNavigationTimeout(45000);
  page.on('pageerror',e=>qa.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')qa.errors.push(m.text())});
  page.on('requestfailed',r=>qa.errors.push(r.failure().errorText));
  await page.route(/^https?:/,r=>{qa.errors.push('External request');return r.abort()});
  await page.goto(url());
  const scenes=await page.locator('#scene option').evaluateAll(opts=>Object.fromEntries(opts.map(o=>[o.value,o.textContent])));
  const choose=s=>page.selectOption('#scene',s);
  for(const [device,[width,height]] of Object.entries(sizes)){
   await page.setViewportSize({width,height});
   const capture=async (id,prefix=device)=>{
    await render(page);
    const file=prefix+'-'+id+'.png',report=await page.evaluate(geometry);
    if(report.issues.length)qa.errors.push({file,issues:report.issues});
    await page.screenshot({path:path.join(root,file)});
    qa.outputs.push({file,width,height,...report});
    return file;
   };
   if(!quick){
    await page.goto(url('../gate2'));
    for(const id of await page.locator('#scene option').evaluateAll(o=>o.map(x=>x.value))){
     await choose(id);words[id]??={};words[id][device]={before:await page.evaluate(copy)};
    }
   }
   await page.goto(url()+'#home');
   await page.selectOption('#palette','b');if(device==='desktop')await page.selectOption('#rail','compact');
   for(const [id,name] of Object.entries(scenes)){
    if(quick&&![...samples,'home-expanded','search','arrival','activity-active','manual'].includes(id))continue;
    await choose(id);
    qa.states[id]??={name,link:'#'+id,views:{}};
    const views=qa.states[id].views[device]={};
    views.after=await capture(id);
    if(!quick&&qa.outputs.at(-1).scrollHeight>height){
     views.fullPage='full-'+views.after;
     // Anchor fixed mobile chrome to the end of the long capture only.
     await page.screenshot({path:path.join(root,views.fullPage),fullPage:true,
       style:'.shell{position:relative}.mobile-nav{position:absolute}'});
    }
    if(fs.existsSync(path.join(old,views.after)))views.before='../gate2-2026-12-16/'+views.after;
    words[id]??={};words[id][device]??={};words[id][device].after=await page.evaluate(copy);
    if(!quick&&samples.includes(id)){
     await page.selectOption('#palette','a');views.paletteA=await capture(id,device+'-A');
     await page.selectOption('#palette','b');
     if(device==='desktop'&&['home','vehicle','activity'].includes(id)){
      await page.selectOption('#rail','expanded');views.expanded=await capture(id,'desktop-expanded');await page.selectOption('#rail','compact');
     }
    }
   }
   console.log(device,qa.outputs.length,'captures',qa.errors.length,'issues',JSON.stringify(qa.errors.slice(-2)));
   if(!quick)await interactions(page,device,choose);
  }
  if(!quick){save('state-manifest.json',qa.states);save('copy-by-state.json',words)}
  save(quick?'preview.json':'results.json',qa);
  console.log(JSON.stringify(qa.errors.slice(0,10)),qa.interactions.filter(i=>i.error));
  if(qa.errors.length||qa.interactions.some(i=>i.error))process.exitCode=1;
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

async function interactions(page,device,choose){
 const click=sel=>page.locator(sel).first().click({timeout:2600});
 const go=target=>click('[data-go="'+target+'"]:visible');
 const check=async(name,fn)=>{
  const test={device,name};
  try{await fn();test.result='PASS'}catch(e){test.result='FAIL';test.error=e.message.slice(0,300)}
  qa.interactions.push(test);
 };
 const at=async id=>assert(await page.inputValue('#scene')===id,'Expected '+id);
 const has=async s=>assert((await page.innerText('main')).includes(s),'Missing '+s);
 const count=async(sel,n)=>assert(await page.locator(sel).count()===n,sel+' expected '+n);
 await check('Navigation, sign out and mandatory setup gate',async()=>{
  await choose('home');await count('.nav-item:visible',3);await count('.brand[href][aria-label]',1);
  await go('vehicle');await go('activity');await go('home');await go('account');await go('auth');
  await click('[data-auth] button');await at('profile-check');await go('lookup-failed');await count('[data-go=home],a[href="#home"]',0);
  await go('profile-check');await go('vin');await count('.nav-item,[data-go=home]',0);await go('manual');for(const [i,value] of ['Tesla','Model 3','2023'].entries())await page.locator('[data-identify] input').nth(i).fill(value);await click('[data-identify] button');await at('review');
  assert(await page.isDisabled('[data-save]'),'confirmation missing');await page.check('#confirmed');await click('[data-save]');await at('home');
  await choose('review');assert(await page.isDisabled('[data-save]'),'stale confirmation');
 });
 await check('VIN review, profile found, unresolved save and retry',async()=>{
  await choose('vin');await page.fill('[data-identify] input','AAAAAAAAAAAAAAAAA');await click('[data-identify] button');await at('review');await count('#confirmed:not(:checked)',1);
  await choose('save-uncertain');await count('[data-save]',0);await go('profile-check');await go('home');await at('home');
 });
 await check('Search, CCS filtering and map/list count',async()=>{
  await choose('home');await page.fill('[data-search] input','Central Quarter');await page.press('[data-search] input','Enter');await at('search');
  await page.selectOption('#connector','CCS');await click('[data-filter] [type=submit]');await at('home');
  await count('.station-row',1);await count('.map-pin:visible',1);await go('search');await click('[data-clear]');await count('.station-row',3);await count('.map-pin:visible',3);
 });
 await check('Selection integrity, demo restriction and blocked start',async()=>{
  await choose('home');await click('.map-pin.p2');await has('Market Square');await has('22');await count('.map-pin.selected.p2',1);
  assert(await page.getByRole('button',{name:'Live directions unavailable'}).isDisabled(),'Live directions enabled');
  await go('checking');await count('main button:disabled',1);await count('[data-session]',0);await go('blocked');await count('[data-session]',0);
  await go('checking');await go('start');await has('Market Square');await count('select[name=connector] option',1);
 });
 await check('Demo journey, focus mode, minimize, resume, arrival',async()=>{
  await choose('station');await go('route');await go('demo-navigation');await count('.nav-item',0);await has('Demo');
  await go('navigation-minimized');await click('.resume-strip');await count('.mobile-nav',0);await go('arrival');await has('Central charging hub');
  await go('checking');await go('start');await has('Central charging hub');await has('2023 Tesla Model 3');
 });
 await check('Range, zero, connector, active return, end, history',async()=>{
  await choose('start');await page.selectOption('[name=connector]','Type 2');
  for(const v of ['', '-1','101','0']){
   await page.fill('input[type=number]',v);await click('form[data-session] .button');await at(v==='0'?'active':'start')
  }
  await has('Type 2');await count('.map-art',0);await count('.session-values .fact',2);await has('Unavailable');
  await go('home');await click('.resume-strip');await at('active');await go('activity');await at('activity-active');await click('.active-summary');await go('complete');await has('Session complete');await go('activity');await at('activity');await click('[data-history="1"]');await has('Market Square');await has('38 min');
 });
 await check('Empty, unknown, partial and zero stay distinct',async()=>{
  await choose('activity-empty');await count('.history-row',0);await has('No sessions');
  await choose('activity-mixed');await has('Totals unavailable');await choose('activity-zero');await has('₦0');await has('0 kWh');
  await choose('activity');await has('Unavailable');await choose('activity-error');await count('[role=alert]',1);
 });
 await check('Station list fallback, missing location and zero matches',async()=>{
  await choose('unavailable');await count('.station-row',3);await count('.map-pin',0);await choose('location');await count('.user-dot',0);
  await choose('empty');await count('.map-pin,.station-row',0);await go('home');await count('.map-pin:visible',3);
 });
 await check('Keyboard focus, disclosure, Escape and motion',async()=>{
  await choose('vehicle');await page.focus('.details summary');await page.keyboard.press('Enter');await count('details[open]',1);
  await choose('search');await page.keyboard.press('Escape');await at('home');await page.focus('#scene');await page.keyboard.press('Tab');
  assert(await page.evaluate(()=>document.activeElement.matches(':focus-visible')&&getComputedStyle(document.activeElement).outlineWidth==='3px'),'focus ring');
  await choose('loading');assert(await page.locator('.spinner').evaluate(el=>getComputedStyle(el).animationName==='none'),'motion');
 });
 await check('Active station survives another selection and history',async()=>{
  await choose('home');await click('.station-row[data-station="2"]');await go('checking');await go('start');await page.fill('input[type=number]','42');await click('form[data-session] .button');await go('home');await click('.station-row[data-station="1"]');await go('active');await has('Market Square');await has('Type 2');await go('activity');await click('[data-history="2"]');await has('Riverside');await go('activity');await click('.active-summary');await has('Market Square');await go('complete');await go('activity');assert((await page.locator('.history-row').first().innerText()).includes('Market Square'),'Completion lost station');
 });
 await check('Map controls and unknown capacity',async()=>{
  await choose('home');if(device!=='mobile'){await click('[data-zoom]');await count('.map-art.zoomed',1);await count('[aria-label="Zoom out"]',1)}await click('[data-recenter]');await count('.map-art.zoomed',0);await count('[aria-label="Zoom in"]',1);await go('vehicle');await has('Type unspecified');await has('Unverified');
 });
 await check('End navigation and status recovery',async()=>{
  await choose('navigation');await go('station');await at('station');
  await choose('create-failed');await count('[data-session]',0);await choose('end-failed');await count('[data-go=complete]',0);
  await choose('gps-lost');await has('Guidance paused');await count('.trace,.user-dot',0);await go('route-loading');await go('route-failed');await go('route');await at('route');await choose('resume');await go('route-loading');await go('route');await count('.trace',1);
 });
 await check('Edits require reconfirmation and session ambiguity prevents a fresh submission',async()=>{
  await choose('review');await page.check('#confirmed');await page.selectOption('.form-area select',{index:1});
  assert(await page.isDisabled('[data-save]'),'Confirmation survived configuration change');
  await choose('create-failed');await go('demo');await count('[data-go=checking]',0);await go('active');await has('Parkside');
  await choose('end-failed');await go('home');await click('.resume-strip');await at('active');
 });
 await check('Named station and demo journey context survive arrival',async()=>{
  await choose('home');await click('.station-row[data-station="3"]');await go('demo-navigation');await go('arrival');await has('Riverside');
  await go('checking');await go('start');await has('Riverside');await count('[name=connector] option',1);
 });
 if(device==='mobile')await check('Sheet tap, arrow keys, drag, click suppression and recenter',async()=>{
  await choose('home');const h=page.locator('[data-sheet]');await h.focus();await page.keyboard.press('ArrowDown');await count('.sheet-collapsed',1);
  await page.keyboard.press('Enter');await count('.sheet-partial',1);
  const b=await h.boundingBox();await page.mouse.move(190,b.y+20);await page.mouse.down();await page.mouse.move(190,b.y-85,{steps:4});await page.mouse.up();
  await count('.sheet-full',1);await render(page);await click('[data-recenter]');await h.press('End');await count('.sheet-collapsed',1);
 });
 for(const palette of ['a','b']){
  await page.selectOption('#palette',palette);
  const ratios=await page.evaluate(()=>{
   const token=name=>name[0]==='#'?name:getComputedStyle(document.documentElement).getPropertyValue('--'+name).trim();
   const light=name=>token(name).slice(1).replace(/^(.)(.)(.)$/,'$1$1$2$2$3$3').match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,b,i)=>a+b*[.2126,.7152,.0722][i],0);
   return [['ink','surface'],['action','surface'],['muted','surface'],['muted','canvas'],['green','mint'],['green','canvas'],['blue','surface'],['amber','sand'],['error','error-bg'],['#d6dadd','night'],['#91efb9','night'],['edge','surface',3]].map(([fg,bg,min=4.5])=>{const a=light(fg),b=light(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);return{fg,bg,min,ratio:+ratio.toFixed(2),pass:ratio>=min}})
  });
  if(device==='desktop')qa.contrast.push({palette,ratios});if(ratios.some(x=>!x.pass))qa.errors.push({palette,contrast:ratios.filter(x=>!x.pass)});
 }
}

