// Start an HTTP server at the public directory first. Node/Playwright and
// Chromium are only needed when regenerating the fallback after stadium edits.
const {chromium}=require('playwright');
const {writeFileSync}=require('node:fs');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.CHROME_PATH||undefined,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try{
    const page=await browser.newPage();
    page.on('console',m=>console.log(m.text()));
    await page.route('**/bake.html',r=>r.fulfill({contentType:'text/html',body:'<canvas id="bake"></canvas>'}));
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:8080')+'/bake.html');
    await page.exposeFunction('saveSky',url=>{
      if(!url.startsWith('data:image/webp;base64,'))throw Error('WebP export unavailable');
      const bytes=Buffer.from(url.split(',')[1],'base64');
      writeFileSync(path.join(__dirname,'../public/horizon.webp'),bytes);console.log(bytes.length,'bytes');
    });
    await page.evaluate(async()=>{
      const T=await import('./three.module.min.js'),{buildArena}=await import('./arena.js');
      const renderer=new T.WebGLRenderer({canvas:document.getElementById('bake'),antialias:true});
      renderer.setSize(2048,640);
      const scene=new T.Scene();
      buildArena(scene,{backdropOnly:true})(0);
      const texture=new T.WebGLCubeRenderTarget(1024,{minFilter:T.LinearFilter,generateMipmaps:false});
      const panorama=new T.CubeCamera(.1,110,texture);
      panorama.position.set(0,2.15,12);panorama.update(renderer,scene);
      const out=new T.Scene();
      const mat=new T.ShaderMaterial({
        uniforms:{photo:{value:texture.texture}},
        vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`
          uniform samplerCube photo;
          varying vec2 vUv;
          void main(){
            float a=(vUv.x-.5)*6.2831853, e=radians(75.*vUv.y-30.);
            gl_FragColor=textureCube(photo,vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e)));
            #include <colorspace_fragment>
          }`
      });
      out.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
      renderer.render(out,new T.OrthographicCamera(-1,1,1,-1,0,1));
      await window.saveSky(renderer.domElement.toDataURL('image/webp',.93));
    });
  }finally{await browser.close()}
})();
