import * as T from './three.module.min.js';
import {makePlayer,makeBot,makeBall} from './actors.js';
import {buildStadium} from './stadium.js';
import {clamp,line,team,shotPoint} from './match.js';
const PI=Math.PI, tau=PI*2, V=T.Vector3;
const ink='#081335',lemon='#ffe92e',aqua='#54ffed',pink='#ff4670';
const colors=[lemon,'#ffaf62','#91faff'];
const vec=new V(), ground=new T.Plane(new V(0,1,0),0),ray=new T.Raycaster();
function material(color,opacity=1){
  return new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:false});
}
function shadeTexture(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#02102fc0');g.addColorStop(.54,'#02102f87');g.addColorStop(1,'#02102f00');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
function sky(){
  const c=document.createElement('canvas');c.width=16;c.height=512;
  const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,512);
  g.addColorStop(0,'#10115b');g.addColorStop(.32,'#3441b6');g.addColorStop(.6,'#6379e8');g.addColorStop(1,'#90eaff');
  ctx.fillStyle=g;ctx.fillRect(0,0,16,512);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
export class View{
  constructor(canvas,overlay,light=null){
    this.canvas=canvas;this.over=overlay;this.ctx=overlay.getContext('2d');
    this.cam=new T.PerspectiveCamera(42,1,.1,160);
    this.fx=[];this.trail=[];this.menustate=true;this.t=0;this.light=light;
    if(light){this.resize();return}
    const rend=this.rend=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    rend.outputColorSpace=T.SRGBColorSpace;
    const scene=this.scene=new T.Scene();
    scene.background=sky();
    scene.add(new T.HemisphereLight(0xffffff,0xaaaaff,2.0));
    const sun=new T.DirectionalLight(0xfff4e2,2.1);sun.position.set(-7,12,5);scene.add(sun);
    const rim=new T.DirectionalLight(0x93cdff,1.15);rim.position.set(3,3,-5);scene.add(rim);
    this.stadium=buildStadium(scene);
    const shade=new T.MeshBasicMaterial({map:shadeTexture(),transparent:true,depthWrite:false});
    const plane=new T.PlaneGeometry(1,1).rotateX(-PI/2);
    const add=(obj,size)=>{
      const shadow=new T.Mesh(plane,shade);shadow.scale.set(size,1,size*.79);
      obj.userData.shadow=shadow;shadow.renderOrder=1;scene.add(obj,shadow);return obj;
    };
    this.crew=[0,1,2].map(i=>add(makePlayer(i),2.35));
    this.guards=Array.from({length:8},()=>add(makeBot(),2.65));
    this.keeper=add(makeBot(true),3.4);this.ball=add(makeBall(),1.46);
    this.discs=this.guards.map(()=>{
      const g=new T.Group();
      const base=new T.Mesh(new T.CircleGeometry(1.14,32),material(0x121837));
      const ring=new T.Mesh(new T.RingGeometry(1.02,1.16,32),material(0x9277ff));
      base.rotation.x=ring.rotation.x=-PI/2;ring.renderOrder=2;
      g.add(base,ring);scene.add(g);return g;
    });
    this.selected=new T.Mesh(new T.RingGeometry(.86,.97,40).rotateX(-PI/2),material(0xfff135));
    scene.add(this.selected);
    this.resize();
  }
  resize(){
    this.w=innerWidth;this.h=innerHeight;
    this.dpr=Math.min(2,devicePixelRatio,Math.sqrt(2600000/(this.w*this.h)));
    if(this.light)this.light.resize(this.w,this.h,this.dpr);
    else{this.rend.setPixelRatio(this.dpr); this.rend.setSize(this.w,this.h,false)}
    this.over.width=this.w*this.dpr;this.over.height=this.h*this.dpr;
    this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0);
    this.camera(this.menustate);
  }
  camera(home){
    const {w,h,cam}=this,aspect=w/h;
    this.menustate=home;cam.aspect=aspect;
    cam.clearViewOffset();
    if(home){
      const portrait=aspect<.91;
      const height=portrait?Math.max(5.65,3.37/aspect):Math.max(3.94,5.03/aspect);
      cam.position.set(0,1.62,7.25);cam.lookAt(0,1.17,2);
      cam.fov=360/PI*Math.atan(height/10.54);
      cam.updateProjectionMatrix();
      cam.projectionMatrix.elements[8]=portrait?-.063:-.422;
      cam.projectionMatrix.elements[9]=portrait?.025:0;
    }else{
      const small=h<550&&aspect>1.28;
      const stacked=w<=780||aspect<.91;
      const top=small?13:Math.max(80,parseFloat(getComputedStyle(document.body).paddingTop)+(stacked?128:68));
      const bottom=small?19:Math.max(122,parseFloat(getComputedStyle(document.body).paddingBottom)+(stacked?158:115));
      cam.position.set(0,aspect<.9?36:28,aspect<.9?16:26);cam.lookAt(0,0,0);
      cam.fov=40;cam.updateProjectionMatrix();cam.updateMatrixWorld();
      const t=vec.set(0,3.35,-12.3).project(cam).y, b=vec.set(0,0,10.5).project(cam).y;
      const target=(h-top-bottom)/h*2;
      const fy=Math.max(.1,target/(t-b));
      const fx=.943/vec.set(10.55,0,9.45).project(cam).x;
      const y=Math.min(fy,fx*1.24), x=Math.min(fx,fy*1.10);
      cam.projectionMatrix.elements[0]*=x;cam.projectionMatrix.elements[5]*=y;
      cam.projectionMatrix.elements[9]=(t+b)*y/2+(top-bottom)/h;
    }
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld();
    this.scale=this.at(1,0,0).x-this.at(0,0,0).x;
  }
  at(x,y,z){
    vec.set(x,y,z).project(this.cam);
    return {x:(1+vec.x)*this.w*.5,y:(1-vec.y)*this.h*.5};
  }
  world(x,y){
    ray.setFromCamera({x:x/this.w*2-1,y:1-y/this.h*2},this.cam);
    const p=ray.ray.intersectPlane(ground,vec);return {x:p?.x||0,z:p?.z||0};
  }
  place(o,x,y,z,angle,scale=1){
    o.visible=o.userData.shadow.visible=true;
    o.position.set(x,y,z);o.rotation.y=angle;o.scale.setScalar(scale);
    const shadow=o.userData.shadow;
    shadow.position.set(x+.1,.02,z+.025);
  }
  hide(o){o.visible=o.userData.shadow.visible=false}
  home(){
    const t=this.t,{w,h,crew,guards,keeper,ball}=this,port=w/h<.91;
    this.selected.visible=false; this.discs.forEach(m=>m.visible=false);
    guards.forEach(o=>this.hide(o));this.hide(keeper);
    const hero=crew[0], k=.86+.042*Math.sin(t*2.6);
    this.place(hero,0,.015+.023*Math.sin(t*3.5),2,-.45,1.07);
    hero.rotation.z=-.11;hero.userData.animate(t*.3,.33,k,0);
    this.place(crew[1],port?-1.55:-2.16,0,-1.15,.33,1);
    this.place(crew[2],port?1.52:1.98,0,-.2,-.45,1);
    for(let n=1;n<=2;n++)crew[n].userData.animate(t*.58,.9,0);
    this.place(guards[0],port?-2.88:-4.45,0,-3.5,.4,1.22);
    this.place(guards[1],port?2.85:4.2,0,-4,-.4,1.28);
    for(let n=0;n<2;n++)guards[n].userData.animate(t+n,1,0,0);
    this.place(ball,-.55,.76+.077*Math.sin(t*2.8),3.43,.2*t,1.13);
    ball.rotation.x=t*.76;ball.rotation.z=-.25*t;
  }
  match(m,dt){
    const {crew,ball,keeper,guards,selected}=this;
    const t=this.t;
    m.players.forEach((p,i)=>{
      const o=crew[i];
      this.place(o,p.x,0,p.z,p.face);o.rotation.z=0;
      o.userData.animate(t,p.run,Math.sin(Math.min(1,p.kick/.28)*PI),p.stuck>0?1:0);
    });
    selected.visible=!m.flight;
    selected.position.set(m.holder.x,.044,m.holder.z);selected.scale.setScalar(1+.045*Math.sin(t*6));
    const g=m.gk;
    this.place(keeper,g.x,0,g.z,0);keeper.rotation.z=-g.lean*.23;
    keeper.userData.animate(t,Math.abs(g.lean),0,0);
    guards.forEach((o,i)=>{
      const b=m.bots[i],disc=this.discs[i];disc.visible=!!b;
      if(!b){this.hide(o);return}
      const up=b.state==='up';
      
      o.userData.rise=m.phase==='plan'&&m.t===0?1:clamp((o.userData.rise||0)+(up?1:-1)*dt*9,0,1);
      const rise=o.userData.rise;
      this.place(o,b.x,-1.76*(1-rise),b.z,-b.x*.047);
      o.visible=rise>.025;
      o.userData.animate(t+i,.1,0,b.state==='sleep'?1:0);
      disc.position.set(b.x,.023,b.z);
      disc.children[1].material.color.set(b.state==='sleep'?0x4b6b86:b.state==='down'?0xbcabff:b.state==='warn'?0xffda1b:0xff4670);
    });
    const b=m.ball;
    // Carry on the outside of the boot so the head never hides possession.
    const side=m.flight?0:.52;
    this.place(ball,b.x+side,b.y,b.z+side*.37,0,1.06);
    if(m.phase==='play')ball.rotation.x-=dt*(m.flight?18:m.holder.run*6);

  }
  burst(pos,txt,col=aqua){
    this.fx.push({p:this.at(pos.x,1.6,pos.z),txt,col,t:0});
  }
  path(points,color,width=3,dash=[]){
    const c=this.ctx;c.beginPath();points.forEach(({x,y},i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.lineWidth=width;c.strokeStyle=color;c.setLineDash(dash);c.stroke();c.setLineDash([]);
  }
  dot({x,y},r,col){const c=this.ctx;c.beginPath();c.fillStyle=col;c.arc(x,y,r,0,tau);c.fill()}
  label(p,txt,color,size){
    const c=this.ctx;c.font='800 '+size+'px Barlow, sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.strokeStyle=ink;c.lineWidth=4;c.strokeText(txt,p.x,p.y);c.fillStyle=color;c.fillText(txt,p.x,p.y);
  }
  tracks(m,s){
    const c=this.ctx,plan=m.phase==='plan',sc=clamp(this.scale/23,.76,1.5);
    c.lineJoin=c.lineCap='round';
    if(!m.ready&&m.holder.z>line){
      const p=this.at(-10.8,0,line),q=this.at(10.8,0,line);
      this.path([p,q],'#fff7a699',1.6,[6,6]);
      this.label({...p,x:p.x+33*sc,y:p.y-9*sc},'SHOOT ↑','#fff8a0',12*sc);
    }
    m.players.forEach((p,i)=>{
      const points=[p,...p.route].map(q=>this.at(q.x,.05,q.z));
      if(points.length>1&&plan){
        c.save();
        // Keep route marks on the grass, behind the three-dimensional actors.
        for(const unit of [...m.players,...m.bots]){
          const pt=this.at(unit.x,1.1,unit.z);
          const radius=Math.abs(this.at(unit.x+1,1.1,unit.z).x-pt.x);
          c.beginPath();c.rect(0,0,this.w,this.h);c.moveTo(pt.x+radius,pt.y);
          c.ellipse(pt.x,pt.y,radius*.88,radius,0,0,tau);c.clip('evenodd');
        }
        const col=colors[i],dest=points.at(-1),prev=points.slice(0,-1).reverse().find(p=>Math.hypot(p.x-dest.x,p.y-dest.y)>.5)||points[0];
        c.globalAlpha=plan?.94:.5;
        this.path(points,'#04234872',5*sc);
        c.lineDashOffset=-this.t*20;this.path(points,col,3.4*sc,[7*sc,7*sc]);c.lineDashOffset=0;
        c.save();c.translate(dest.x,dest.y);c.rotate(Math.atan2(dest.y-prev.y,dest.x-prev.x));
        c.scale(sc,sc);c.fillStyle=col;c.strokeStyle=ink;c.lineWidth=1.4;c.beginPath();
        c.moveTo(8,0);c.lineTo(-9,-8);c.lineTo(-6,0);c.lineTo(-9,8);c.closePath();c.stroke();c.fill();c.restore();
        c.globalAlpha=1;c.restore();
      }
      const foot=this.at(p.x,0,p.z),own=m.owner===i;
      const pos={x:foot.x,y:foot.y+13*sc};
      this.dot(pos,12.4*sc,ink);this.dot(pos,10.5*sc,own?lemon:'#ecffff');
      c.font='800 '+(16*sc)+'px Barlow, sans-serif';c.textBaseline='middle';c.textAlign='center';c.fillStyle=ink;c.fillText(team[i].n,pos.x,pos.y-.1);
      if(p.boost>0)this.label(this.at(p.x,2.7,p.z),'»»',lemon,22*sc);
    });
    if(m.ready&&!m.flight){
      for(const x of [-3.2,3.2]){
        const p=this.at(x,1.45,-12);c.strokeStyle=lemon;c.lineWidth=2.6;
        c.beginPath();c.arc(p.x,p.y,(11+Math.sin(this.t*6))*sc,0,tau);c.stroke();this.dot(p,3*sc,lemon);
      }
    }
    for(const b of m.bots){
      const pos=this.at(b.x,2.21,b.z);
      if(b.contact||b.state==='warn'){
        this.dot(pos,12*sc,pink);this.label(pos,'!',lemon,19*sc);
        const q=this.at(b.x,0,b.z);c.beginPath();c.ellipse(q.x,q.y,this.scale*1.46,this.scale*1.06,0,0,tau);
        c.lineWidth=2+Math.sin(this.t*15);c.strokeStyle='#ff536b';c.stroke();
      }else if(b.state==='sleep')this.label(this.at(b.x,.35,b.z),'×',aqua,17*sc);
    }
    if(s.aim&&m.ready){
      const a=m.aim(s.aim.x,s.aim.bend),ps=Array.from({length:26},(_,i)=>{
        const p=shotPoint(a,i/25);return this.at(p.x,p.y,p.z);
      });
      this.path(ps,'#08133585',6);this.path(ps,lemon,3,[6,6]);this.dot(ps.at(-1),7,lemon);
    }
    if(this.trail.length>1){
      const p=this.trail.map(e=>e.p);
      this.path(p,'#ffffff65',10*sc);this.path(p,'#fff89a',4*sc);
    }
  }
  effects(dt){
    const c=this.ctx;
    this.fx=this.fx.filter(f=>(f.t+=dt)<.75);
    for(const f of this.fx){
      const {t,col,p}=f;c.globalAlpha=Math.min(1,(.75-t)*4);
      if(t<.34)for(let i=0;i<10;i++){
        const a=i*tau/10+t,l=(i%3+2)*t*68;
        this.dot({x:p.x+Math.cos(a)*l,y:p.y+Math.sin(a)*l+30*t},4-t*9,col);
      }
      this.label({x:p.x,y:p.y-20-40*t},f.txt,col,20);c.globalAlpha=1;
    }
  }
  sparkles(goal){
    const c=this.ctx,{w,h}=this;
    for(let i=0;i<(goal?120:39);i++){
      const u=(i*.627+this.t*(goal?.38:.048))%1;
      const x=w*((i*.53249+Math.cos(i+u*4)*.053+1)%1);
      const y=u*h,size=clamp(w/180,3,7)*(i%3+2)*.45;
      c.save();c.translate(x,y);c.rotate(i+this.t*(i%2?1:-1)*1.8);
      c.globalAlpha=goal?1:.8;c.fillStyle=[lemon,'#ff4277','#65f7fe','#f8ffff'][i%4];
      c.fillRect(-size/2,-size*.24,size*1.6,size*.63);c.restore();
    }
  }
  draw(m,s,dt){
    const home=!m;
    if(home!==this.menustate){this.camera(home);this.fx=[];this.trail=[]}
    this.t+=dt;
    if(this.light)this.light.draw(this,m);
    else{
      this.stadium(this.t);
      if(home)this.home();else this.match(m,dt);
      this.rend.render(this.scene,this.cam);
    }
    if(m?.flight&&m.phase==='play'){
      const b=m.ball;
      this.trail.push({p:this.at(b.x,b.y,b.z),age:0});
    }
    this.trail=this.trail.filter(e=>(e.age+=dt)<.18);
    this.ctx.clearRect(0,0,this.w,this.h);
    if(home)this.sparkles(false);
    else{
      this.tracks(m,s);
      if(m.phase==='break'&&m.reason==='goal')this.sparkles(true);
      this.effects(dt);
    }
  }
}
