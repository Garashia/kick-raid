// Optional touch checks. See the README for browser setup.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const cpu=!process.argv.includes('--webgl');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,
    args:cpu?['--disable-webgl']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
   const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
   const failures=[];
   p.on('pageerror',e=>failures.push(e.message));
   p.on('response',r=>{if(r.status()>=400)failures.push(r.url())});
   const pick=cmd=>p.locator('[data-cmd="'+cmd+'"]').first();
   const tap=async(...cmds)=>{for(const c of cmds)await pick(c).tap()};
   const wait=async cmd=>pick(cmd).waitFor({state:'visible'});
   const text=selector=>p.locator(selector).textContent();
   const snap=async name=>{
     if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+name+'.png'});
   };
   const load=async i=>tap('menu','stages','stage:'+i);
   p.setDefaultTimeout(35000);
   await p.goto(process.env.BASE_URL||'http://127.0.0.1:8080/');
   await wait('pass');
   if((await text('.turn')).includes('07'))await load(0);
   // Paging never selects the player under the finger or moves the camera.
   const visibleXI=()=>p.locator('.players .player').evaluateAll(bs=>bs.map(b=>Number(b.dataset.cmd.split(':')[1])));
   const initialStatus=await text('#charge');
   const team=[];
   for(let i=0;i<4;i++){
     team.push(...await visibleXI());
     await tap('browse:1');
     assert.equal(await text('#charge'),initialStatus);
   }
   assert.deepEqual(team,Array.from({length:11},(_,i)=>i));
   assert.deepEqual(await visibleXI(),[0,1,2]);
   await tap('browse:-1');
   assert.deepEqual(await visibleXI(),[9,10]);
   await tap('unit:10');
   assert.match(await text('#charge'),/#1 マモル/);
   await tap('holder');
   assert.deepEqual(await visibleXI(),[0,1,2]);
   const touch=await p.context().newCDPSession(p);
   const track=await p.locator('.squadWindow').boundingBox();
   for(const [type,u] of [['touchStart',.8],['touchMove',.2],['touchEnd',0]]){
     await touch.send('Input.dispatchTouchEvent',{type,touchPoints:u?[{x:track.x+track.width*u,y:track.y+track.height*.5}]:[]});
   }
   await touch.detach();
   assert.deepEqual(await visibleXI(),[3,4,5]);
   assert.equal(await text('#charge'),initialStatus);
   await tap('browse:-1');
   console.log('All 11 players, wraparound, selection and touch swipe OK');
   // A path through the first defender's arc should show the cost of a
   // successful dodge. Inspecting a defender or cancelling must be free.
   const cell=async(x,z)=>{
     const rect=await p.locator('#mapField').boundingBox();
     await p.touchscreen.tap(rect.x+(x+8.8)*rect.width/17.6,rect.y+(z+1.25)*rect.height/26.5);
   };
   await tap('map');await cell(0,5);
   assert.match(await text('#mapIntel'),/6.*−3.*回避−1.*→ 2.*迎撃可/s);
   assert.equal(await p.locator('#mapIntel .apBars .out').count(),4);
   await tap('mapLayer:plans');await cell(0,4);
   assert.match(await text('#mapIntel'),/プレス/);
   await tap('mapFocus','mapLayer:watch','mapZoom','mapZoom');
   await cell(-2,6);await tap('mapPass');
   assert.match(await text('#charge'),/ロブ.*6.*−2.*→ 4/);
   // Inspect all segments on the same animation frame, independently of FPS.
   const checkSpend=async(cost,reduced=false)=>{
     const result=await p.locator('#charge').evaluate(async root=>{
       const bars=[...root.querySelectorAll('.apBars i')];
       const animations=root.getAnimations({subtree:true});
       await Promise.all(animations.map(a=>a.ready));
       return {
         cells:bars.map(b=>b.className),
         animated:animations.map(a=>bars.indexOf(a.effect.target)),
         phases:new Set(animations.map(a=>a.effect.getComputedTiming().progress)).size
       };
     });
     const cells=Array(6).fill('on').fill('out',6-cost);
     assert.deepEqual(result.cells,cells);
     assert.deepEqual(result.animated,reduced?[]:cells.flatMap((v,i)=>v==='out'?[i]:[]));
     assert.equal(result.phases,reduced?0:1);
   };
   await checkSpend(2);
   await p.emulateMedia({reducedMotion:'reduce'});await checkSpend(2,true);
   await p.emulateMedia({reducedMotion:'no-preference'});
   await tap('back','move');await checkSpend(1);await tap('back');
   await p.keyboard.press('m');await wait('mapClose');
   await p.keyboard.press('m');await p.locator('#board').waitFor({state:'hidden'});
   assert.match(await text('#charge'),/AP 6 \/ 6/);
   await tap('map');await cell(0,7);await tap('mapMove');await wait('undo');
   await tap('undo','back');
   console.log('Board, threat preview, AP, lob selection and move OK');
   await tap('team');
   assert.equal(await p.locator('#panel .list button').count(),11);
   await tap('unit:10');await snap('keeper');
   await tap('team','unit:2','auto','reserve','holder');
   assert.match(await text('#assist'),/#4/);
   await tap('pass');
   assert.equal(await pick('kick').isEnabled(),false);
   await tap('kind:lob');await p.waitForTimeout(400);await snap('lobrun');
   await tap('kick');await wait('shot');
   assert.match(await text('.pick.player'),/7/);
   await tap('shot','left','kick');await wait('stage:1');
   assert.equal(await text('.stars'),'★★★');await snap('runwin');
   console.log('XI, off-ball run, lob and volley OK');
   await tap('stage:1','skills','card:2');await wait('turn');
   await tap('turn','end');await wait('skip');await tap('skip');await wait('turn');
   assert.match(await text('.turn'),/02/);
   await tap('menu','config','gear:0','order:3','close','menu','slow','close');
   await load(0);
   await tap('move','step');await wait('undo');
   assert.ok(await pick('undo').isEnabled());
   await tap('undo','step');await wait('step');await tap('step');
   await p.getByText('赤い的をタップしてかわす！',{exact:false}).first().waitFor();
   await p.waitForTimeout(380);await snap('duel');
   await p.touchscreen.tap(195,365);
   await p.waitForTimeout(350);await snap('evade');
   await wait('back');await tap('back');await wait('shot');
   console.log('Enemy phase, card, gear, undo and tap interrupt OK');
   await load(3);await wait('steal');await tap('turn','end');await wait('pass');await snap('recapture');
   console.log('Counterpress possession OK');
   await load(5);
   await tap('pass','targets','passTo:6','kick');await wait('pass');
   await tap('pass','targets','passTo:0','kind:lob','kick');await wait('pass');
   await tap('pass','targets','passTo:1','kick');await wait('pass');await snap('relay');
   console.log('Final match relay OK');
   await load(0);
   for(const [width,height] of [[320,568],[375,812],[667,375],[844,390],[1024,768],[1440,900]]){
     await p.setViewportSize({width,height});
     await p.waitForTimeout(170);
     const overflow=await p.evaluate(()=>[...document.querySelectorAll('#deck button,#header button')].filter(b=>{
       const r=b.getBoundingClientRect();
       return r.left<0||r.right>innerWidth+.1||r.bottom>innerHeight+.1||b.scrollWidth>b.clientWidth+4;
     }).map(b=>b.dataset.cmd));
     if(overflow.length)failures.push([width,...overflow]);
     assert.ok(await p.evaluate(()=>{
       const r=document.querySelector('#radar');
       return r.children[0].clientWidth<=r.clientWidth+1&&r.children[0].clientHeight<=r.clientHeight+1;
     }),'The radar must fit after rotation');
   }
   assert.deepEqual(failures,[]);
   console.log('No browser or layout errors');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
