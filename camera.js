import * as T from './three.module.min.js';
import {buildArena} from './arena.js';
import {makeUnit,makeBall} from './units.js';
import {panel,marking} from './panels.js';
import {pi,clamp,dist,delta,bearing} from './game.js?v=12';
import {drawHUD} from './hud.js?v=12';
const mix=(a,b,k)=>a+(b-a)*k;
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const between=(p,q,k)=>({x:mix(p.x,q.x,k),z:mix(p.z,q.z,k),y:mix(p.y||0,q.y||0,k)});
const V=T.Vector3;

// A side camera follows opposing runs in a consistent pitch orientation.
// Cut on a change of lane to avoid slewing past a whole row of walls.
function follow(view,m,e,players,ball,k,thin,dt){
 const camera=view.camera;
 const conceded=e.type==='conceded';
 const launch=e.type==='redPass'||e.type==='redShot';
 const mark=players[e.type==='move'?e.id:launch?e.from:e.id??m.owner]||players[m.owner];
 const other=players[e.type==='guard'?e.enemy:e.type==='take'?e.from:launch?e.to:null];
 const close=e.type==='guard'||e.type==='take';
 let aim=mark,back=4.17,eye=3.25,heading=pi+.51;
 if(launch||conceded){
   // Look along the lane and follow the travelling ball into the receiving half.
   const end=e.end||{x:ball.x,z:24.58};
   const from=players[e.from]||mark;
   heading=bearing(from,end)+.29;
   const d=dist(from,end);
   aim=between(from,end,conceded?.78+.15*smooth(k):.2+.58*smooth((k-.15)/.85));
   back=3.55+.22*d;eye=2.46+.11*d;
 }else if(close&&other){
   // Frame both original tiles through the whole lunge, including recovery.
   const a=m.units[mark.id],b=m.units[other.id],d=dist(a,b);
   const dir=bearing(a,b);
   const axis=dir+(Math.cos(heading-dir)<0?pi:0);
   const angle=clamp(1.55-.205*d,.84-.29*thin,1.27);
   heading=axis+Math.sign(delta(heading-axis)||1)*angle;
   const middle=between(a,b,Math.cos(heading-dir)<0?.56:.44);
   aim=between(middle,between(mark,other,.5),.45);
   back=(3+.75*d)*Math.max(1,.55*view.h/view.w);eye=2.5+.3*d;
 }else if(e.type==='move'){
   const ahead=e.next||e.to;
   aim=between(mark,ahead,.15);
 }
 const c=view.track;
 const flight=launch||conceded;
 if(!c||c.id!==mark.id||c.launch!==flight||c.close!==close||dist(c,aim)>2.6){
   view.track={id:mark.id,x:aim.x,z:aim.z,back,eye,launch:flight,close};
 }else{
   const f=1-Math.exp(-.022*dt);
   c.x=mix(c.x,aim.x,f);c.z=mix(c.z,aim.z,f);
   c.back=mix(c.back,back,f);c.eye=mix(c.eye,eye,f);
 }
 const t=view.track;
 camera.position.set(t.x-Math.sin(heading)*t.back,t.eye,t.z-Math.cos(heading)*t.back);
 camera.lookAt(t.x,.7,t.z);
 camera.fov=45+thin*16;
 const subjects=[mark];
 if(other)subjects.push(other);
 if(flight||m.owner===mark.id||m.owner===other?.id)subjects.push(ball);
 return {mark,other,subjects};
}
function onBoot(p,run=0){
 const lateral=.36-.21*run,forward=.29+.24*run;
 return {x:p.x-Math.cos(p.face)*lateral+Math.sin(p.face)*forward,
    z:p.z+Math.sin(p.face)*lateral+Math.cos(p.face)*forward,y:.18+.06*run,rot:0};
}
// Body motion is decorative. The rules still resolve on exact squares.
function sprint(view,p,e,k){
 if(view.lastStep!==e){
   const prev=view.lastStep;
   view.turnFrom=prev?.id===e.id&&dist(prev.to,e.from)<.02?view.lastHeading:e.fromFace??p.face;
   view.lastStep=e;
 }
 const direction=bearing(e.from,e.to),next=e.next?bearing(e.to,e.next):direction;
 const pivot=delta(direction-view.turnFrom),corner=delta(next-direction);
 const progress=k-.026*Math.sin(2*pi*k);
 Object.assign(p,between(e.from,e.to,progress));
 p.face=direction-pivot*(1-smooth(k*2.35))+corner*.37*smooth((k-.65)/.35);
 view.lastHeading=p.face;
 const beat=2*pi*progress;
 p.run=1;p.gait=(beat-p.model*.67)/12;
 p.y=.052*Math.pow(Math.sin(beat),2);
 p.lean=.11+.064*Math.sin(pi*k);
 p.bank=clamp(-.19*pivot*(1-k)-.15*corner*k,-.23,.23);
}
function challenge(players,e,k){
 const defender=players[e.id],rival=players[e.type==='guard'||e.type==='evade'?e.enemy:e.from];
 if(!defender||!rival||defender===rival)return;
 const d=dist(defender,rival);
 const evade=e.type==='evade';
 if(d>4.45&&e.type==='take')return;
 const winner=evade?rival:defender,loser=evade?defender:rival;
 const angle=bearing(winner,loser),dx=Math.sin(angle),dz=Math.cos(angle);
 const lunging=smooth((k-.08)/.32)*(1-smooth((k-.45)/.55));
 const hit=Math.sin(pi*clamp((k-.35)/.65,0,1));
 const reach=lunging*Math.max(.24,d-.76);
 winner.face+=delta(angle-winner.face)*smooth(4*k)*(1-smooth((k-.7)/.3));
 winner.x+=dx*reach;winner.z+=dz*reach;
 winner.lean=.34*lunging;winner.bank=-.24*lunging;winner.kick=.86*lunging;
 if(d>1.5){winner.run=4*lunging*(1-lunging);winner.gait=k*.91}
 if(evade){
   winner.hit=hit;loser.x+=.23*dz*hit;loser.z-=.23*dx*hit;
   loser.bank=.32*hit;loser.y=.135*hit;
 }else{
   loser.hit=hit;loser.x+=dx*.19*hit;loser.z+=dz*.19*hit;
   loser.bank=.27*hit;loser.y=.087*hit;
 }
 return between(winner,loser,.55);
}
function texture(canvas){
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function marker(shadow=false){
 const c=document.createElement('canvas');c.width=c.height=192;
 const a=c.getContext('2d');
 if(shadow){
  const f=a.createRadialGradient(96,96,8,96,96,96);
  for(const [p,s] of [[0,.78],[.66,.48],[.97,0]])f.addColorStop(p,'rgba(3,15,41,'+s+')');
  a.fillStyle=f;a.fillRect(0,0,192,192);
 }else{
  a.shadowColor='#54ff95';a.shadowBlur=12;a.fillStyle='#113f4f';a.strokeStyle='#6dffb2';a.lineWidth=10;
  a.beginPath();a.roundRect(12,12,168,168,20);a.fill();a.stroke();
  a.fillStyle='#afff7b';a.beginPath();
  for(const p of [[98,34],[60,106],[92,106],[77,161],[137,79],[108,79],[129,34]])a.lineTo(...p);
  a.fill();
 }
 return new T.MeshBasicMaterial({map:texture(c),transparent:true,depthWrite:false});
}
function createGPU(canvas,context){
 const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:false});
 renderer.outputColorSpace=T.SRGBColorSpace;
 const scene=new T.Scene(),arena=buildArena(scene);
 const light=new T.DirectionalLight(0xffedd0,2),rim=new T.DirectionalLight(0xffeeee,1.5);
 light.position.set(-4,9,4);rim.position.set(3,4,-5);
 scene.add(light,rim,new T.HemisphereLight(0xfffaff,0x97aeff,2));
 const mesh=(g,m)=>{const o=new T.Mesh(g,m);scene.add(o);return o};
 const plane=new T.PlaneGeometry(1,1).rotateX(-pi/2),shadow=marker(true),battery=marker();
 const pads=Array.from({length:16},()=>mesh(plane,battery));
 const group=Array.from({length:20},(_,id)=>{
   const o=id===19?makeBall():makeUnit(id);
   scene.add(o);const floor=mesh(plane,shadow);floor.scale.setScalar(id===19?.51:.96);
   return {o,floor};
 });
 const panels=[0,1,2].map(i=>{
   const face=new T.MeshLambertMaterial({map:texture(panel(i))});
   const lid=new T.MeshLambertMaterial({map:texture(panel(i,true))});
   return [face,face,lid,lid,face,face];
 });
 const bands=[0,1,2].map(i=>{
   const material=new T.MeshBasicMaterial({map:texture(marking(i)),transparent:true,depthWrite:false});
   const o=new T.InstancedMesh(plane,material,256);
   o.frustumCulled=false;o.renderOrder=3;scene.add(o);return o;
 });
 const stamp=new T.Matrix4().makeScale(.925,1,.925);
 const cube=new T.BoxGeometry(.96,1,.96),blocks=[];
 return ({camera,w,h,dpr,time,walls,pads:pickups,players,ball,tiles})=>{
   let W=Math.round(w*dpr),H=Math.round(h*dpr);
   if(canvas.width!==W||canvas.height!==H)renderer.setSize(W,H,false);
   arena(time);
   for(const {o,floor} of group)o.visible=floor.visible=false;
   for(const p of [...players,...(ball?[{...ball,id:31,model:19}]:[])]){
     const {o,floor}=group[p.model];
     o.visible=floor.visible=true;
     o.position.set(p.x,p.y||0,p.z);floor.position.set(p.x,.013,p.z);
     if(p.id===31){
       const angle=p.rot||0,axis=p.axis??0;
       o.rotation.set(angle,axis,0,'YXZ');floor.scale.setScalar(.52-clamp(p.y*.14,0,.25));
     }else {
       o.rotation.set(p.lean||0,p.face,p.bank||0,'YXZ');
       o.userData.animate(p.gait??time,p.run,p.kick,p.hit);
     }
   }
   pads.forEach((o,i)=>{const p=pickups[i];o.visible=!!p;if(p){o.position.set(p.x,.01,p.z);o.scale.setScalar(.92+.047*Math.sin(5*time))}});
   blocks.forEach(b=>b.visible=b.shade.visible=false);
   walls.forEach((p,i)=>{
     let b=blocks[i];
     if(!b){b=blocks[i]=mesh(cube,panels[p.type]);b.shade=mesh(plane,new T.MeshBasicMaterial({color:0x0b2147,transparent:true,opacity:.29,depthWrite:false}))}
     b.visible=b.shade.visible=true;b.position.set(p.x,p.h/2,p.z);b.scale.y=p.h;b.material=panels[p.type];
     b.shade.position.set(p.x+.08,.006,p.z-.15);b.shade.scale.set(1.16,1,1.28);
   });
   for(const o of bands)o.count=0;
   for(const q of tiles){
     const o=bands[q.level];o.setMatrixAt(o.count++,stamp.setPosition(q.x,.019,q.z));
   }
   for(const o of bands)if(o.count)o.instanceMatrix.needsUpdate=true;
   renderer.render(scene,camera);
 };
}
export class Stadium{
 constructor(canvas,overlay){
  this.canvas=canvas;this.overlay=overlay;this.ctx=overlay.getContext('2d');this.camera=new T.PerspectiveCamera(50,1,.035,180);
  this.ray=new T.Raycaster();this.ground=new T.Plane(new V(0,1,0),0);
  const attrs={antialias:true,alpha:false,powerPreference:'high-performance'};
  const gl=canvas.getContext('webgl2',attrs)||canvas.getContext('webgl',attrs);
  if(gl)this.render=createGPU(canvas,gl);
  else import('./cpu.js?v=12').then(({createCPU})=>this.render=createCPU(canvas));
  this.gpu=!!gl;
 }
 resize(){
  const {canvas,overlay}=this;
  const w=this.w=canvas.clientWidth,h=this.h=canvas.clientHeight;
  const d=this.dpr=clamp(Math.min(devicePixelRatio||1,Math.sqrt(1450000/(w*h))),.75,2);
  for(const c of [overlay,...(this.gpu?[]:[canvas])]){
    c.width=Math.round(w*d);c.height=Math.round(h*d);
  }
  this.ctx.setTransform(d,0,0,d,0,0);
 }
 project(x,y,z){
   const v=new V(x,y,z).applyMatrix4(this.camera.matrixWorldInverse),d=-v.z;
   v.applyMatrix4(this.camera.projectionMatrix);
   return {x:(1+v.x)*this.w/2,y:(1-v.y)*this.h/2,d};
 }
 floor(x,y){
   this.ray.setFromCamera({x:x*2/this.w-1,y:1-y*2/this.h},this.camera);
   const p=this.ray.ray.intersectPlane(this.ground,new V());
   return p?{x:Math.round(p.x),z:Math.round(p.z)}:null;
 }
 draw(m,state,now){
  const {camera,w,h,dpr}=this,time=now*.001;
  const {mode,tr,event:e,progress:k,tilt}=state;
  const launch=e?.type==='redPass'||e?.type==='redShot';
  const travel=e?.type==='move',kicking=e?.type==='kick'||launch,challenged=!!state.duel;
  const watching=launch||e?.type==='conceded'||(m.phase==='red'&&e&&e.type!=='turn');
  const moving=mode==='move'&&m.phase==='blue';
  const dt=Math.max(1,now-(this.lastDraw??now-40));
  if(!travel)this.lastStep=null;
  this.highlight=null;this.impact=null;
  let players=[...m.units,{x:m.keeper,z:-.02,id:30,model:14,face:0}].map(q=>{
    const p={...q,model:q.model??(q.id<14?q.id:q.id+1),y:0,run:0,kick:0,hit:q.stopped?.65:0};
    if(e?.id===p.id&&travel){
      if(watching)sprint(this,p,e,k);
      else {p.run=1;p.x=mix(e.from.x,e.to.x,k);p.z=mix(e.from.z,e.to.z,k)}
    }
    if(kicking&&p.id===e.from)p.kick=Math.sin(pi*clamp(k*2.4,0,1));
    if(p.id===e?.enemy&&(e.type==='guard'||e.type==='evade'))p.hit=Math.sin(k*pi);
    return p;
  });
  const a=players[m.selected],hold=players[m.owner];
  if(tr)a.face=bearing(a,tr.end);
  if(e?.type==='guard'||e?.type==='evade'||e?.type==='take'&&['counter','steal','press'].includes(e.why)){
    this.impact=challenge(players,e,k);
  }
  if(launch)players[e.from].face=bearing(players[e.from],e.end);
  const touches=hold.run?Math.sin(pi*k)**2:0;
  let ball=onBoot(hold,touches);
  if(hold.run){ball.rot=k*2*pi;ball.axis=hold.face}
  if(e?.type==='take'&&players[e.from]&&this.impact){
    const f=smooth((k-.34)/.43);
    ball=between(onBoot(players[e.from]),ball,f);ball.y+=.16*Math.sin(pi*f);ball.rot=6*f;
  }
  if(e?.type==='take'&&e.why==='guard'&&players[e.from]){
    const f=smooth(k/.73);
    ball=between(onBoot(players[e.from]),ball,f);ball.y+=.26*Math.sin(pi*f);ball.rot=8*f;
  }
  let shot=tr?.shot,focus=tr?.end;
  this.origin={...ball};
  if(kicking){
    shot=e.shot;focus=e.end;
    const t=clamp((k-.13)/.87,0,1)*(e.at??e.points.length-1);
    const p=e.points[Math.floor(t)],q=e.points[Math.ceil(t)];
    const f=1-Math.pow(1-clamp(t/16,0,1),2);
    ball={x:mix(ball.x,mix(p.x,q.x,t%1),f),y:mix(p.y,q.y,t%1),z:mix(ball.z,mix(p.z,q.z,t%1),f),rot:-t*.42};
    if(launch){
      ball.axis=players[e.from].face;ball.rot=t*.49;
      const receiver=players[e.to];
      if(receiver&&k>.48){
        receiver.face+=delta(bearing(receiver,players[e.from])-receiver.face)*smooth((k-.48)/.32);
        receiver.kick=.37*smooth((k-.8)/.2);
      }
    }else if(e.shot&&k>.56){
      const g=players.at(-1),dx=clamp(e.end.x-g.x,-e.keeperWidth,e.keeperWidth);
      g.x+=dx*(k-.56)/.44;g.hit=.6;g.y=.12*Math.sin((k-.56)*7);
    }
  }
  if(challenged)focus=players[e.enemy];
  if(e?.type==='guard'||e?.type==='evade')focus=players[e.enemy];
  if(e?.type==='goal'){ball={...state.lastBall,rot:0};focus=ball;shot=true}
  if(e?.type==='conceded'&&state.lastBall){
    // The ball hits the net, falls and bounces once.
    const t=clamp(k/.58,0,1);
    ball={...state.lastBall,rot:9*k,
       z:state.lastBall.z+.51*Math.min(1,k/.13)-.3*smooth((k-.13)/.87),
       y:mix(state.lastBall.y,.18,t*t)+.16*Math.sin(pi*clamp((k-.58)/.42,0,1))};
  }
  if(e?.type==='redShot'||e?.type==='conceded'){
    const keeper=players.find(p=>p.role==='GK');
    const end=e.end||state.lastBall||ball;
    if(keeper&&!keeper.stopped&&dist(keeper,end)<3.2){
      const side=Math.sign(end.x-keeper.x)||1;
      const leap=e.shot?smooth((k-.54)/.46):1-smooth(k/.88);
      keeper.face+=delta(pi-keeper.face)*leap;
      keeper.x+=side*.27*leap;keeper.y=.21*leap;
      keeper.hit=.25*leap;keeper.bank=side*.57*leap;
    }
  }
  const aspect=w/h,thin=clamp((1.4-aspect)/.86,0,1);
  if(shot)focus={x:0,z:-.58};
  const ang=focus?bearing(a,focus):a.face;
  const target={
    back:moving?3.05:focus&&!shot?2.16:1.89-thin*.35,
    eye:moving?2.97:focus&&!shot?1.74:1.26,
    pitch:(moving?33:focus&&!shot?17:9)*pi/180+(focus?0:tilt),
    fov:(moving?58:shot?45:52)+thin*(moving?20:25),
    side:moving?.18:mix(.91,.53,thin),
  };
  const c=this.last||target,t=clamp(dt*.015,.09,1);
  for(const key in target)c[key]=mix(c[key],target[key],t);
  this.last=c;this.lastDraw=now;
  const sn=Math.sin(ang),cs=Math.cos(ang),offset=c.side*clamp(aspect/1.8,.77,1.18);
  camera.position.set(a.x-sn*c.back-cs*offset,c.eye,a.z-cs*c.back+sn*offset);
  const look=ang+Math.atan2(offset,c.back+(focus?dist(a,focus):4.6));
  camera.rotation.set(-c.pitch,look-pi,0,'YXZ');
  camera.fov=c.fov;
  if(watching)this.highlight=follow(this,m,e,players,ball,k,thin,dt);
  else this.track=null;
  camera.aspect=aspect;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  // Cut only the foreground cover intersecting the camera boom or the athlete.
  const subjects=this.highlight?.subjects||[a];
  const walls=m.walls.filter(b=>{
    for(const who of subjects)for(let i=0;i<=12;i++){
      const f=i/12;
      if(Math.abs(mix(camera.position.x,who.x,f)-b.x)<.69&&Math.abs(mix(camera.position.z,who.z,f)-b.z)<.69&&mix(camera.position.y,who.y+.37,f)<b.h+.25)return false;
    }
    return true;
  });
  const eye={...a,face:ang};
  players=players.filter(p=>{
    if(watching)return dist(camera.position,p)>1.12||subjects.includes(p);
    if(p===a||challenged&&p.id===e.enemy)return true;
    const front=(p.x-a.x)*sn+(p.z-a.z)*cs;
    if(front<-.53&&dist(p,a)<c.back+.8)return false;
    return p.id<11||p.id===30||m.sees(eye,p);
  });
  if(!players.some(q=>q.id===m.owner)&&!kicking)ball=null;
  if(kicking)state.lastBall=ball;
  let tiles=[];
  if(moving&&!state.busy){
    if(this.paths!==state.paths||this.goal!==state.dest){
      this.paths=state.paths;this.goal=state.dest;
      this.tiles=[...state.paths.values()].filter(q=>q.steps.length&&!m.blocked(a,q,true))
        .map(q=>({x:q.x,z:q.z,level:q===state.dest?2:m.threat(q)?1:0}));
    }
    tiles=this.tiles;
  }
  this.render?.({camera,w,h,dpr,time,walls,pads:m.pads,players,ball,active:a.id,tiles});
  this.ctx.clearRect(0,0,w,h);this.players=players;this.ang=ang;this.ball=ball;
  drawHUD(this,m,state,now);
 }
}
