'use strict';
// Focused deterministic fixtures; the full-deck normal-play tests are separate.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const [w,h] of [[360,740],[390,844],[1363,936]]){
   const p=await b.newPage({viewport:{width:w,height:h}});await p.goto(process.env.TEST_PAGE_URL||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href);
   await p.evaluate(()=>localStorage.setItem('seikyoku.sound','off'));await p.locator('#pick-R').click();
   const [reshuffle,scandal]=await p.evaluate(()=>{
    const R=game.playerById('R');game.state.turn=6;game.setResource(R,'energy',10);game.setResource(R,'shaken',4);game.setResource(R,'stability',1);
    const a=game.giveCard('R','reshuffle'),b=game.giveCard('R','scandal');render();return [a.uid,b.uid];
   });
   const card=uid=>p.locator('#my-hand [data-uid="'+uid+'"]');
   assert.match(await p.locator('#shared').innerText(),/次|下がると即クーデター/);
   await card(reshuffle).click();assert.equal(await p.evaluate(()=>game.state.shared.resources.shaken),4);
   assert.match(await p.locator('#card-readout').innerText(),/4 → 2/);
   await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>game.state.shared.resources.shaken),4);
   await card(reshuffle).click();await p.locator('#card-commit').click();
   await p.locator('#log-btn').click();assert.match(await p.locator('#log').innerText(),/R6 与党《内閣改造》[^\n]*動揺 4 → 2/);await p.keyboard.press('Escape');
   await card(scandal).click();assert.match(await p.locator('#card-readout').innerText(),/選挙・不信任・支持率による決着より先/);assert.match(await p.locator('#card-commit').innerText(),/両者敗北/);
   await p.locator('#card-cancel').click();assert.equal(await p.evaluate(()=>game.state.over),false);
   await card(scandal).click();await p.locator('#card-commit').click();assert.match(await p.locator('#result-title').innerText(),/両者敗北/);
   console.log('R6 動揺4→2理由・取消・両者敗北予告を検証',w,h); await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
