// BREAKLINE · A floating tournament ground. All geometry, signs and sky art are
// generated once at startup. The CPU fallback can bake the same horizon.
import * as T from './three.module.min.js';

const TAU=Math.PI*2;
function dice(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function texture(w,h,paint) {
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}
function gradient(c,h,stops) {
  const g=c.createLinearGradient(0,0,0,h);
  for(const pair of stops)g.addColorStop(...pair);
  return g;
}
function polygon(c,fill,pts) {
  c.fillStyle=fill;c.beginPath();c.moveTo(...pts[0]);
  for(let j=1;j<pts.length;j++)c.lineTo(...pts[j]);
  c.closePath();c.fill();
}
function circle(c,x,y,r,fill){
  c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}
function halo(c,x,y,r,stops){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  stops.forEach(s=>g.addColorStop(...s));
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}

function clouds(c,X,Y,size,palette,rng) {
  c.save();c.translate(X,Y);c.scale(size,size*.78);
  const lumps=[];
  for(let j=0;j<13;j++){
    const x=j*13-78, r=6+rng()*6+Math.max(0,45-Math.abs(x))*.54;
    lumps.push([x,-r*(.36+rng()*.28),r]);
  }
  for(let pass=0;pass<3;pass++) {
    const color=palette[pass];
    for(const [x,y,r] of lumps){
      circle(c,x-pass*1.5,y+pass*r*.19,r-pass*.8,color);
    }
    polygon(c,color,[[-112,3+pass*3],[-32,-4],[96,2+pass*4],[54,13+pass*4],[-78,9+pass*4]]);
  }
  for(let k=0;k<7;k++){
    const x=rng()*180-90,y=rng()*14+5;
    polygon(c,palette[1],[[x,y],[x+24,y-1],[x+4,y+1]]);
  }
  c.restore();
}
function horizon() {
  const rng=dice(4395);
  return texture(4096,1024,(c,w,h)=>{
    c.fillStyle=gradient(c,h,[[0,'#23408b'],[.19,'#6c71ba'],[.32,'#ea81a1'],[.422,'#ffa576'],[.493,'#ffd687'],[.61,'#ee8786'],[1,'#453f85']]);
    c.fillRect(0,0,w,h);
    const sx=w/2+86,sy=h/2-53;
    halo(c,sx,sy,594,[[0,'#ffda80aa'],[.25,'#ffda8060'],[1,'#ff935200']]);
    for(let i=0;i<120;i++){
      const x=rng()*w,y=rng()*420+48;
      polygon(c,'#ffe8d343',[[x,y],[x+10+rng()*155,y+1],[x+33,y+2+rng()*1.4]]);
    }
    for(let i=0;i<50;i++){
      const x=rng()*w,y=rng()*216+236;
      if(Math.abs(x-sx)<194)continue;
      clouds(c,x,y,.26+rng()*1.5,['#ffd8b7','#ffada0','#ee8498'],rng);
    }
    circle(c,sx,sy,37,'#fffff0');
    halo(c,sx,sy,134,[[0,'#fffad74d'],[.32,'#fff0a74a'],[1,'#ffe8b600']]);
    for(let j=0;j<30;j++){
      const x=rng()*w,y=rng()*58+438;
      if(Math.abs(x-sx)<90)continue;
      clouds(c,x,y,.36+rng()*1.34,['#fff2bc','#ffd594','#ffad85'],rng);
    }
    // Layered Art Deco towers, sunlight on the east and west facades.
    for(let layer=0;layer<3;layer++){
      let x=0;
      while(x<w){
        const bw=7+rng()*11+layer*7;
        const elev=rng()<.16?65+rng()*78:17+rng()*62;
        const y=Math.floor(538+layer*21-elev + 124*Math.max(0,1-Math.abs(x-sx)/105));
        const towardSun=x<sx;
        const tone=['#df8485','#b96581','#674c79'][layer];
        const edge=['#ffc498','#ffad78','#d57e71'][layer];
        function tower(l,t,b) {
          c.fillStyle=tone;c.fillRect(l,t,b,750-t);
          c.fillStyle=edge;c.fillRect(towardSun?l+b*.78:l,t,b*.224,750-t);
          c.fillStyle='#ffd5a5';c.fillRect(l,t,b,1);
        }
        tower(x,y,bw);
        if(elev>62){
          tower(x+bw*.17,y-9,bw*.66);tower(x+bw*.31,y-17,bw*.38);
          c.fillStyle=tone;c.fillRect(x+bw/2-1,y-36,2,24);
          circle(c,x+bw/2,y-36,1.3,'#fff6ce');
          if(layer&&rng()<.65){
            c.beginPath();c.moveTo(x-bw*2,y+46);c.quadraticCurveTo(x-bw*.4,y+68,x+bw/2,y-25);
            c.strokeStyle='#9f597a';c.lineWidth=1;c.stroke();
          }
        }
        if(layer)for(let k=0;k<14;k++){
          const xx=x+bw*.27+Math.floor(rng()*3)*bw*.13,yy=y+7+Math.floor(rng()*18)*6;
          c.fillStyle=rng()<.63?'#ffd38c':'#732f6066';
          c.fillRect(xx,yy,bw*.065,2.6);
        }
        x+=bw+rng()*12;
      }
    }
    for(let i=0;i<74;i++){
      const x=rng()*w,y=rng()*58+543;
      clouds(c,x,y,.35+rng()*1.25,['#ffceaa','#f19d9b','#a9678c'],rng);
    }
    for(let i=0;i<75;i++){
      const x=rng()*w,y=rng()*200+322;
      if(Math.abs(x-sx)<50)continue;
      polygon(c,'#573c69',[[x-4,y-2],[x,y-.8],[x+4,y-1.7],[x,y+1]]);
    }
    halo(c,sx,sy,238,[[0,'#ffe7a403'],[.3,'#ffbd764f'],[1,'#ffc97500']]);
    for(const dy of [4,11,19]){
      polygon(c,'#fff6c988',[[sx-90,sy+dy],[sx+86,sy+dy-2],[sx,sy+dy+1]]);
    }
  });
}
function sky(scene) {
  const mesh=new T.Mesh(new T.SphereGeometry(72,80,28,Math.PI/2,TAU,0,Math.PI),
    new T.MeshBasicMaterial({map:horizon(),side:T.BackSide,depthWrite:false,fog:false}));
  const uv=mesh.geometry.getAttribute('uv');
  for(let i=0;i<uv.count;i++)uv.setXY(i,1-uv.getX(i),(uv.getY(i)-.5)*2+.5);
  mesh.renderOrder=-80;
  mesh.position.set(0,2.35,12);
  scene.add(mesh);
}

export function turf(){
  const random=dice(8746);
  const tex=texture(1680,2320,(c,w,h)=>{
    c.scale(80,80);c.translate(10.5,2.5);
    for(let iz=-2;iz<=26;iz++){
      c.fillStyle=iz%2?'#139c79':'#119371';
      c.fillRect(-10.5,iz-.5,21,1.01);
    }
    for(let ix=-10;ix<=10;ix+=2){
      c.fillStyle='#76ffae0c';c.fillRect(ix-.5,-2.5,1,29);
    }
    const tint=c.createRadialGradient(-.15,11,1,-.15,12,14);
    tint.addColorStop(0,'#a4fd570f');tint.addColorStop(.56,'#00887e00');tint.addColorStop(1,'#053e64ab');
    c.fillStyle=tint;c.fillRect(-10.5,-2.5,21,29);
    for(let i=0;i<63000;i++){
      const x=random()*21-10.5,z=random()*29-2.5;
      c.fillStyle=i%2?'#dbffb211':'#05325815';c.fillRect(x,z,.017+random()*.025,.014+random()*.012);
      if(i%3===0)c.fillRect(x+.016,z-.014,.018,.016);
    }
    // Subtle grid with emphasized intersections. Tile centers are integer positions.
    const line=(x,z,u,v)=>{c.beginPath();c.moveTo(x,z);c.lineTo(u,v);c.stroke()};
    c.strokeStyle='#b8fff733';c.lineWidth=.016;
    for(let k=0;k<16;k++)line(-7.5+k,-.5,-7.5+k,24.5);
    for(let k=0;k<24;k++)line(-8.5,.5+k,8.5,.5+k);
    c.strokeStyle='#d3fff999';c.lineWidth=.021;
    for(let x=-7.5;x<=7.5;x++)for(let z=.5;z<=23.5;z++){
      line(x-.06,z,x+.06,z);line(x,z-.06,x,z+.06);
    }
    c.strokeStyle='#e2fff3';c.fillStyle='#e2fff3';c.lineWidth=.043;
    c.strokeRect(-8.5,-.5,17,25);line(-8.5,12,8.5,12);
    c.beginPath();c.arc(0,12,2.65,0,TAU);c.stroke();circle(c,0,12,.075,'#e2fff3');
    for(let s=0;s<2;s++){
      c.save();c.translate(0,s?24.5:-.5);if(s)c.rotate(Math.PI);
      c.strokeRect(-3.1,0,6.2,2.32);c.strokeRect(-2.08,0,4.16,1.08);
      c.beginPath();c.arc(0,1.68,1.25,.54,Math.PI-.54);c.stroke();
      circle(c,0,1.68,.064,'#e2fff3');
      c.beginPath();c.arc(-8.5,0,.34,0,Math.PI/2);c.stroke();
      c.beginPath();c.arc(8.5,0,.34,Math.PI/2,Math.PI);c.stroke();
      // Soft backstop shadow.
      c.fillStyle='#062a4961';c.fillRect(-1.58,-.83,3.16,.84);
      c.lineWidth=.024;c.strokeStyle='#102b475c';
      for(let j=0;j<=18;j++)line(-1.6+j*.1778,0,-2.1+j*.1778,.48);
      line(-2.09,.48,1.10,.48);
      c.restore();
    }
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      c.fillStyle='#071e42';c.fillRect(9.05,-2.5,1.5,29);
      c.strokeStyle=side===1?'#ffd12c':'#4fd1ed';c.lineWidth=.04;line(9.14,-2.5,9.14,26.5);
      for(let j=-2;j<27;j++){
        c.fillStyle='#4081a57a';c.fillRect(9.2,j,.8,.012);
        c.fillStyle='#1d556a';c.fillRect(9.5,j+.13,.05,.74);
      }
      c.restore();
    }
    for(let j=0;j<2;j++){
      c.fillStyle='#0c2e4b';c.fillRect(-10.5,j?25.64:-2.5,21,.87);
      c.fillStyle='#f6b832';c.fillRect(-10.5,j?25.72:-1.76,21,.04);
    }
  });
  tex.anisotropy=8;return tex;
}

