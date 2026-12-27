// Host public/ on localhost:8080, then run node tools/bake.cjs.
// Requires Playwright with Chromium, or set CHROME_PATH to a local binary.
// Optional flags --units / --hero only regenerate the corresponding atlas.
// units.webp: 8×61 tiles of 128px. Walk rows id*3+[idle,left,right],
// columns rotate in 45° steps. Row 57 = ball. Rows 58–60 = portraits.
// hero.webp: 6×18 tiles of 384px. Two blue players per 3-row band,
// three columns per player (135°,180°,225°). Last tile = close-up ball.
const {chromium}=require('playwright');
const {writeFileSync}=require('node:fs');
const {resolve}=require('node:path');
(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.CHROME_PATH||undefined,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try{
    const page=await browser.newPage();
    await page.route('**/units-render.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'}));
    await page.goto('http://127.0.0.1:'+(process.env.PORT||8080)+'/units-render.html');
    for(const file of ['units','hero']){
      if(process.argv.length>2&&!process.argv.includes('--'+file))continue;
      const {uri,quality}=await page.evaluate(async hero=>{
        const T=await import('./three.module.min.js');
        const {makeUnit,makeBall}=await import('./units.js');
        const dim=hero?384:128,rows=hero?18:61,cols=hero?6:8;
        const world=new T.Scene();
        world.add(new T.HemisphereLight(0xffffff,0x97aeff,2));
        const key=new T.DirectionalLight(0xffedd0,2);
        key.position.set(-4,9,4);world.add(key);
        const rim=new T.DirectionalLight(0xb7eaff,1.5);
        rim.position.set(3,4,-5);world.add(rim);
        // Composite strips into a 2D canvas to limit MSAA texture allocation.
        const atlas=document.createElement('canvas');
        atlas.width=dim*cols;atlas.height=dim*rows;
        const ctx=atlas.getContext('2d');
        const strip=hero?3:6;
        const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
        renderer.setSize(cols*dim,strip*dim,false);
        const camera=new T.OrthographicCamera(-.8,.8,.8,-.8,.05,20);
        const tilt=(hero?18:28)*Math.PI/180;
        function look(y,angle=tilt,zoom=1){
          camera.zoom=zoom;
          camera.position.set(0,y+6*Math.sin(angle),6*Math.cos(angle));
          camera.lookAt(0,y,0);camera.updateProjectionMatrix();
        }
        function draw(unit,x,y){
          world.add(unit);
          const u=x*dim,v=(strip-1-y%strip)*dim;
          renderer.setViewport(u,v,dim,dim);
          renderer.setScissor(u,v,dim,dim);
          renderer.render(world,camera);
          world.remove(unit);
        }
        const units=Array.from({length:hero?11:19},(_,i)=>makeUnit(i)),ball=makeBall();
        for(let start=0;start<rows;start+=strip){
          renderer.setScissorTest(false);renderer.clear();
          renderer.setScissorTest(true);
          for(let y=start;y<Math.min(rows,start+strip);y++){
            const k=y%3;
            for(let x=0;x<cols;x++){
              if((hero&&y===17&&x===5)||(!hero&&y===57&&x===0)){
                look(0);draw(ball,x,y);continue;
              }
              if(!hero&&y===57)continue;
              if(!hero&&y>=58){
                const id=(y-58)*8+x,o=units[id];
                if(!o)continue;
                const s=o.children[0].scale.y;
                look(.885*s,.105,2.10/s);o.userData.animate(.05);
                o.rotation.y=id<11?.29:-.29;draw(o,x,y);
                continue;
              }
              const id=hero?Math.floor(y/3)*2+Math.floor(x/3):Math.floor(y/3);
              const o=units[id];
              if(!o)continue;
              look(.55);
              const beat=k===1?1.45:4.59;
              o.userData.animate(k?(beat-id*.67)/12:0,k?1:0);
              o.rotation.y=Math.PI*(hero?3+x%3:x)/4;draw(o,x,y);
            }
          }
          ctx.drawImage(renderer.domElement,0,start*dim);
        }
        renderer.dispose();renderer.forceContextLoss();
        for(const quality of [.88,.85,.82,.79,.76,.72,.68,.63,.58]){
          const uri=atlas.toDataURL('image/webp',quality);
          if(uri.length<1_299_000*4/3||quality===.58)return {uri,quality};
        }
      },file==='hero');
      if(!uri.startsWith('data:image/webp;base64,'))throw Error('No WebP support');
      const path=resolve(__dirname,'../public/'+file+'.webp');
      const bytes=Buffer.from(uri.split(',')[1],'base64');
      writeFileSync(path,bytes);console.log(path,bytes.length,'Q',quality);
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
