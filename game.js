// BREAKLINE. Distances are in grid cells. Only this module resolves match rules.
export const pi=Math.PI, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const point=(x,z)=>({x,z}), key=p=>p.x+','+p.z;
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const bearing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
export const delta=a=>Math.atan2(Math.sin(a),Math.cos(a));
const angle=(u,p)=>Math.abs(delta(bearing(u,p)-u.face));
export const gears=[
 {name:'標準',max:0,regen:0,desc:'標準の容量と回復量'},
 {name:'蓄電',max:2,regen:-1,desc:'最大＋2・毎ターン回復−1'},
 {name:'速充',max:-1,regen:1,desc:'最大−1・毎ターン回復＋1'}
];
export const BLUE_COUNT=11;
const techniques=[
 {skill:'ブレイカー',desc:'このターン、シュートの射程＋2。キーパーの守備幅を半減。'},
 {skill:'すり抜け',desc:'このターン、移動中の敵の迎撃を受けない。'},
 {skill:'衝撃波',desc:'周囲3マスの敵を次の相手ターン終了まで止め、木箱を壊す。'}
];
function player(name,role,num,max,regen,range,ability){
 return {name,role,num,max,regen,range,ability,...techniques[ability]};
}
export const roster=[
 player('エース','FW',10,6,4,2.3,0),
 player('ツバサ','WG',7,7,5,2.3,1),
 player('バン','DF',4,6,4,3.4,2),
 player('ハヤテ','CF',9,7,4,2.1,0),
 player('ルイ','RW',11,8,4,2.2,1),
 player('ソラ','CM',8,6,5,2.8,1),
 player('レン','DM',6,6,4,3.1,2),
 player('ゴウ','CB',5,5,4,3.6,2),
 player('カイ','LB',3,7,4,3,1),
 player('リク','RB',2,7,4,3,1),
 player('マモル','GK',1,5,4,3.8,2),
 {name:'ハウンド',num:9,range:2.35,steps:3},
 {name:'バルク',num:5,range:2.6,steps:2},
 {name:'ホーク',num:8,range:3.25,steps:2},
 {name:'ゲイル',num:7,range:2.4,steps:3},
 {name:'ロック',num:6,range:2.8,steps:2},
 {name:'クロウ',num:4,range:3.1,steps:2},
 {name:'ラッシュ',num:11,range:2.25,steps:3}
].map((profile,id)=>({...profile,model:id<14?id:id+1}));
export const cards=[
 {name:'フェイント',cost:1,wait:1,desc:'GKを片側に誘う。次にボールを動かすまで有効。'},
 {name:'チャージ',cost:0,wait:2,desc:'選択選手のエネルギーを3回復。'},
 {name:'スイープ',cost:2,wait:2,desc:'正面4マス以内の見えている敵をこのターン迎撃不能に。'},
 {name:'リターン',cost:1,wait:1,desc:'次のパス後に、出した選手が中央の空きへ最大2歩走る。移動費ゼロ。'},
 {name:'ハイプレス',cost:1,wait:2,desc:'次の相手ターン中、味方全員の迎撃射程を2マス延長。'},
 {name:'スイッチ',cost:1,wait:1,desc:'選択中の選手を除く味方全員がエネルギーを2回復。'}
];
// Horizontal cover is split into short runs. There is always a second route
// around a barricade, even when the team's shockwave has already been spent.
const row=(z,left,right,type=1)=>Array.from({length:right-left+1},(_,i)=>[left+i,z,type]);
const rear=[...row(14,-7,-5),...row(14,4,6,0),...row(19,-4,-2,0),...row(19,2,4)];
const support=[[-5,11],[6,11],[1,13],[-2,16],[2,18],[-6,17],[6,17],[0,23]];
export const chapters=[
 {name:'壁の向こうへ',limit:4,par:2,tip:'左の7番へロブを通す。受けたら動く前にシュートを狙おう。',
  blue:[[0,8],[-2,6],[2,7],...support],red:[[0,4],[-7,5],[7,5],[-7,11]],gk:.62,
  blocks:[[-1,7,0],[1,5,1],[1,4,1],[3,3,2],[-4,3,2],[-3,7,1],[-3,8,1],[3,7,1],[3,8,1],[-3,4,1],
    ...row(7,-6,-5),...row(8,5,7,0),...rear],pads:[[-3,5],[2,4],[-5,16],[5,13]]},
 {name:'死角の番人',limit:5,par:2,tip:'中央の高い壁はロブでも越せない。味方に切り替えて両側を調べよう。',
  blue:[[0,10],[-3,8],[2,9],...support],red:[[1,5],[-2,4],[-7,6],[7,7]],gk:-.5,
  blocks:[...row(7,-1,1),[2,6,0],[-3,5,2],[-2,2,0],[3,3,1],...row(9,-7,-5),...row(8,4,6,2),...rear],
  pads:[[3,7],[-4,6],[6,12],[-3,15]]},
 {name:'誘い出せ',limit:5,par:2,tip:'赤い範囲を先に味方が通れば、同じ番人はこのターン中に再び迎撃できない。',
  blue:[[-2,11],[0,9],[3,10],[-6,11],[6,12],[1,14],[-1,17],[2,18],[-6,17],[6,17],[0,23]],
  red:[[-3,6],[2,5],[0,4],[-7,8],[7,8]],gk:-.3,
  blocks:[...row(8,-2,-1),...row(8,1,2),[-1,5,0],[1,5,0],[-2,3,1],[2,3,2],...row(6,-7,-5),
    ...row(6,4,6,0),...row(10,-5,-4,2),...row(11,4,6),...rear],pads:[[0,6],[4,7],[-4,12],[2,16]]},
 {name:'奪い返す一歩',limit:6,par:3,tip:'4番を相手に向けて待ち伏せ。奪ったら中盤の8番へロブでつなごう。背後の自陣ゴールも忘れずに。',
  blue:[[0,9],[-3,8],[2,20],[-5,10],[5,10],[0,14],[-3,17],[-4,20],[-7,18],[7,18],[0,23]],
  red:[[2,17],[0,4],[-2,5],[-6,14],[6,13]],owner:11,gk:.15,
  blocks:[[1,8,1],[-2,7,2],[0,6,0],[1,6,1],[2,5,1],[3,5,1],[-1,3,2],[-3,3,1],...row(8,4,6,0),
    ...row(11,-7,-4),...row(12,2,5,2),...row(16,-4,-2),...row(18,4,6,0),...row(21,-6,-4)],
  pads:[[4,6],[-4,4],[1,12],[-5,17],[4,20]]},
 {name:'鋼鉄の回廊',limit:6,par:3,tip:'6番から10番へ。4番が木箱の手前で衝撃波を使ったら、7番を中央の補給地点に走らせよう。',
  blue:[[0,11],[3,10],[-2,10],[-6,12],[6,12],[3,14],[0,17],[-2,19],[-6,17],[6,18],[0,23]],
  red:[[-2,6],[0,6],[3,5],[-7,10],[7,10],[-4,14]],owner:6,gk:0,
  blocks:[[-3,8,1],[-2,8,2],...row(8,-1,2),[2,9,1],[2,6,1],[1,6,2],[-1,5,1],[-1,4,1],[1,3,0],[3,3,2],
    ...row(6,-7,-5,0),...row(8,5,7),...row(13,-6,-2),...row(13,4,7,0),...row(16,2,4),...row(19,1,3,2)],
  pads:[[-3,6],[0,7],[4,5],[5,15],[-1,12]]},
 {name:'雲上の決勝戦',limit:7,par:4,tip:'1番から6番へ。低い壁を越えて10番につなごう。左の補給地点では中央からのプレスに備えよう。',
  blue:[[0,12],[-3,10],[3,10],[-6,12],[6,12],[-2,16],[1,18],[-3,20],[-6,18],[6,19],[0,23]],
  red:[[0,7],[3,5],[-2,5],[-7,11],[7,10],[-6,16],[5,16]],owner:10,gk:0,
  blocks:[[-1,10,1],[1,10,1],[-3,8,0],...row(8,-2,0),[2,8,0],[-3,6,1],[3,6,1],[0,5,1],[-1,3,1],[1,3,1],[-3,2,2],[3,2,2],
    ...row(8,-8,-6),...row(8,5,7),...row(13,-6,-4,2),...row(13,3,6),...row(15,-1,1,0),
    ...row(18,-5,-3),...row(18,3,5),...row(21,-6,-4,0),...row(21,3,6,2)],
  pads:[[-4,7],[4,7],[0,4],[2,14],[-3,17],[2,20]]}
];
const dirs=[[0,-1],[1,0],[-1,0],[0,1]];
export const inField=p=>p.x>=-8&&p.x<=8&&p.z>=0&&p.z<=24;
const occupied=(a,b)=>a.x===b.x&&a.z===b.z;
const height=[.62,2.35,1.04];
const inBlock=(p,b,pad=0)=>Math.abs(p.x-b.x)<.476+pad&&Math.abs(p.z-b.z)<.476+pad;
function build(id,xy,gear){
 const r=roster[id],g=gears[gear]||gears[0],max=(r.max||5)+g.max;
 return {...r,...point(...xy),id,max,ap:max,regen:(r.regen||4)+g.regen,face:id<BLUE_COUNT?pi:0,
   fired:false,stopped:false,spent:false,used:false,ghost:false,power:false,dodge:false};
}
export function arc(a,b,f,lift=0,bend=0){
 return {x:a.x+(b.x-a.x)*f+Math.sin(pi*f)*bend,
   z:a.z+(b.z-a.z)*f,y:.19+(b.y==null?0:b.y-.19)*f+4*lift*f*(1-f)};
}
export const isAlly=u=>u.id<BLUE_COUNT;
export class Game{
 constructor(stage=0,equipment=Array(BLUE_COUNT).fill(0),order=[0,1,2,3,4,5]){
   this.stage=stage;const s=this.spec=chapters[stage];
   this.units=[...s.blue,...s.red].map((p,i)=>build(i,p,equipment[i]));
   this.walls=s.blocks.map(([x,z,type])=>({x,z,type,h:height[type]}));
   this.pads=s.pads.map(([x,z])=>point(x,z));this.turn=1;this.owner=s.owner??0;
   this.selected=this.owner>=BLUE_COUNT?2:this.owner;this.keeper=s.gk;this.direct=-1;
   this.phase='blue';this.outcome='';this.history=[];this.deck=order.slice();
   this.cool=0;this.pair=false;this.press=false;this.runners=[];
   this.stats={passes:0,stops:0,evades:0,losses:0,charges:0,cards:0,goals:0,skills:0};
 }
 get active(){return this.units[this.selected]}
 get holder(){return this.units[this.owner]}
 get blues(){return this.units.slice(0,BLUE_COUNT)}
 get reds(){return this.units.slice(BLUE_COUNT)}
 get hand(){return this.deck.slice(0,3)}
 get controlling(){return this.owner<BLUE_COUNT}
 get stars(){return this.outcome==='goal'?1+(this.turn<=this.spec.par)+(this.stats.losses===0):0}
 wall(p){return this.walls.find(q=>occupied(p,q))}
 unit(p){return this.units.find(q=>occupied(p,q))}
 open(p){return inField(p)&&!this.wall(p)&&!this.unit(p)&&!(p.z===0&&Math.abs(p.x)<=1)}
 blocked(a,b,sight=false){
   const n=Math.ceil(dist(a,b)*12);
   for(let i=1;i<n;i++){
     const p=arc(a,b,i/n);
     if(this.walls.some(w=>(!sight||w.h>=.88)&&inBlock(p,w)))return true;
   }
   return false;
 }
 sees(u,p){
   return (dist(u,p)<=1.5||angle(u,p)<1.19)&&!this.blocked(u,p,true);
 }
 canReact(u,p){
   return !u.stopped&&!u.fired&&u.ap>=2&&dist(u,p)<=u.range+(isAlly(u)&&this.press?2:0)
     &&angle(u,p)<=.88&&!this.blocked(u,p);
 }
 threat(p,u=this.active,known=true){
   if(u.ghost)return null;
   return this.reds.find(r=>(!known||this.sees(u,r))&&this.canReact(r,p));
 }
 // Spend a square per step. Among equally short paths, prefer known safe lanes.
 paths(u=this.active,limit=u.ap){
   const list=new Map([[key(u),{...point(u.x,u.z),steps:[],risk:0}]]);
   if(u.stopped)return list;
   const queue=[list.get(key(u))];
   const known=isAlly(u)&&!u.ghost?this.reds.filter(r=>this.sees(u,r)):[];
   for(let i=0;i<queue.length;i++){
     const node=queue[i];
     if(node.steps.length>=limit)continue;
     for(const [dx,dz] of dirs){
       const q=point(node.x+dx,node.z+dz),old=list.get(key(q));
       if(old&&old.steps.length<=node.steps.length||!this.open(q))continue;
       const risk=node.risk+Number(known.some(r=>this.canReact(r,q)));
       if(old&&old.risk<=risk)continue;
       const next={...q,steps:node.steps.concat(q),risk};
       queue.push(next);list.set(key(q),next);
     }
   }
   return list;
 }
 choose(id){
   if(!this.units[id]||id>=BLUE_COUNT||this.phase!=='blue')return false;
   this.selected=id;return true;
 }
 // An off-ball runner keeps a compass heading after the next completed pass.
 // When the lane ends the runner turns towards goal or the free wing.
 orderRun(){
   const u=this.active;
   if(this.phase!=='blue'||!this.controlling||u===this.holder||u.stopped||!u.ap)return false;
   const i=this.runners.findIndex(q=>q.id===u.id);
   if(i>=0){this.runners.splice(i,1);return true}
   if(this.runners.length>=2)return false;
   const rad=Math.round(u.face/(pi/2))*pi/2;
   this.runners.push({id:u.id,dx:Math.round(Math.sin(rad)),dz:Math.round(Math.cos(rad))});
   return true;
 }
 *breakAway(){
   for(const order of this.runners.splice(0)){
     const q=this.units[order.id];
     if(q===this.holder||q.stopped||q.ap<1)continue;
     this.selected=q.id;
     let {dx,dz}=order;
     const used=new Set([key(q)]);
     for(let i=0;i<3&&q.ap>0&&!q.stopped;i++){
       const side=q.x>0?-1:1;
       const p=[[dx,dz],[0,-1],[side,0],[-side,0]]
         .map(([x,z])=>point(q.x+x,q.z+z)).find(p=>this.open(p)&&!used.has(key(p)));
       if(!p)break;
       if(!i)yield {type:'run',id:q.id};
       dx=p.x-q.x;dz=p.z-q.z;q.face=bearing(q,p);used.add(key(p));
       yield* this.step(q,p);
       this.commit();
     }
   }
 }
 turnFace(radians){if(!this.outcome&&this.phase==='blue')this.active.face=delta(radians)}
 commit(){this.history.length=0}
 undo(){
   if(this.phase!=='blue'||!this.history.length)return false;
   const {id,x,z,ap,face,gk,direct}=this.history.pop();
   this.selected=id;Object.assign(this.active,{x,z,ap,face});this.keeper=gk;this.direct=direct;return true;
 }
 *take(id,why){
   const from=this.owner;
   this.runners.length=0;
   if(this.controlling&&id>=BLUE_COUNT)this.stats.losses++;
   this.owner=id;this.direct=-1;this.commit();
   if(id<BLUE_COUNT)this.selected=id;
   yield {type:'take',id,why,from};
 }
 *step(u,p,free=false){
   if(!this.open(p)||u.stopped||(!free&&u.ap<1))return;
   const from=point(u.x,u.z);
   if(!free)this.history.push({id:u.id,...from,ap:u.ap,face:u.face,gk:this.keeper,direct:this.direct});
   if(this.owner===u.id){
     this.direct=-1;this.keeper=clamp(this.keeper+clamp(.54*p.x-this.keeper,-.37,.37),-.96,.96);
   }
   if(!free)u.ap--;
   u.x=p.x;u.z=p.z;
   yield {type:'move',id:u.id,from,to:point(u.x,u.z)};
   const pad=this.pads.find(q=>occupied(u,q));
   if(pad){
     this.pads.splice(this.pads.indexOf(pad),1);u.ap=Math.min(u.max,u.ap+3);
     this.stats.charges++;this.commit();yield {type:'battery',id:u.id};
   }
   const r=this.threat(u,u,false);
   if(!r)return;
   this.commit();r.fired=true;r.ap-=2;
   const hit=!u.dodge&&u.ap>0&&(yield {type:'duel',id:u.id,enemy:r.id});
   if(hit){
     u.dodge=true;u.ap--;this.stats.evades++;
     yield {type:'evade',id:u.id,enemy:r.id};
   }else{
     u.stopped=true;
     if(this.owner===u.id)yield* this.take(r.id,'press');
     else yield {type:'stop',id:u.id,enemy:r.id};
   }
 }
 *move(p){
   if(this.phase!=='blue')return;
   const u=this.active,path=this.paths(u).get(key(p));
   if(!path)return;
   for(const n of path.steps){
     yield* this.step(u,n);
     if(u.stopped)break;
   }
 }
 // A kick is sampled on exactly the same 3D curve used by the aiming display.
 trace(to,kind='ground',u=this.active,exact=false){
   const shot=kind==='left'||kind==='right'||kind==='straight';
   const lob=kind==='lob',d=dist(u,to),volley=this.direct===u.id;
   const bend=kind==='left'?-1.33:kind==='right'?1.33:0;
   const lift=lob?1.32:shot?.36:.06;
   const cost=shot?(bend?4:3)-(volley?1:0):(lob?2:1);
   const range=shot?5.65+(volley?1.35:0)+(u.power?2:0):lob?7.1:8.5;
   const end={x:to.x,z:to.z,y:shot?.75:.19};
   const points=Array.from({length:65},(_,i)=>arc(u,end,i/64,lift,bend));
   const res={kind,cost,range,volley,bend,lift,shot,points,from:u.id,to:to.id,end,
     keeperWidth:(volley?.57:.81)*(u.power?.5:1),distance:d};
   if(this.owner!==u.id||u.stopped)res.error='ボールを持つ選手を選ぼう';
   else if(!shot&&to.stopped)res.error='足止め中の選手にはパスできない';
   else if(u.ap<cost)res.error='エネルギーが足りない';
   else if(d>range)res.error='射程外。もう少し前へ';
   else if(shot&&(!Number.isFinite(to.x)||Math.abs(to.x)>1.43))res.error='ゴール枠の外';
   const shooter={...u,face:bearing(u,end)};
   const defenders=this.reds.filter(q=>!q.stopped&&(exact||this.sees(shooter,q)));
   for(let i=1;i<points.length;i++){
     const p=points[i];
     const wall=this.walls.find(w=>w.h+.12>p.y&&inBlock(p,w,.095));
     if(wall||Math.abs(p.x)>8.61){
       res.block=wall?'wall':'out';res.at=i;res.wall=wall;break;
     }
     const r=p.y<1.16&&defenders.find(q=>dist(q,p)<.47);
     if(r){res.block='cut';res.interceptor=r.id;res.at=i;break}
     if(shot&&p.z<.06&&Math.abs(p.x-this.keeper)<res.keeperWidth){
       res.block='save';res.at=i;break;
     }
   }
   if(res.block==='wall'||res.block==='out')res.error=res.error||(res.wall?'壁に当たる':'タッチラインの外');
   return res;
 }
 shot(x,kind='straight',exact=false){return this.trace({x,z:-.58},kind,this.active,exact)}
 *kick(target,kind='ground'){
   if(this.phase!=='blue')return;
   const u=this.active,pass=typeof target==='number';
   if(pass&&(!this.blues[target]||target===this.owner||!['ground','lob'].includes(kind)))return;
   if(!pass&&!['straight','left','right'].includes(kind))return;
   const tr=pass?this.trace(this.units[target],kind,u,true):this.shot(target.x,kind,true);
   if(tr.error)return;
   this.commit();u.ap-=tr.cost;u.face=bearing(u,tr.end);
   yield {type:'kick',...tr};
   if(tr.block==='cut'){
     yield* this.take(tr.interceptor,'cut');return;
   }
   if(tr.shot){
     if(tr.block==='save'){
       const red=this.reds.slice().sort((a,b)=>a.z-b.z)[0];
       red.stopped=false;yield* this.take(red.id,'save');return;
     }
     this.stats.goals++;this.phase='end';this.outcome='goal';
     yield {type:'goal',id:u.id,volley:tr.volley,bend:tr.bend};return;
   }
   this.owner=target;this.direct=target;this.stats.passes++;
   yield {type:'receive',id:target,lob:kind==='lob'};
   if(this.pair){
     this.pair=false;
     for(let i=0;i<2;i++){
       const next=[point(u.x,u.z-1),point(u.x-Math.sign(u.x),u.z),point(u.x+(u.x<=0?-1:1),u.z)].find(p=>this.open(p));
       if(!next||u.stopped)break;
       yield* this.step(u,next,true);
     }
   }
   yield* this.breakAway();
   this.selected=target;
 }
 stealCost(u=this.active){
   return !this.controlling&&dist(u,this.holder)<=1.5&&!this.blocked(u,this.holder)?
     angle(this.holder,u)>pi/2?1:2:0;
 }
 *steal(){
   const u=this.active,c=this.stealCost();
   if(this.phase!=='blue'||!c||u.stopped||u.ap<c)return;
   u.ap-=c;const r=this.holder;r.stopped=true;u.face=bearing(u,r);
   yield* this.take(u.id,'steal');
 }
 *skill(){
   const u=this.active;
   if(this.phase!=='blue'||u.stopped||u.used)return;
   this.commit();u.used=true;this.stats.skills++;
   if(u.ability===0)u.power=true;
   if(u.ability===1)u.ghost=true;
   if(u.ability===2){
     this.walls=this.walls.filter(w=>w.type!==2||dist(w,u)>3);
     for(const r of this.reds)if(dist(r,u)<=3)r.stopped=true;
   }
   yield {type:'skill',id:u.id};
 }
 *card(id){
   const u=this.active,c=cards[id];
   if(this.phase!=='blue'||!this.hand.includes(id)||this.cool||u.stopped||u.ap<c.cost)return;
   this.commit();this.stats.cards++;u.ap-=c.cost;this.cool=c.wait;
   this.deck.push(...this.deck.splice(this.deck.indexOf(id),1));
   if(id===0)this.keeper=this.holder.x>=0?-.99:.99;
   if(id===1)u.ap=Math.min(u.max,u.ap+3);
   if(id===2)for(const r of this.reds)if(this.sees(u,r)&&dist(u,r)<=4)r.fired=true;
   if(id===3)this.pair=true;
   if(id===4)this.press=true;
   if(id===5)for(const a of this.blues)if(a!==u)a.ap=Math.min(a.max,a.ap+2);
   yield {type:'card',id:u.id,card:id};
 }
 // Planning reads a snapshot. The map and opponent use the same assignments.
 enemyPlans(){return planOpposition(this)}
 *enemy(){
   if(this.phase!=='blue')return;
   this.runners.length=0;
   this.commit();this.direct=-1;this.phase='red';
   yield {type:'turn',red:true};
   const done=new Set();
   let plans=this.enemyPlans();
   while(plans.length){
     const plan=plans.shift(),r=this.units[plan.id];
     if(r.stopped||done.has(r.id))continue;
     done.add(r.id);
     const before=this.owner;
     if(plan.pass){
       const to=this.units[plan.targetId];
       r.face=bearing(r,to);
       yield plan.pass;
       to.face=bearing(to,r);
       this.owner=to.id;
       // The receiver's route is already included in the forecast.
       continue;
     }
     for(let k=0;k<=plan.steps.length;k++){
       if(r===this.holder){
         const shot=finish(this,r);
         if(shot){
           r.face=bearing(r,shot.end);
           yield shot;
           this.outcome='conceded';this.phase='end';yield {type:'conceded',id:r.id};return;
         }
       }
       // A turnover changes the shape of both teams. No instant return
       // tackle, second pass or shot after the ball has changed sides.
       if(plan.role==='press'&&canTackle(this,r)){
         this.holder.stopped=true;
         yield* this.take(r.id,'counter');break;
       }
       const to=plan.steps[k];
       if(!to||!this.open(to))break;
       const from=point(r.x,r.z),fromFace=r.face;
       r.face=bearing(r,to);r.x=to.x;r.z=to.z;
       yield {type:'move',id:r.id,from,to,fromFace,next:plan.steps[k+1]||null,
         intent:plan.intent,role:plan.role,targetId:plan.targetId};
       const a=this.blues.filter(a=>this.canReact(a,r)).sort((x,y)=>dist(x,r)-dist(y,r))[0];
       if(a){
         a.ap-=2;a.fired=true;r.stopped=true;this.stats.stops++;
         yield {type:'guard',id:a.id,enemy:r.id};
         if(r===this.holder)yield* this.take(a.id,'guard');break;
       }
     }
     if(!r.stopped&&plan.watch)r.face=bearing(r,plan.watch);
     if(this.owner!==before){
       plans=planOpposition(this,done,true);
     }
   }
   if(this.turn>=this.spec.limit){this.phase='end';this.outcome='limit';yield {type:'limit'};return}
   this.turn++;this.phase='blue';this.cool=Math.max(0,this.cool-1);this.press=false;
   for(const a of this.units){
     a.stopped=a.fired=a.dodge=a.ghost=a.power=false;
     a.ap=Math.min(a.max,a.ap+a.regen);
   }
   if(!this.controlling)this.holder.face=bearing(this.holder,awayGoal);
   this.selected=this.controlling?this.owner:this.blues.slice().sort((a,b)=>dist(a,this.holder)-dist(b,this.holder))[0].id;
   yield {type:'turn',red:false};
 }
}