// Per-vertex colour batches for all rigid pieces of the stand. Geometry is
// merged here so the crowd also stays near a constant draw-count on mobile.
function batch(parent,params={}) {
  const xyz=[],tint=[],indices=[],uv=[],col=new T.Color();
  const f=(a,b,c,d,color,coords)=>{
    const i=xyz.length/3;
    xyz.push(...a,...b,...c,...d);
    if(coords)uv.push(...coords);
    col.set(color);
    for(let j=0;j<4;j++)tint.push(col.r,col.g,col.b);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  };
  return {
    f,finish(){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(tint,3));
      if(uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(indices);
      const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,...params}));
      parent.add(mesh);return mesh;
    }
  };
}
function signs(){
  const ads=texture(1024,512,(c,w,h)=>{
    const variants=[['#122554','#eeffff','#5affd4'],['#fed344','#132457','#12235c'],['#1732a5','#a7ffff','#53feee'],['#d63256','#ffffff','#ffda56']];
    for(let j=0;j<4;j++){
      c.save();c.translate(0,128*j);
      const [bg,front,accent]=variants[j];
      c.fillStyle=bg;c.fillRect(0,0,1024,128);
      c.fillStyle=accent;c.fillRect(0,0,1024,6);
      c.fillStyle='#08153955';c.fillRect(0,120,1024,8);
      for(let i=0;i<3;i++){
        c.fillStyle=accent;
        for(let s=0;s<2;s++){
          c.save();c.translate(s?1024:0,0);c.scale(s?-1:1,1);
          const x=24+i*54;
          polygon(c,accent,[[x,24],[x+32,24],[x+66,64],[x+32,104],[x,104],[x+34,64]]);
          c.restore();
        }
      }
      c.translate(512,69);c.transform(1.15,0,-.24,1,0,0);
      c.fillStyle=front;c.font='1000 97px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';
      c.strokeStyle=front;c.lineWidth=3;
      const words=['BREAKLINE','SKY LEAGUE','AEROFORGE','GOLAZO!'];
      c.fillText(words[j],0,0,522);c.strokeText(words[j],0,0,522);
      c.restore();
    }
  });
  ads.anisotropy=4;return ads;
}
const fullUV=[0,0,1,0,1,1,0,1];
function grandstand(scene){
  const rng=dice(87432),pick=list=>list[Math.floor(rng()*list.length)];
  const base=batch(scene),tiers=[batch(scene),batch(scene),batch(scene)];
  const leds=batch(scene,{map:signs()});
  const bloom=texture(156,156,(c,w,h)=>halo(c,w/2,h/2,w/2,[[0,'#ffffedff'],[.18,'#fff3cbbf'],[.43,'#fff2aa42'],[1,'#ffd8ba00']]));
  const lights=batch(scene,{map:bloom,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const pennants=[];
  const points=[[-9,-4],[9,-4],[12,-1],[12,25],[9,28],[-9,28],[-12,25],[-12,-1]];
  for(let i=0;i<8;i++){
    const [x,z]=points[i],[u,v]=points[(i+1)%8];
    const dx=u-x,dz=v-z,len=Math.hypot(dx,dz),a=dx/len,b=dz/len;
    const corner=!!(i%2);
    const P=(l,y,d)=>[x+l*a+d*b,y,z+l*b-d*a];
    function face(l,r,y,t,d,col,group=base,uv){
      group.f(P(l,y,d),P(r,y,d),P(r,t,d),P(l,t,d),col,uv);
    }
    function rim(y,t,d,col){
      face(-d*.415,len+d*.415,y,t,d,col);
    }
    function layer(y,d,e,col){
      base.f(P(-d*.415,y,d),P(len+d*.415,y,d),P(len+e*.415,y,e),P(-e*.415,y,e),col);
    }
    function block(l,r,y,t,d,e,front,top,side,g=base){
      face(l,r,y,t,d,front,g);
      g.f(P(l,t,d),P(r,t,d),P(r,t,e),P(l,t,e),top);
      g.f(P(l,t,d),P(l,t,e),P(l,y,e),P(l,y,d),side);
      g.f(P(r,t,d),P(r,t,e),P(r,y,e),P(r,y,d),side);
    }
    rim(-.5,.52,0,'#071633');
    rim(.51,.54,0,corner?'#fff6cf':'#f3a336');
    const boards=Math.round(len/3.6);
    for(let j=0;j<boards;j++){
      const l=j*len/boards+.03,r=(j+1)*len/boards-.03;
      const k=corner?1:j===Math.floor(boards/2)?0:2+(j+i/2)%2;
      face(l,r,.052,.476,-.01,0xffffff,leds,[.002,.997-k*.25-.244,.998,.997-k*.25-.244,.998,.997-k*.25,.002,.997-k*.25]);
    }
    const shades=i<2||i>=6?['#ffba4a','#ef6262','#ee555c','#a83768','#542c6f']:['#2c85d4','#26c4c6','#648dfa','#186cac','#2f57af'];
    // Banks of tiny masked supporters, built from front, side and hat facets.
    for(let j=0;j<5;j++){
      const d=.32+.34*j,y=.16+j*.22;
      rim(y-.24,y,d,'#132747');layer(y,d,d+.34,'#1f3760');
      const n=Math.round((len+d*.83)/.285);
      for(let k=0;k<n;k++){
        const q=(k+.5)/n,l=q*(len+d*.83)-d*.415;
        if(!corner&&(Math.abs(q-.21)<.028||Math.abs(q-.79)<.028)){
          face(l-.14,l+.14,y-.04,y,d-.01,'#febc5d');continue;
        }
        if(rng()<.07)continue;
        const fan=pick(tiers),offset=y+rng()*.084-.01,D=d+.055+rng()*.055;
        const shirt=pick(rng()<.8?shades:['#f6d97f','#fff7ce','#f96b9c','#e66b38','#7efaf2']);
        block(l-.106,l+.106,offset,offset+.204,D,D+.14,shirt,shirt,'#132b50',fan);
        const skin=pick(['#e8b894','#c8917e','#96605c','#cea679','#bb8a6c']);
        block(l-.089,l+.089,offset+.165,offset+.326,D-.004,D+.16,skin,
          pick(['#462443','#283653','#281b39','#7e4457',shirt]),'#472f43',fan);
        face(l-.093,l+.093,offset+.285,offset+.339,D-.01,rng()<.44?shirt:'#151e35',fan);
        if(rng()<.28){
          const h=offset+.47+rng()*.13;
          face(l+.093,l+.113,offset+.141,h,D-.002,'#ead090',fan);
          face(l+.093,l+.25,h-.10,h,D-.007,shirt,fan);
        }
      }
    }
    rim(.92,1.32,2.02,'#272444');rim(1.2,1.24,2.01,'#ffab67');
    layer(1.32,2.02,2.25,'#344365');
    const posts=corner?[.5]:i%4===2?[.08,.32,.68,.92]:[.20,.80];
    for(const k of posts){
      const l=k*len,y=corner?3.74:3.16;
      const sc=corner?1.25:1;
      const dark='#242145',gold='#f5ae61',edge='#646586';
      for(const offset of [-.15,.15])block(l+offset-.048,l+offset+.048,1.1,y,2.06,2.19,dark,edge,edge);
      for(let r=1.3;r<y-.16;r+=.29){
        base.f(P(l-.15,r,2.12),P(l+.15,r+.25,2.12),P(l+.15,r+.29,2.12),P(l-.15,r+.04,2.12),dark);
        base.f(P(l+.15,r,2.12),P(l-.15,r+.25,2.12),P(l-.15,r+.29,2.12),P(l+.15,r+.04,2.12),edge);
      }
      block(l-1.13*sc,l+1.13*sc,y-.455*sc,y+.485*sc,1.77,2.15,dark,gold,edge);
      face(l-1.05*sc,l+1.05*sc,y-.425*sc,y+.409*sc,1.764,'#754460');
      for(let a=0;a<8;a++)for(let j=0;j<3;j++){
        const X=l+(a-3.5)*.26*sc,Y=y+(j-1)*.266*sc;
        face(X-.113*sc,X+.113*sc,Y-.112*sc,Y+.113*sc,1.757,rng()<.28?'#fff3b2':'#fffcde');
      }
      for(const xpos of [l-.48,l+.48]){
        face(xpos-2*sc,xpos+2*sc,y-1.75*sc,y+1.75*sc,1.69,0xffffff,lights,fullUV);
      }
    }
    if(corner)continue;
    for(let j=0;j<5;j++){
      const col=(j+i/2)%2?'#ff4348':'#2161cf',l=len*(.28+j*.102),y=1.97+(j%2)*.23;
      block(l-.015,l+.015,1.06,y,2.22,2.28,'#543e5e','#ffeebd','#e6aa66');
      const mast=new T.Group();
      mast.position.set(...P(l,y,2.23));mast.rotation.y=-Math.atan2(b,a);
      const flag=batch(mast);
      flag.f([0,0,0],[.78,-.088,0],[.73,-.42,0],[0,-.34,0],col);
      flag.f([.19,-.02,.01],[.343,-.035,.01],[.51,-.394,.01],[.367,-.372,.01],'#fff1be');
      flag.finish();
      scene.add(mast);pennants.push(mast);
    }
  }
  const floor=new T.Mesh(new T.PlaneGeometry(24.1,32.1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x192d4c}));
  floor.position.set(0,-.037,12);scene.add(floor);
  base.finish();leds.finish();
  const groups=tiers.map(g=>g.finish()),flares=lights.finish();
  return t=>{
    groups.forEach((g,i)=>g.position.y=.027*Math.sin(t*4.7+i*2.1));
    flares.material.opacity=.58+.04*Math.sin(t*3);
    pennants.forEach((g,i)=>g.rotation.z=Math.sin(5*t+i)*.051);
  };
}

function cylinder(g,a,b,r,color){
  const axis=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a)).normalize();
  const D=(Math.abs(axis.y)<.8?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).cross(axis).normalize();
  const E=new T.Vector3().crossVectors(axis,D);
  const sun=new T.Vector3(-.5,.94,.45);
  const pt=(p,dir)=>p.map((f,i)=>f+dir.getComponent(i)*r);
  const offset=i=>D.clone().multiplyScalar(Math.cos(i*TAU/8)).addScaledVector(E,Math.sin(i*TAU/8));
  for(let i=0;i<8;i++){
    const x=offset(i),y=offset(i+1);
    const shade=new T.Color(color).multiplyScalar(.73+.36*offset(i+.5).dot(sun));
    g.f(pt(a,x),pt(b,x),pt(b,y),pt(a,y),shade);
  }
}

