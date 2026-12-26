'use strict';
// Browser integration: run with Playwright available; optional CHROMIUM_EXECUTABLE.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});const url=process.env.TEST_PAGE_URL||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href;const cases=[['R',360,740,13],['O',390,844,82],['O',1363,936,1001],['R',390,844,14]];
try {for(const [side,w,h,seed] of cases){
 const p=await b.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'}),errors=[],casesSeen=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',x=>errors.push(x.url()+':'+x.failure()?.errorText));await p.addInitScript((seed)=>{
   const old=Math.random;let i=0;Math.random=()=> i++===0?(seed-1)/1e9:old(); // natural generated deck, deterministic opening seed
   const orig=window.setTimeout;window.setTimeout=(f,ms,...a)=>orig(f,ms===500||ms===650?10:ms,...a);
   localStorage.setItem('seikyoku.sound','off');
 },seed);
 await p.goto(url);await p.locator('#intro-help').click();assert(await p.locator('#help-modal').isVisible());await p.keyboard.press('Escape');assert(await p.locator('#overlay').isVisible());await p.locator('#pick-'+side).click();await p.waitForTimeout(80);
 await p.evaluate(()=>{window.notices=[];const l=document.querySelector('.cb-feedback-live');new MutationObserver(()=>{if(l.textContent)notices.push(l.textContent)}).observe(l,{childList:true,characterData:true,subtree:true})});
 await p.locator('#help-btn').focus();await p.keyboard.press('Enter');assert(await p.locator('#help-modal').isVisible());await p.keyboard.press('Escape');assert(!(await p.locator('#help-modal').isVisible()));
 for(let step=0;step<32&&!(await p.locator('#result-modal').isVisible());step++){
  const geometry=await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]);assert(geometry[0]<=w&&geometry[1]<=h+1,JSON.stringify({geometry,w,h})); 
  if(await p.locator('#final-choice').isVisible()){await p.locator('#fc-dissolve').click();break;}
  if(await p.locator('#end-turn').isDisabled()){await p.waitForTimeout(30);continue}
  for(let n=0;n<8;n++){
   if(await p.locator('#result-modal').isVisible())break;
   const all=p.locator('#my-hand .card:not(.unplayable)');if(!(await all.count()))break;
   const special=all.filter({hasText:side==='R'?'解散総選挙':'不信任案'});await (await special.count()?special.first():all.first()).click();
   assert(await p.locator('#card-modal').isVisible());assert(await p.locator('#card-commit').isEnabled());await p.locator('#card-commit').click();
   const v=await p.evaluate(()=>({shown:!document.querySelector('.cb-feedback').hidden,motion:document.querySelector('.cb-feedback').dataset.motion,pe:getComputedStyle(document.querySelector('.cb-feedback')).pointerEvents,n:document.querySelector('#deadline')?.textContent}));if(v.shown){const place=await p.evaluate(()=>{const f=document.querySelector('.cb-feedback').getBoundingClientRect(),s=document.querySelector('#shared').getBoundingClientRect(),o=document.querySelector('#panel-opp').getBoundingClientRect(),h=document.querySelector('#my-hand').getBoundingClientRect();return f.top>=s.bottom&&f.top>=o.bottom&&f.bottom<=h.top});assert(place,'cue overlaps status/hand');assert.equal(v.motion,'false');assert.equal(v.pe,'none');}if(v.n)casesSeen.push(v.n);
  }
  if(!(await p.locator('#result-modal').isVisible())&&!(await p.locator('#end-turn').isDisabled())){await p.locator('#end-turn').click();await p.waitForTimeout(50);}
 }
 assert(await p.locator('#result-modal').isVisible(),'no result');const title=await p.locator('#result-title').innerText(),msg=await p.locator('#result-body').innerText(),notices=await p.evaluate(()=>notices);assert(msg.includes('決着。'));assert(await p.locator('.cb-feedback').isHidden());await p.locator('#result-close').click();await p.locator('#log-btn').click();const log=await p.locator('#log').innerText();assert(log.includes('=== 終局 ==='));await p.keyboard.press('Escape');await p.locator('#restart').click();assert(await p.locator('#pick-O').isVisible());assert(await p.locator('.cb-feedback').isHidden());assert.deepEqual(errors,[]);console.log(JSON.stringify({side,w,h,seed,title,msg,n: notices.length,major:notices.filter(n=>/可決|予告|過半数|危機/.test(n)).slice(-4),deadlines:[...new Set(casesSeen)].slice(-2)}));await p.close();
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