const canTackle=(m,r)=>dist(r,m.holder)<=1.45&&!m.blocked(r,m.holder);
const position=u=>point(u.x,u.z);
const awayGoal={x:0,z:24.58,y:.75};
function flight(m,r,target,kind){
 const shot=kind==='straight',lob=kind==='lob',distance=dist(r,target);
 if(distance>(shot?4:lob?7.1:8.5))return null;
 const end={...position(target),y:shot?.75:.19};
 const points=[],players=m.blues.filter(a=>!a.stopped);
 for(let i=0;i<=64;i++){
   const p=arc(r,end,i/64,lob?1.32:shot?.36:.06);
   if(m.walls.some(w=>w.h+.12>p.y&&inBlock(p,w,.095)))return null;
   if(p.y<1.16&&players.some(a=>dist(a,p)<.47))return null;
   points.push(p);
 }
 return {type:shot?'redShot':'redPass',from:r.id,id:r.id,to:target.id??null,
   intent:shot?'シュート':lob?'ロブパス':'縦パス',distance,points,end,kind,shot};
}
function finish(m,r){
 if(r.z<22||Math.abs(r.x)>2)return null;
 const side=r.x<0?-1:1;
 for(const x of [1.24*side,-1.24*side,0]){
   const shot=flight(m,r,{x,z:awayGoal.z},'straight');
   if(shot)return shot;
 }
 return null;
}
function forwardPass(m,r,pool){
 let best=null,score=0;
 for(const q of pool){
   if(q===r||q.z<=r.z||dist(q,r)>8.5)continue;
   const gain=dist(r,awayGoal)-dist(q,awayGoal);
   if(gain<1)continue;
   const kick=flight(m,r,q,'ground')||flight(m,r,q,'lob');
   if(!kick)continue;
   // A wide open winger can be a better outlet than a marked striker.
   const pressure=m.blues.filter(a=>!a.stopped&&dist(a,q)<2.4).length;
   const value=gain+.35*q.steps-1.5*pressure-(kick.kind==='lob'?.45:0);
   if(value>score){best=kick;score=value}
 }
 return best;
}
// One compact distance field per planning call. All defenders share the
// occupied cells and projected guard arcs. Each search reuses its buffers.
function routes(m){
 const width=17,height=25,n=width*height;
 const index=(x,z)=>z*width+x+8;
 const blocked=new Uint8Array(n),risk=new Uint8Array(n);
 const queue=new Int16Array(n),parent=new Int16Array(n),steps=new Int16Array(n),danger=new Int16Array(n);
 const edge=[-width,1,-1,width];
 for(const p of [...m.units,...m.walls])blocked[index(p.x,p.z)]=1;
 for(let x=-1;x<=1;x++)blocked[index(x,0)]=1;
 for(const a of m.blues){
   if(a.stopped||a.fired||a.ap<2)continue;
   const radius=Math.ceil(a.range+(m.press?2:0));
   for(let z=Math.max(0,a.z-radius);z<=Math.min(24,a.z+radius);z++){
     for(let x=Math.max(-8,a.x-radius);x<=Math.min(8,a.x+radius);x++){
       if(m.canReact(a,{x,z}))risk[index(x,z)]=1;
     }
   }
 }
 return (r,goal,careful)=>{
   const start=index(r.x,r.z);
   steps.fill(-1);steps[start]=danger[start]=0;queue[0]=start;
   let best=start,value=Infinity,tail=1;
   for(let head=0;head<tail;head++){
     const at=queue[head],x=at%width-8,z=(at/width)|0;
     const cost=Math.hypot(x-goal.x,z-goal.z)+steps[at]*.055+danger[at]*.46;
     if(cost<value){value=cost;best=at}
     const len=steps[at]+1;
     for(const dx of edge){
       const next=at+dx;
       if(next<0||next>=n||blocked[next]||x===8&&dx===1||x===-8&&dx===-1)continue;
       const hits=danger[at]+(careful&&len<=r.steps?risk[next]:0);
       if(steps[next]===-1)queue[tail++]=next;
       else if(steps[next]!==len||danger[next]<=hits)continue;
       steps[next]=len;parent[next]=at;danger[next]=hits;
     }
   }
   // Keep the next few actions without exposing an impossible long stride.
   let q=best;
   while(steps[q]>r.steps)q=parent[q];
   blocked[start]=0;blocked[q]=1;
   const path=[];
   while(q!==start){
     path.unshift(point(q%width-8,(q/width)|0));
     q=parent[q];
   }
   return path;
 };
}
const intentions={press:'プレス',mark:'マーク',screen:'パス封鎖',cover:'カバー',flank:'サイド突破',
  support:'裏抜け',carry:'速攻',stop:'行動不能',recover:'戻り守備'};
