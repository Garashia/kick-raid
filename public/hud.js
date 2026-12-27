import {key,pi,delta,clamp,bearing} from './game.js';
const yellow='#ffdf45',red='#ff475b',cyan='#5bfbff',ink='#08162c';
const face='"BL", Impact, sans-serif';
export function drawHUD(v,m,s,now){
 const {ctx:c,w,h,players,ang}=v,a=m.active,time=now*.001;
 const unit=clamp(Math.min(h/515,w/690),.78,1.22),size=Math.round(19*unit);
 const P=(p,y=p.y)=>v.project(p.x,y,p.z);
 const onscreen=(p,pad=0)=>p.d>.15&&p.x>pad&&p.x<w-pad&&p.y>pad&&p.y<h-pad;
 const line=(pts,color,width=2,fill=false,close=false)=>{
   c.beginPath();for(const p of pts)c.lineTo(p.x,p.y);
   if(close)c.closePath();
   if(fill){c.fillStyle=fill;c.fill()}
   if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke()}
 };
 const dot=(p,r,color,sw=0,sc=ink)=>{
   c.beginPath();c.arc(p.x,p.y,r,0,pi*2);
   if(color){c.fillStyle=color;c.fill()}if(sw){c.lineWidth=sw;c.strokeStyle=sc;c.stroke()}
 };
 const txt=(p,label,color,font)=>{
   c.font=font;c.fillStyle=color;c.fillText(label,p.x,p.y);
 };
 const tag=(p,label,col,wide=0)=>{
   const ht=size+4,bw=Math.max(size*1.8,wide);
   c.save();c.translate(p.x,p.y);c.transform(1,0,-.12,1,0,0);
   c.fillStyle=ink;c.fillRect(-bw/2-2,-ht/2-2,bw+4,ht+5);
   c.fillStyle=col;c.fillRect(-bw/2,-ht/2,bw,ht);
   txt({x:0,y:0},label,col===red?'white':ink,size+'px '+face);
   c.restore();
 };
 const aim=(p,r,col)=>{
   c.save();c.translate(p.x,p.y);
   for(let i=0;i<4;i++){
     const pts=[{x:-r,y:-r*.4},{x:-r,y:-r},{x:-r*.42,y:-r}];
     line(pts,ink,5);line(pts,col,2.5);c.rotate(pi/2);
   }
   c.restore();
 };
 c.lineJoin='round';c.lineCap='round';c.textAlign='center';c.textBaseline='middle';
 const moving=s.mode==='move'&&!s.busy;
 v.targets=[];
 if(moving){
   if(s.dest){
     let pts=[a,...s.dest.steps].map(p=>P(p,.046)).filter(p=>p.d>.15);
     c.setLineDash([5,9]);line(pts,yellow,4);c.setLineDash([]);
   }
 }
 const edges=new Set();
 for(const p of players){
   if(p.id===a.id||p.id===30)continue;
   const pt=P(p,1.25),body=P(p,.61),ally=p.id<11;
   if(pt.d<=.15||pt.d>12&&!s.tr)continue;
   if(ally&&m.blocked(a,p,true)&&s.target!==p.id)continue;
   if(ally&&!s.busy&&s.mode==='look'&&pt.d<6&&Math.abs(delta(ang-bearing(a,p)))<1.42&&(body.x<0||body.x>w)){
     const left=body.x<0;
     if(!edges.has(left)){
       edges.add(left);const box={x:left?27:w-27,y:clamp(pt.y,h*.32,h*.65)};
       tag(box,left?'◂ '+p.num:p.num+' ▸',cyan,42);
       v.targets.push({id:p.id,x:box.x,y:box.y,r:29});
     }
     continue;
   }
   if(onscreen(body))v.targets.push({id:p.id,x:body.x,y:body.y,r:clamp(Math.abs(pt.y-body.y)*.86,27,92)});
   if(!onscreen(pt,18)||s.duel||s.event?.type==='kick')continue;
   if(s.tr&&s.tr.to!==p.id&&p.id!==s.tr.interceptor)continue;
   if(s.tr&&s.tr.to===p.id)aim(body,clamp((body.y-pt.y)*.8,23,60),s.tr.error?red:yellow);
   const label=p.stopped?'×':p.fired?'–':(ally?'#':'! ')+p.num;
   tag(pt,label,ally?cyan:p.fired||p.stopped?'#abbad1':red,size*1.92);
   if(ally)v.targets.push({id:p.id,x:pt.x,y:pt.y,r:25});
 }
 if(s.tr||s.event?.type==='kick'){
   const tr=s.tr||s.event,hit=tr.at??64;
   const pts=tr.points.slice(0,hit+1).map((p,i)=>{
     const f=Math.pow(Math.max(0,1-i/16),2);
     return P({x:p.x+(v.origin.x-p.x)*f,z:p.z+(v.origin.z-p.z)*f,y:p.y});
   }).filter(p=>p.d>.1);
   const color=tr.block?red:tr.error?'#b4cae9':yellow;
   if(pts.length>1){
     line(pts,ink,6*unit);line(pts,color,3.7*unit);
     for(let i=1;i<pts.length;i+=4)dot(pts[i],2.25*unit,'white');
     if(tr.block){const p=pts.at(-1);dot(p,14,red,2);txt(p,'×','white','900 21px sans-serif')}
   }
   if(tr.shot&&s.tr){
     let left=P({x:m.keeper-tr.keeperWidth,z:-.02},.02),right=P({x:m.keeper+tr.keeperWidth,z:-.02},.02);
     line([left,right],red,6);
     const p=P(tr.end);aim(p,17*unit,color);
     dot(p,3,color,1);
   }
 }else if(!s.busy&&s.mode==='look'){
   const p={x:w*.5,y:h*.491};
   aim(p,16*unit,'white');dot(p,2.7,yellow,1.5);
 }
 if(s.duel){
   const d=s.duel,p=players.find(p=>p.id===d.id);
   const pos=p?P(p,.63):{x:w/2,y:h/2};
   d.x=clamp(pos.x,56,w-56);d.y=clamp(pos.y,h*.35,h*.72);
   d.r=clamp(w*.095,39,53);
   const left=clamp(1-(now-d.start)/d.len,0,1);
   dot(d,d.r+12+4*Math.sin(time*13),'#ff17364f');dot(d,d.r,red,4);
   c.beginPath();c.arc(d.x,d.y,d.r,-pi*.5,2*pi*left-pi*.5);c.strokeStyle=yellow;c.lineWidth=6;c.stroke();
   txt(d,'TAP!','white','italic 31px '+face);
 }
 const e=s.event;
 if(e&&['goal','guard','evade','skill','take','battery','stop'].includes(e.type)){
   const pt=P(players.find(p=>p.id===e.id)||a,.78);
   if(e.type==='goal'){pt.x=w*.5;pt.y=h*.4}
   const r=e.type==='goal'?Math.max(w,h):Math.min(w,h)*.38;
   c.save();c.translate(pt.x,pt.y);
   for(let i=0;i<(e.type==='goal'?84:30);i++){
     const k=s.progress,dx=(.18+.81*(i*7%17)/17)*r;
     c.save();c.rotate(i*2.4);c.translate(dx*k,0);
     c.fillStyle=[yellow,cyan,'#fff',red][i%4];c.globalAlpha=1-k*k;
     c.fillRect(0,-3,9+14*(1-k),5);c.restore();
   }
   c.restore();
 }
}
