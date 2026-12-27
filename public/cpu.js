// Software renderer. Shares the Three.js camera, pitch texture and wall artwork.
// The expensive skyline, turf and solid depth buffer are reused between moves.
import * as T from './three.module.min.js';
import {turf} from './arena.js';
import {panel,marking} from './panels.js';

const tau=Math.PI*2,rad=Math.PI/180,near=.07;
const surface=(w,h)=>{
  const a=document.createElement('canvas');
  a.width=w;a.height=h;
  return a.getContext('2d',{willReadFrequently:true});
};
function pixels(c){
  const {width:w,height:h}=c.canvas;
  return {w,h,p:new Uint32Array(c.getImageData(0,0,w,h).data.buffer)};
}
async function load(file,done){
  const url=new URL(file,import.meta.url);
  if(typeof createImageBitmap==='function'){
    try{
      const blob=await (await fetch(url)).blob();
      const data=await createImageBitmap(blob);
      done(data);
      return;
    }catch{/* Older browsers may still decode WebP through an image element. */}
  }
  const img=new Image();
  img.decoding='async';
  img.onload=()=>done(img);
  img.src=url;
}
// Read only visible frames, especially from the close-up character sheet.
function tiles(img,columns,budget){
  const dim=img.width/columns,c=surface(dim,dim),cache=new Map();
  return (col,row)=>{
    const key=row*columns+col;
    if(!cache.has(key)){
      if(cache.size>=budget)cache.delete(cache.keys().next().value);
      c.clearRect(0,0,dim,dim);
      c.drawImage(img,col*dim,row*dim,dim,dim,0,0,dim,dim);
      cache.set(key,pixels(c));
    }
    return cache.get(key);
  };
}
function pyramid(base){
  const levels=[pixels(base.getContext('2d'))];
  for(const factor of [2,4,8]){
    const c=surface(Math.round(base.width/factor),Math.round(base.height/factor));
    c.imageSmoothingQuality='high';c.drawImage(base,0,0,c.canvas.width,c.canvas.height);
    levels.push(pixels(c));
  }
  return levels;
}
function decal(battery){
  const c=surface(128,128);
  c.translate(64,64);
  const shade=c.createRadialGradient(0,0,1,0,0,64);
  shade.addColorStop(0,battery?'#42ff94ee':'#00102da0');
  shade.addColorStop(.61,battery?'#1cff9977':'#00133758');
  shade.addColorStop(1,battery?'#53ffe500':'#00163600');
  c.fillStyle=shade;c.fillRect(-64,-64,128,128);
  if(battery){
    c.beginPath();c.roundRect(-47,-47,94,94,13);
    c.fillStyle='#113f4f';c.fill();
    c.strokeStyle='#6dffb2';c.lineWidth=6;c.stroke();
    c.beginPath();
    for(const [u,v] of [[4,-31],[-21,3],[-4,3],[-11,28],[21,-8],[3,-8]])c.lineTo(u,v);
    c.closePath();c.fillStyle='#f6ffaf';c.fill();
  }
  return pixels(c);
}

// Byte-wise linear interpolation for packed RGBA, including sprite alpha.
const RB=0x00ff00ff;
function mix(p,q,k){
  const a=p&RB,b=(p>>>8)&RB;
  const lo=(a+((((q&RB)-a)*k)>>8))&RB;
  const hi=(b+(((((q>>>8)&RB)-b)*k)>>8))&RB;
  return lo|(hi<<8);
}
function smooth(src,w,x,y){
  const u=x|0,v=y|0,m=u+v*w,fx=((x-u)*256)|0,fy=((y-v)*256)|0;
  return mix(mix(src[m],src[m+1],fx),mix(src[m+w],src[m+w+1],fx),fy);
}

// Clip in camera space before perspective division, including UVs.
function clip(list,limit){
  const out=[];
  let a=list[list.length-1];
  for(const b of list){
    if((a[2]<limit)!==(b[2]<limit)){
      const f=(limit-a[2])/(b[2]-a[2]);
      out.push(a.map((n,k)=>n+f*(b[k]-n)));
    }
    if(b[2]>=limit)out.push(b);
    a=b;
  }
  return out;
}