function goals(scene) {
  const web=texture(128,128,(c,w,h)=>{
    c.strokeStyle='#e8f6ff';c.lineWidth=7;c.strokeRect(0,0,w,h);
  });
  web.wrapS=web.wrapT=T.RepeatWrapping;web.anisotropy=4;
  for(const forward of [1,-1]){
    const frame=batch(scene,{transparent:true,forceSinglePass:true});
    const net=batch(scene,{transparent:true,map:web,opacity:.63,depthWrite:false,side:T.FrontSide});
    const z=forward===1?-.5:24.5;
    const P=(x,y,d=0)=>[x*forward,y,z-d*forward];
    const dark='#12294e',pale='#f8feff',color=forward===1?'#fa4547':'#2aaaff';
    for(const s of [-1.6,1.6]){
      cylinder(frame,P(s,0),P(s,1.485),.045,pale);
      cylinder(frame,P(s,0),P(s,.185),.05,color);
      cylinder(frame,P(s,.15),P(s,.21),.054,dark);
      cylinder(frame,P(s,0,.84),P(s,1.351,.69),.022,pale);
      cylinder(frame,P(s,1.45,-.04),P(s,1.33,.7),.021,pale);
      cylinder(frame,P(s,.035),P(s,.035,.85),.028,dark);
    }
    cylinder(frame,P(-1.64,1.45),P(1.64,1.45),.047,pale);
    cylinder(frame,P(-1.61,1.33,.69),P(1.61,1.33,.69),.023,pale);
    cylinder(frame,P(-1.62,.035,.84),P(1.62,.035,.84),.036,dark);
    // Keep the crossbar out of the player's sightline behind either goal.
    const posts=frame.finish();
    posts.onBeforeRender=(_renderer,_scene,camera)=>{
      const distance=(z-camera.position.z)*forward;
      const fade=Math.min(1,Math.max(0,distance*2))*Math.min(1,Math.max(0,4.5-Math.abs(camera.position.x)));
      posts.material.opacity=1-.94*fade;
      posts.material.depthWrite=!fade;
    };
    // One-sided cloth is invisible when looking back onto the field.
    net.f(P(-1.6,0,.84),P(1.6,0,.84),P(1.6,1.33,.69),P(-1.6,1.33,.69),0xffffff,[0,0,24,0,24,10,0,10]);
    net.f(P(-1.6,1.33,.69),P(1.6,1.33,.69),P(1.6,1.45),P(-1.6,1.45),0xffffff,[0,0,24,0,24,5,0,5]);
    net.f(P(-1.6,0),P(-1.6,0,.84),P(-1.6,1.33,.69),P(-1.6,1.45),0xffffff,[0,0,6,0,6,10,0,10]);
    net.f(P(1.6,0,.84),P(1.6,0),P(1.6,1.45),P(1.6,1.33,.69),0xffffff,[0,0,6,0,6,10,0,10]);
    net.finish();
    const flags=batch(scene);
    for(const x of [-8.58,8.58]){
      cylinder(flags,P(x,0,.08),P(x,.72,.08),.015,pale);
      const X=x+Math.sign(x)*.28;
      flags.f(P(x,.71,.08),P(X,.65,.13),P(X,.48,.12),P(x,.52,.08),'#ffce36');
    }
    flags.finish();
  }
}

