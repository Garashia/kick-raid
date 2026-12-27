// Optional asset pipeline. Run from the repo root with a local server on :8080.
// Only the low graphics mode needs these pre-rendered frames. Playwright and
// a WebGL-capable Chromium are development tools, not runtime dependencies.
const { chromium }=require('playwright');
const { writeFileSync }=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  await page.route('**/render.html',r=>r.fulfill({contentType:'text/html',body:'<canvas id="world"></canvas><canvas id="overlay"></canvas>'}));
  await page.goto('http://127.0.0.1:8080/render.html');
  await page.exposeFunction('storeFrame',(name,url)=>{
    const file='public/'+name+'.webp';
    if(!url.startsWith('data:image/webp;base64,'))throw Error('WebP export failed');
    const bytes=Buffer.from(url.split(',')[1],'base64');
    writeFileSync(file,bytes);console.log(name,bytes.length);
  });
  await page.evaluate(async()=>{
    const {View}=await import('./view.js');
    const T=await import('./three.module.min.js');
    const {makePlayer,makeBot,makeBall}=await import('./actors.js');
    const world=document.getElementById('world');
    const v=new View(world,document.getElementById('overlay'));
    const {cam,rend,scene}=v;
    rend.setPixelRatio(1);
    function frame(name,w,h,home,px){
      v.w=w;v.h=h;v.t=.38;
      rend.setSize(w,h,false);v.camera(home);
      if(home)v.home();
      else{
        [...v.crew,...v.guards,v.keeper,v.ball].forEach(o=>v.hide(o));
        const proj=cam.projectionMatrix.elements;
        proj[0]=2*px*cam.position.length()/w;proj[5]=2*px*cam.position.length()/h;
        proj[8]=proj[9]=0;
      }
      rend.render(scene,cam);
      return window.storeFrame(name,world.toDataURL('image/webp',home?.9:.87));
    }
    await frame('intro-wide',2160,864,true);
    await frame('intro-tall',940,1540,true);
    await frame('pitch-wide',1824,1140,false,38);
    await frame('pitch-tall',1140,1748,false,38);
    const s=new T.Scene();
    for(const o of scene.children)if(o.isLight)s.add(o.clone());
    const atlas=new T.WebGLRenderer({alpha:true,antialias:true});
    const tile=128;
    atlas.setSize(tile*8,tile*10,false);atlas.setScissorTest(true);
    const camera=new T.OrthographicCamera(-1.8,1.8,1.8,-1.8,.1,40);
    camera.position.set(0,13,8);camera.lookAt(0,1,0);
    function draw(o,x,y){
      s.add(o);atlas.setViewport(x*tile,(9-y)*tile,tile,tile);
      atlas.setScissor(x*tile,(9-y)*tile,tile,tile);
      atlas.render(s,camera);s.remove(o);
    }
    for(let id=0;id<3;id++){
      const o=makePlayer(id);
      for(let k=0;k<3;k++){
        o.userData.animate(((k===1?1.57:4.71)-id*1.88)/10.9,k?1:0,0);
        for(let a=0;a<8;a++){o.rotation.y=a*Math.PI/4;draw(o,a,id*3+k)}
      }
    }
    draw(makeBot(false),0,9);draw(makeBot(true),1,9);
    const ball=makeBall();ball.position.y=1;draw(ball,2,9);
    await window.storeFrame('squad',atlas.domElement.toDataURL('image/webp',.94));
  });
 } finally {await browser.close()}
})()
