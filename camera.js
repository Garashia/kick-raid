import * as T from './three.module.min.js';
import {buildArena} from './arena.js';
import {makeUnit,makeBall} from './units.js';
import {panel,marking} from './panels.js';
import {pi,clamp,dist,delta,bearing,key} from './game.js';
import {drawHUD} from './hud.js';
const mix=(a,b,k)=>a+(b-a)*k;
const V=T.Vector3;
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
     if(p.id===31){o.rotation.set(p.rot||0,p.rot*.2,0);floor.scale.setScalar(.52-clamp(p.y*.14,0,.25))}
     else {o.rotation.y=p.face;o.userData.animate(time,p.run,p.kick,p.hit)}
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
  else import('./cpu.js').then(({createCPU})=>this.render=createCPU(canvas));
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
  const travel=e?.type==='move',kicking=e?.type==='kick',challenged=!!state.duel;
  const u=m.active,overwatch=m.phase==='red',moving=mode==='move'&&!overwatch;
  let players=[...m.units,{x:m.keeper,z:-.02,id:30,model:14,face:0}].map(q=>{
    const p={...q,model:q.model??(q.id<14?q.id:q.id+1),y:0,run:0,kick:0,hit:q.stopped?.65:0};
    if(e?.id===p.id&&travel){p.run=1;p.x=mix(e.from.x,e.to.x,k);p.z=mix(e.from.z,e.to.z,k)}
    if(kicking&&p.id===e.from)p.kick=Math.sin(pi*clamp(k*2.4,0,1));
    if(p.id===e?.enemy&&(e.type==='guard'||e.type==='evade'))p.hit=Math.sin(k*pi);
    return p;
  });
  const a=players[m.selected],hold=players[m.owner];
  if(tr)a.face=bearing(a,tr.end);
  let ball={x:hold.x-Math.cos(hold.face)*.36+Math.sin(hold.face)*.29,z:hold.z+Math.sin(hold.face)*.36+Math.cos(hold.face)*.29,y:.18,rot:hold.run*k*5};
  let shot=tr?.shot,focus=tr?.end;
  this.origin={...ball};
  if(kicking){
    shot=e.shot;focus=e.end;
    const t=clamp((k-.13)/.87,0,1)*(e.at??64);
    const p=e.points[Math.floor(t)],q=e.points[Math.ceil(t)];
    const f=1-Math.pow(1-clamp(t/16,0,1),2);
    ball={x:mix(ball.x,mix(p.x,q.x,t%1),f),y:mix(p.y,q.y,t%1),z:mix(ball.z,mix(p.z,q.z,t%1),f),rot:-t*.42};
    if(e.shot&&k>.56){
      const g=players.at(-1),dx=clamp(e.end.x-g.x,-e.keeperWidth,e.keeperWidth);
      g.x+=dx*(k-.56)/.44;g.hit=.6;g.y=.12*Math.sin((k-.56)*7);
    }
  }
  if(challenged)focus=players[e.enemy];
  if(e?.type==='guard'||e?.type==='evade')focus=players[e.enemy];
  if(e?.type==='goal'){ball={...state.lastBall,rot:0};focus=ball;shot=true}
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
  const c=this.last||target,t=clamp((now-(this.lastDraw??now-40))*.015,.09,1);
  for(const key in target)c[key]=mix(c[key],target[key],t);
  this.last=c;this.lastDraw=now;
  const sn=Math.sin(ang),cs=Math.cos(ang),offset=c.side*clamp(aspect/1.8,.77,1.18);
  camera.position.set(a.x-sn*c.back-cs*offset,c.eye,a.z-cs*c.back+sn*offset);
  const look=ang+Math.atan2(offset,c.back+(focus?dist(a,focus):4.6));
  camera.rotation.set(-c.pitch,look-pi,0,'YXZ');
  camera.fov=c.fov;camera.aspect=aspect;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  // Cut only the foreground cover intersecting the camera boom or the athlete.
  const walls=m.walls.filter(b=>{
    for(let i=0;i<=12;i++){
      let f=i/12;if(Math.abs(mix(camera.position.x,a.x,f)-b.x)<.69&&Math.abs(mix(camera.position.z,a.z,f)-b.z)<.69&&mix(c.eye,.37,f)<b.h+.25)return false;
    }
    return true;
  });
  const eye={...a,face:ang};
  players=players.filter(p=>{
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
