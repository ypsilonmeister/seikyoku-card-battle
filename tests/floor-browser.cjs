'use strict';
// A staged fixture tests the UI branch; moments-browser.cjs covers natural deals.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try {for(const [w,h] of [[360,740],[390,844],[1363,936]]){
 const p=await browser.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.TEST_PAGE_URL||require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 await p.evaluate(()=>localStorage.setItem('seikyoku.sound','off'));await p.locator('#pick-R').click();
 const ids=await p.evaluate(()=>{
  const r=game.playerById('R');game.state.turn=6;Object.assign(r.resources,{energy:10,support:12});game.setResource(r,'stability',6);
  const ids=['pledge','schedule','roundtable'].map(x=>game.giveCard('R',x).uid);render();return ids;});
 const card=id=>p.locator('#my-hand [data-uid="'+id+'"]');await card(ids[0]).click();await p.locator('#card-commit').click();
 await card(ids[1]).click();assert.match(await p.locator('#card-readout').innerText(),/成立する連携/);await p.locator('#card-cancel').click();
 assert(await p.locator('.cb-moment').isHidden());await card(ids[1]).click();await p.locator('#card-commit').click();
 assert.match(await p.locator('.cb-moment').innerText(),/コンボ成立[\s\S]*公約の工程表/);assert.equal(await p.locator('.cb-moment').getAttribute('data-motion'),'false');
 const rect=await p.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();return {cue:r('.cb-moment').toJSON(),board:r('#shared').toJSON(),hand:r('#my-hand').toJSON(),button:r('#end-turn').toJSON(),scroll:document.documentElement.scrollWidth,fy:document.querySelector('.cb-feedback').hidden,focused:document.activeElement?.id};});
 if(process.env.SHOT_DIR)await p.screenshot({path:path.join(process.env.SHOT_DIR,'politics-combo-'+w+'.png')});
 assert(rect.fy);assert(rect.cue.top>=rect.board.bottom && rect.cue.bottom<=rect.hand.top);assert(rect.scroll<=w);assert(rect.button.right<=w&&rect.button.bottom<=h);assert(rect.hand.bottom<=h);
 await p.locator('#log-btn').click();const log=await p.locator('#log').innerText();assert.match(log,/【連携】公約の工程表/);assert(!log.includes('手番開始：《公約発表》の反動'));await p.locator('#log-close').click();
 await card(ids[2]).click();await p.locator('#card-commit').click();assert(await p.locator('.cb-moment').isHidden(),'old combo should clear on next action');
 assert.equal(await p.evaluate(async()=>{const names=Object.values(Cards.buildCards()).filter(c=>c.art);await Promise.all(names.map(c=>{const img=new Image();img.src=c.art;return img.decode()}));return names.length}),6);
 assert.deepEqual(errors,[]);console.log('実連携・予測取消・次の手・SVG6枚',w,h);
 await p.close();
 }} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