function planOpposition(game,done=new Set(),changed=false){
 const m=Object.create(game);
 m.units=game.units.map(p=>({...p}));
 const plans=[],ball=m.holder,route=routes(m);
 const ready=m.reds.filter(r=>!done.has(r.id)&&!r.stopped);
 const stopped=m.reds.filter(r=>!done.has(r.id)&&r.stopped);
 // Distance-first routing finds entrances to walled lanes, even if going
 // there initially moves away from the objective.
 const assign=(r,role,goal,target,watch=target)=>{
   ready.splice(ready.indexOf(r),1);
   const steps=role==='press'&&canTackle(m,r)?[]:route(r,goal,role!=='press'&&role!=='carry');
   const end=position(steps.at(-1)||r);
   const p={id:r.id,role,intent:intentions[role],steps,goal:end};
   if(target)p.targetId=target.id;
   if(watch)p.watch=position(watch);
   plans.push(p);
   Object.assign(r,end); // teammates do not pile onto the same projected tile
   return p;
 };
 if(m.controlling){
   // One player closes down. Other defenders claim distinct receivers and
   // one screens the dangerous lane, leaving a sweeper in front of goal.
   const timeToBall=r=>canTackle(m,r)?0:dist(r,ball)/r.steps;
   ready.sort((a,b)=>timeToBall(a)-timeToBall(b));
   if(ready.length&&!changed)assign(ready[0],'press',ball,ball);
   const threats=m.blues.filter(q=>q!==ball&&!q.stopped);
   const available=q=>dist(ball,q)<=8.5&&!m.blocked(ball,q,true);
   const urgency=new Map(threats.map(q=>[q,dist(q,point(0,-.5))+.5*dist(ball,q)+(available(q)?0:6)]));
   threats.sort((a,b)=>urgency.get(a)-urgency.get(b));
   const takeNearest=p=>ready.slice().sort((a,b)=>dist(a,p)-dist(b,p))[0];
   const lane=threats.find(q=>available(q)&&dist(ball,q)>=2);
   if(ready.length>1&&lane){
     const mid=arc(ball,lane,.55);
     assign(takeNearest(mid),'screen',mid,lane,ball);
     threats.splice(threats.indexOf(lane),1);
   }
   if(ready.length>1){
     // Shift centrally against a direct attack or cover the far post on crosses.
     const post=point(Math.abs(ball.x)>2?-2*Math.sign(ball.x):Math.round(ball.x*.5),clamp(Math.round(ball.z*.28),2,6));
     assign(takeNearest(post),'cover',post,ball);
   }
   while(ready.length){
     const q=threats.shift()||ball;
     const mark=point(q.x,q.z-1);
     assign(takeNearest(mark),q===ball?'recover':'mark',mark,q);
   }
 }else{
   if(ready.includes(ball)){
     const shot=finish(m,ball);
     const pass=!changed&&!shot&&forwardPass(m,ball,ready);
     if(shot||pass){
       ready.splice(ready.indexOf(ball),1);
       plans.push({id:ball.id,role:shot?'shoot':'pass',intent:(shot||pass).intent,
         goal:position((shot||pass).end),steps:[],targetId:pass?.to,pass:pass||undefined});
       if(pass){
         m.owner=pass.to;
         return plans.concat(planOpposition(m,new Set([...done,ball.id]),true));
       }
     }else{
       assign(ball,'carry',awayGoal,null,awayGoal);
     }
   }
   const side=ball.x<=0?1:-1;
   const wing=point(6*side,Math.min(23,ball.z+3));
   const through=point(-2*side,Math.min(23,ball.z+4));
   for(const [role,dest] of [['flank',wing],['support',through]]){
     if(!ready.length)break;
     const score=a=>dist(a,dest)-.6*a.steps+(Math.sign(a.x)===Math.sign(dest.x)?0:2);
     const runner=ready.slice().sort((a,b)=>score(a)-score(b))[0];
     if(role==='flank'&&runner.x*side>=5)dest.x=runner.x;
     assign(runner,role,dest,ball,awayGoal);
   }
   for(const r of ready.slice()){
     const goal=point(r.x<0?-2:2,clamp(ball.z-3,2,10));
     assign(r,'cover',goal,ball);
   }
 }
 for(const r of stopped)plans.push({id:r.id,role:'stop',intent:intentions.stop,steps:[],goal:position(r)});
 return plans;
}