export function createCPU(canvas){
  const display=canvas.getContext('2d',{alpha:false});
  const scratch=surface(1,1);
  let sky,atlas,hero,cacheKey='',W,H,fx,fy,m,dst,still,invZ,frame;
  let priorView='',lowUntil=-1,quick=false;
  load('./horizon.webp',img=>{
    const c=surface(img.width,img.height);
    c.drawImage(img,0,0);sky=pixels(c);img.close?.();cacheKey='';
  });
  load('./units.webp',img=>{atlas=tiles(img,8,54)});
  load('./hero.webp',img=>{hero=tiles(img,6,9)});
  const pitch=turf(),grassMaps=pyramid(pitch.image),grass=grassMaps[0];
  pitch.dispose();
  const sheets=Array.from({length:6},(_,k)=>pyramid(panel(k%3,k>=3)));
  const shadow=decal(false),pad=decal(true);
  const pos=new T.Vector3();
  // World -> eye -> screen. The last two channels are texture coordinates.
  const eye=(x,y,z,u=0,v=0)=>[
    m[0]*x+m[4]*y+m[8]*z+m[12],
    m[1]*x+m[5]*y+m[9]*z+m[13],
    -m[2]*x-m[6]*y-m[10]*z-m[14],u,v];
  const screen=([x,y,z,u,v])=>[W*.5+fx*x/z,H*.5-fy*y/z,1/z,u/z,v/z];

  // Interpolate direction across small spans, then sample the equirectangular
  // photograph. Only the skyline parallax is approximate in this renderer.
  function background(camera){
    if(!sky){
      for(let j=0;j<H;j++){
        const q=Math.min(1,2.2*j/H);
        dst.fill(mix(0xff9982ec,0xff99dffe,Math.round(q*255)),j*W,(j+1)*W);
      }
      return;
    }
    const M=camera.matrixWorld.elements,sw=sky.w,sh=sky.h;
    const shift=Math.min(.13,Math.max(-.10,.135-pos.y/15));
    function uv(x,y){
      const a=M[0]*x+M[4]*y-M[8],b=M[1]*x+M[5]*y-M[9],c=M[2]*x+M[6]*y-M[10];
      const el=Math.atan2(b,Math.hypot(a,c));
      return [sw*(.5+Math.atan2(a,-c)/tau),sh*(45*rad-el+shift)/(75*rad)];
    }
    for(let j=0;j<H;j++){
      const y=(H*.5-j-.5)/fy;
      let [u,v]=uv((.5-W*.5)/fx,y);
      if(v>=473&&Math.abs(M[1])<.001){
        dst.fill(sky.p[sky.p.length-1],j*W,(j+1)*W);continue;
      }
      for(let i=0;i<W;i+=24){
        const [u2,v2]=uv((i+24.5-W*.5)/fx,y);
        let delta=u2-u;
        if(delta>sw/2)delta-=sw;
        if(delta<-sw/2)delta+=sw;
        const du=delta/24,dv=(v2-v)/24;
        for(let x=i,end=Math.min(W,i+24);x<end;x++,u+=du,v+=dv){
          const tx=Math.min(sw-1.001,u<0?u+sw:u>=sw?u-sw:u);
          const ty=Math.min(sh-1.001,Math.max(0,v));
          dst[j*W+x]=quick?sky.p[(ty|0)*sw+(tx|0)]:smooth(sky.p,sw,tx,ty);
        }
        u=u2;v=v2;
      }
    }
  }

  // Rasterize a convex quad. Interpolate 1/z, u/z, v/z rather than UVs
  // themselves to keep panels aligned at oblique angles and close range.
  function paint(texture,poly,solid=false,tone=0,flash=0){
    if(poly.length<3)return;
    let low=H,high=0;
    for(const p of poly){if(p[1]<low)low=p[1];if(p[1]>high)high=p[1]}
    const field=texture===grass;
    const footprint=80/(fy*pos.y);
    for(let j=Math.max(0,Math.ceil(low-.5)),last=Math.min(H,Math.ceil(high-.5));j<last;j++){
      const y=j+.5;
      let l=Infinity,r=-Infinity,lz,lu,lv,rz,ru,rv;
      let p=poly[poly.length-1];
      for(const q of poly){
        if((p[1]>y)!==(q[1]>y)){
          const k=(y-p[1])/(q[1]-p[1]),x=p[0]+k*(q[0]-p[0]);
          const z=p[2]+k*(q[2]-p[2]),u=p[3]+k*(q[3]-p[3]),v=p[4]+k*(q[4]-p[4]);
          if(x<l){l=x;lz=z;lu=u;lv=v}
          if(x>r){r=x;rz=z;ru=u;rv=v}
        }
        p=q;
      }
      if(r<=l||l>=W||r<=0)continue;
      const a=Math.max(0,Math.ceil(l-.5)),b=Math.min(W,Math.ceil(r-.5));
      // At a grazing angle a single distant pixel covers several stripes of
      // chalk. Use progressively lower-resolution grass to avoid flicker.
      const ratio=field?footprint/(lz*lz):0;
      const level=ratio>18?3:ratio>7?2:ratio>3?1:0;
      const tex=level?grassMaps[level]:texture,w=tex.w,src=tex.p;
      const scaleX=level?(tex.w-1.001)/(texture.w-1.001):1;
      const scaleY=level?(tex.h-1.001)/(texture.h-1.001):1;
      const dz=(rz-lz)/(r-l),du=(ru-lu)/(r-l)*scaleX,dv=(rv-lv)/(r-l)*scaleY;
      const offset=a+.5-l;
      let z=lz+offset*dz,u=lu*scaleX+offset*du,v=lv*scaleY+offset*dv;
      for(let k=j*W+a,end=j*W+b;k<end;k++,z+=dz,u+=du,v+=dv){
        if(z<invZ[k])continue;
        const d=1/z;
        let col=quick?src[(u*d|0)+(v*d|0)*w]:smooth(src,w,u*d,v*d);
        if(solid){
          invZ[k]=z;
          if(tone)col=mix(col,0xff31120b,tone);
        }else{
          const alpha=col>>>24;
          if(!alpha)continue;
          if(flash)col=mix(col,0xffd8fcff,flash);
          if(alpha<255)col=mix(dst[k],col,alpha)|0xff000000;
        }
        dst[k]=col;
      }
    }
  }
  function quad(tex,corners,solid=false,tone=0){
    const u=tex.w-1.001,v=tex.h-1.001;
    const raw=corners.map((p,j)=>eye(...p,j===1||j===2?u:0,j>1?v:0));
    paint(tex,clip(raw,near).map(screen),solid,tone);
  }
  function ground(tex,x,z,sx,sz){
    quad(tex,[[x-sx,0,z-sz],[x+sx,0,z-sz],[x+sx,0,z+sz],[x-sx,0,z+sz]]);
  }
  function walls3D(walls){
    const distance=p=>(p.x-pos.x)**2+(p.z-pos.z)**2;
    for(const p of walls.slice().sort((a,b)=>distance(a)-distance(b))){
      const {x,z,h,type}=p;
      const d=eye(x,h*.5,z)[2];
      if(d < -1.4)continue;
      const scale=fy/Math.max(.2,d),level=scale>278?0:scale>131?1:scale>72?2:3;
      const l=x-.48,r=x+.48,a=z-.48,b=z+.48,tex=sheets[type][level];
      if(pos.z>b)quad(tex,[[l,h,b],[r,h,b],[r,0,b],[l,0,b]],true,5);
      if(pos.z<a)quad(tex,[[r,h,a],[l,h,a],[l,0,a],[r,0,a]],true,48);
      if(pos.x<l)quad(tex,[[l,h,a],[l,h,b],[l,0,b],[l,0,a]],true,21);
      if(pos.x>r)quad(tex,[[r,h,b],[r,h,a],[r,0,a],[r,0,b]],true,74);
      if(pos.y>h)quad(sheets[type+3][Math.min(3,level+1)],[[l,h,a],[r,h,a],[r,h,b],[l,h,b]],true);
    }
  }
  function goals(){
    const c=scratch;
    c.lineCap='round';
    function segment(a,b,width,color){
      const u=eye(...a),v=eye(...b);
      if(u[2]<near&&v[2]<near)return;
      if(u[2]<near||v[2]<near){
        const [behind,front]=u[2]<near?[u,v]:[v,u];
        const k=(near-behind[2])/(front[2]-behind[2]);
        for(let j=0;j<3;j++)behind[j]+=k*(front[j]-behind[j]);
      }
      const A=screen(u),B=screen(v);
      c.lineWidth=Math.max(.65,width*fy*(A[2]+B[2])*.5);
      c.strokeStyle=color;c.beginPath();c.moveTo(A[0],A[1]);c.lineTo(B[0],B[1]);c.stroke();
    }
    for(const forward of [1,-1]){
      const z=forward===1?-.5:24.5;
      if(eye(0,.7,z)[2]<-2)continue;
      if((pos.z-z)*forward<.04&&Math.abs(pos.x)<3.5)continue;
      const P=(x,y,d=0)=>[x,y,z-d*forward],line='#ebffff70';
      for(let j=0;j<=10;j++){
        const f=j/10,y=1.33*f,d=.84-.15*f;
        segment(P(-1.6,y,d),P(1.6,y,d),.008,line);
        for(const x of [-1.6,1.6])segment(P(x,y,d),P(x,f*1.45),.008,line);
      }
      for(let j=0;j<=24;j++){
        const x=(j-12)*1.6/12;
        segment(P(x,0,.84),P(x,1.33,.69),.008,line);
        segment(P(x,1.33,.69),P(x,1.45),.008,line);
      }
      segment(P(-1.6,1.33,.69),P(1.6,1.33,.69),.042,'#c8dbed');
      for(const x of [-1.6,1.6]){
        segment(P(x,0,.84),P(x,1.33,.69),.044,'#b7ccde');
        segment(P(x,1.45),P(x,1.33,.69),.044,'#e4f3ff');
        segment(P(x,0),P(x,1.45),.087,'#f8feff');
        segment(P(x,0),P(x,.18),.093,forward===1?'#fa4547':'#2aaaff');
      }
      segment(P(-1.6,1.45),P(1.6,1.45),.094,'#fff');
    }
  }
  function sprite(p,time,active){
    const ball=p.id==null;
    const {id,x,z,y=0,run=0,kick=0,hit=0}=p;
    const beat=ball?0:Math.sin((p.gait??time)*12+(p.model??id)*.67);
    const center=eye(x,y+(ball?0:.55+.019*run*beat*beat+.08*kick+.006*Math.sin(time*3+id)),z);
    if(center[2]<.2)return;
    const [u,v,q]=screen(center),size=fy*1.6*q;
    if(u+size*.5<0||u-size*.5>W||v+size*.5<0||v-size*.5>H)return;
    const model=p.model??id;
    const angle=p.face-Math.atan2(pos.x-x,pos.z-z);
    const col=ball?0:(Math.round(angle*8/tau)%8+8)%8;
    const pose=kick>.18?1:run>.12&&Math.abs(beat)>.31?(beat>0?1:2):0;
    let tile;
    if(hero&&size>200&&ball)tile=hero(5,17);
    else if(hero&&model<11&&col>=3&&col<=5&&(active===id||size>200)){
      tile=hero((model%2)*3+col-3,Math.floor(model/2)*3+pose);
    }else tile=atlas(col,ball?57:model*3+pose);
    const end=tile.w-1.001;
    const roll=ball?(p.rot||0):.22*hit-.185*kick+.03*beat*run-(p.bank||0)*.82*Math.cos(angle)+(p.lean||0)*Math.sin(angle);
    const C=Math.cos(roll)*size*.5,S=Math.sin(roll)*size*.5;
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[
      u+a*C-b*S,v+a*S+b*C,q,(a>0?end:0)*q,(b>0?end:0)*q]);
    paint(tile,corners,false,0,(hit*150)|0);
  }
  const bands=[0,1,2].map(i=>pixels(marking(i).getContext('2d')));
  return function render({camera,w,h,tiles=[],dpr=1,time=0,walls=[],pads=[],players=[],ball,active}){
    m=camera.matrixWorldInverse.elements;
    const view=[...m,camera.projectionMatrix.elements[5]].map(v=>Math.round(v*5000)).join(',');
    if(priorView&&view!==priorView)lowUntil=time+.12;
    priorView=view;
    quick=time<lowUntil;
    const scale=Math.min(dpr,Math.sqrt((quick?230000:720000)/(w*h)));
    W=Math.max(1,Math.round(w*scale));H=Math.max(1,Math.round(h*scale));
    if(scratch.canvas.width!==W||scratch.canvas.height!==H){
      scratch.canvas.width=W;scratch.canvas.height=H;
      invZ=new Float32Array(W*H);frame=scratch.createImageData(W,H);
      cacheKey='';
    }
    pos.setFromMatrixPosition(camera.matrixWorld);
    fx=W*.5*camera.projectionMatrix.elements[0];
    fy=H*.5*camera.projectionMatrix.elements[5];
    const key=[view,...walls.flatMap(o=>[o.x,o.z,o.type,o.h])].join(',');
    if(key!==cacheKey){
      cacheKey=key;
      invZ.fill(0);dst=new Uint32Array(frame.data.buffer);
      background(camera);
      ground(grass,0,12,10.5,14.5);
      for(const p of walls)ground(shadow,p.x+.12,p.z-.15,.95,.91);
      scratch.putImageData(frame,0,0);
      goals();
      still=scratch.getImageData(0,0,W,H);
      dst=new Uint32Array(still.data.buffer);
      walls3D(walls);
    }
    frame.data.set(still.data);
    dst=new Uint32Array(frame.data.buffer);
    for(const p of pads){
      const s=.51+.03*Math.sin(time*5);
      ground(pad,p.x,p.z,s,s);
    }
    for(const q of tiles)ground(bands[q.level],q.x,q.z,.463,.463);
    const objects=ball?[...players,ball]:players.slice();
    for(const p of objects){
      const r=p===ball?Math.max(.13,.26-p.y*.07):p.model===14?.59:.49;
      ground(shadow,p.x+.045,p.z-.04,r*1.03,r*.76);
    }
    if(atlas){
      const depth=p=>-m[2]*p.x-m[6]*(p.y||0)-m[10]*p.z;
      objects.sort((a,b)=>depth(b)-depth(a));
      for(const p of objects)sprite(p,time,active);
    }
    scratch.putImageData(frame,0,0);
    display.setTransform(1,0,0,1,0,0);
    display.drawImage(scratch.canvas,0,0,canvas.width,canvas.height);
  };
}