function airship(scene,x,y,z,size,heading){
  const ship=new T.Group();
  ship.scale.setScalar(size);ship.rotation.y=heading;
  ship.position.set(x,y,z);scene.add(ship);
  const hull=batch(ship);
  const copper='#e79c43',silver='#fff3bc',ink='#352947',aqua='#1f759b',coral='#ea4942';
  const rings=[[-3,.065],[-2.2,.526],[-1.82,.694],[-1.68,.74],[-1.44,.837],[-1.30,.88],[0,1],[1.25,.923],[1.34,.90],[1.59,.82],[1.66,.80],[2,.632],[2.23,.422],[2.35,.16],[2.36,.02]];
  const colors=[ink,coral,copper,silver,copper,aqua,aqua,copper,silver,copper,coral,coral,silver,ink];
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<12;i++){
    const P=(k,n)=>[rings[k][0],Math.cos(TAU*n/12)*rings[k][1],Math.sin(TAU*n/12)*rings[k][1]];
    const base=(i===0||i===11)?silver:(j===5||j===6)&&(i===2||i===9)?'#b0f6e5':colors[j];
    const col=new T.Color(base).multiplyScalar(.74+.42*Math.cos(TAU*(i+.5)/12));
    hull.f(P(j,i),P(j,i+1),P(j+1,i+1),P(j+1,i),col);
  }
  for(const offset of [1,-1]){
    hull.f([-2.74,.12,0],[-2.93,1.08*offset,0],[-2.39,1.06*offset,0],[-1.72,.25*offset,0],coral);
    hull.f([-2.63,0,0],[-2.9,0,1.27*offset],[-2.36,0,1.2*offset],[-1.64,0,.31*offset],copper);
    hull.f([-.92,-.83,.26*offset],[.73,-.83,.26*offset],[.51,-1.34,.26*offset],[-.79,-1.31,.26*offset],ink);
    for(let n=0;n<6;n++){
      const l=n*.21-.711;
      hull.f([l,-1,.27*offset],[l+.135,-1,.27*offset],[l+.135,-1.155,.27*offset],[l,-1.155,.27*offset],silver);
    }
    cylinder(hull,[-.69,-1.28,.21*offset],[-1.52,-.42,.21*offset],.037,ink);
    cylinder(hull,[.51,-1.28,.21*offset],[1.44,-.36,.21*offset],.037,ink);
  }
  hull.finish();
  return t=>{ship.position.y=y+.19*size*Math.sin(t*.79);ship.position.x=x+Math.sin(t*.11)*1.5};
}

export function buildArena(scene,{backdropOnly=false}={}){
  sky(scene);
  const stands=grandstand(scene);
  if(!backdropOnly){
    const grass=new T.Mesh(new T.PlaneGeometry(21,29).rotateX(-Math.PI/2),
      new T.MeshBasicMaterial({map:turf()}));
    grass.position.set(0,0,12);scene.add(grass);goals(scene);
  }
  const blimps=[airship(scene,-4.7,4.73,-23,.91,-.36),airship(scene,24,5.56,-10,.59,2.8),
    airship(scene,8,7.53,41,1.04,Math.PI+.32),airship(scene,-25,4.57,19,.8,-1.32)];
  return t=>{stands(t);for(const a of blimps)a(t)};
}
