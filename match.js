// World units and simulation seconds. The renderer never decides a tackle or a goal.
export const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const team=[
  {n:10,name:'レン',role:'ストライカー',skill:'シュート速度',rate:12,v:2.50},
  {n:7,name:'カイ',role:'スプリンター',skill:'走る速さ',rate:9,v:2.85},
  {n:11,name:'ソラ',role:'プレーメーカー',skill:'全員のパス速度',rate:10,v:2.65}
];
export const stages=[
  {name:'開幕のホイッスル',goals:1,need:0,task:'パスを通してゴール',key:'pass',bots:[[0,1],[-5,-4],[5,-4]]},
  {name:'サイドを駆けろ',goals:1,need:1,task:'ロブパスを通してゴール',key:'lob',bots:[[0,3],[-5,-1],[5,-1],[0,-6]]},
  {name:'鉄壁のトライアングル',goals:1,need:1,task:'カーブシュートでゴール',key:'curve',bots:[[-4,3],[4,3],[0,-1],[-3.3,-6],[3.3,-6]]},
  {name:'クロスオーバー',goals:2,need:2,task:'ワンツーを決めてゴール',key:'oneTwo',bots:[[1.8,3],[-5,1],[5,-1],[-1.7,-3],[-6,-6],[2,-7]]},
  {name:'一瞬のすき間',goals:2,need:2,task:'ダイレクトでゴール',key:'direct',bots:[[0,3],[-5,1],[5,1],[0,-2],[-5,-5],[5,-5],[0,-8]]},
  {name:'王冠をつかめ',goals:2,need:3,task:'3人全員にボールを渡してゴール',key:'all',bots:[[-4,4],[4,4],[0,1],[-5,-2],[5,-2],[0,-4],[-3.6,-7.4],[3.6,-7.4]]}
];
export const line=-1, duration=18, cap=6;
export const cards=[
  {name:'自動迎撃',desc:'攻撃中、危険なロボを自動停止。毎回1AP',cost:1,wait:1.5},
  {name:'一斉ダッシュ',desc:'1.2秒、全員が加速してタックル回避',cost:2,wait:2.5},
  {name:'デコイ',desc:'2.5秒、GKを逆サイドへ誘導',cost:1,wait:2},
  {name:'超低空弾',desc:'次のシュートがGK以外のロボを貫通',cost:2,wait:3},
  {name:'時間延長',desc:'残り時間を5秒追加',cost:2,wait:4},
  {name:'一斉停止',desc:'GK以外の全ロボを3秒停止',cost:3,wait:5}
];
const standardDeck=cards.map((_,i)=>i);
const validDeck=d=>Array.isArray(d)&&d.length===cards.length&&standardDeck.every(i=>d.includes(i));
const tickDown=(value,dt)=>value>dt+1e-9?value-dt:0;
const point=(x,z)=>({x,z});
const touch=(p)=>({x:p.x+.37,z:p.z-.60,y:.41});
function routeLength(p){
  let length=0,last=p;
  for(const next of p.route){length+=dist(last,next);last=next}
  // A free cut adds a detour. Never turn that unpaid distance into AP on regroup.
  return Math.max(0,length-p.detour);
}
export function shotPoint(s,f){
  return {x:s.x+(s.tx-s.x)*f+Math.sin(Math.PI*f)*s.bend,
    y:s.y+(s.ty-s.y)*f+4*s.arc*f*(1-f),z:s.z+(s.tz-s.z)*f};
}
export class Match{
  constructor(index=0,levels=[0,0,0],notify=()=>{},deck=standardDeck){
    this.index=index; this.spec=stages[index]; this.levels=levels.slice(); this.notify=notify;
    this.initialDeck=validDeck(deck)?deck.slice():standardDeck.slice();
    this.goals=0; this.misses=0; this.skill=false; this.totalPass=0; this.totalStun=0;
    this.setup();
  }
  setup(){
    this.reason=null; this.phase='plan'; this.replans=1; this.t=0; this.owner=0; this.passes=0;
    this.planBudget=9; this.refill=0; this.flight=null; this.dashCD=0;
    this.setDeck(this.initialDeck);
    this.cardCD=0; this.watch=false; this.pierce=false;
    this.decoy=0; this.lureX=0; this.freeze=0; this.extraTime=0;
    this.tricks={}; this.received=new Set([0]); this.lastFrom=-1; this.lastTime=-10;
    this.players=team.map(({v},i)=>({
      x:[0,-6.4,6.4][i],z:i?5.7:8,v:v*(i===1?1+.09*this.levels[1]:1),
      run:0,kick:0,stuck:0,boost:0,face:Math.PI,route:[],detour:0
    }));
    this.formation(0);
    this.charge=this.freeAP;
    this.ball=touch(this.players[0]);
    this.gk={x:0,z:-11.35,lean:0};
    this.bots=this.spec.bots.map(([x,z],i)=>({
      x,z,offset:((i*1.39+this.goals*.8)%3.5),sleep:0,state:'up',contact:0,phase:0
    }));
  }
  setDeck(order){
    if(this.phase!=='plan'||!this.replans||!validDeck(order))return false;
    this.initialDeck=order.slice(); this.deck=order.slice();
    this.hand=this.deck.slice(0,3); this.queued=-1;
    return true;
  }
  formation(id){
    if(this.phase!=='plan')return;
    const routes=[
      [[[0,-5.7]],[[-7,-2],[-4.8,-7.7]],[[7,-2],[4.8,-7.7]]],
      [[[3,2],[0,-5]],[[-7.8,-7.4]],[[3.5,1],[-3.9,-7.8]]],
      [[[-3,2],[0,-5]], [[-3.5,1],[3.9,-7.8]],[[7.8,-7.4]]]
    ][id];
    this.players.forEach((p,i)=>{p.detour=0;p.route=routes[i].map(([x,z])=>point(x,z))});
    this.preset=id;
  }
  route(id,points){
    if(this.phase!=='plan')return;
    this.preset=-1;
    this.players[id].detour=0;
    this.players[id].route=points.map(p=>point(clamp(p.x,-9.3,9.3),clamp(p.z,-9,9.3)));
  }
  get moveCost(){
    if(this.phase!=='plan')return 0;
    return Math.ceil(this.players.reduce((sum,p)=>sum+routeLength(p),0)/7);
  }
  get budget(){return this.phase==='plan'?this.planBudget:this.charge}
  get freeAP(){return Math.min(cap,this.budget-this.moveCost-(cards[this.queued]?.cost??0))}
  start(){
    if(this.phase!=='plan'||this.freeAP<0)return false;
    const id=this.queued;
    this.charge=this.freeAP; this.queued=-1; this.phase='play';
    this.notify('whistle');
    if(id!==-1)this.activate(id);
    return true;
  }
  regroup(){
    if(this.phase!=='play'||this.flight||this.replans<=0)return false;
    this.replans--;this.phase='plan';this.preset=-1;
    this.planBudget=this.charge+this.moveCost;
    return true;
  }
  useCard(id){
    if(this.phase==='plan'&&id===-1){this.queued=-1;return true}
    if(!this.hand.includes(id)||this.flight||this.cardCD>0)return false;
    if((id===0&&this.watch)||(id===3&&this.pierce))return false;
    if(this.phase==='plan'){this.queued=id;return true}
    if(this.phase!=='play'||this.charge<cards[id].cost)return false;
    this.charge-=cards[id].cost;
    this.activate(id);
    return true;
  }
  activate(id){
    this.deck.splice(this.deck.indexOf(id),1);this.deck.push(id);
    this.hand=this.deck.slice(0,3);this.cardCD=cards[id].wait;
    switch(id){
      case 0: this.watch=true;break;
      case 1:
        for(const p of this.players){p.boost=1.2;p.stuck=0}
        break;
      case 2: this.decoy=2.5;this.lureX=this.holder.x>=0?-3.4:3.4;break;
      case 3: this.pierce=true;break;
      case 4: this.extraTime+=5;break;
      case 5:
        this.freeze=3;
        for(const b of this.bots){b.sleep=3;b.state='sleep';b.contact=0}
        for(const p of this.players)p.stuck=0;
        break;
    }
    this.notify('card',cards[id]);
  }
  get activeText(){
    const labels=[];
    if(this.watch)labels.push('自動迎撃');
    if(this.decoy)labels.push('GK'+(this.lureX<0?'←':'→')+Math.ceil(this.decoy)+'秒');
    if(this.pierce)labels.push('貫通');
    if(this.freeze)labels.push('停止'+Math.ceil(this.freeze)+'秒');
    return labels.join('・');
  }
  get holder(){return this.players[this.owner]}
  get remaining(){return Math.max(0,duration+this.extraTime-this.t)}
  get ready(){return this.holder.z<=line&&this.passes>=this.spec.need}
  get direct(){return this.t-this.lastTime<1.2}
  get result(){return this.goals>=this.spec.goals?'won':this.misses>=3?'lost':'again'}
  get stars(){return this.result==='won'?1+Number(!this.misses)+Number(this.skill):0}
  stun(id,automatic=false){
    const b=this.bots[id];
    if(this.phase!=='play'||!b||b.state==='down'||b.state==='sleep')return false;
    if(this.charge===0){this.notify('empty');return false}
    this.charge--; this.totalStun++; b.sleep=2.8; b.state='sleep'; b.contact=0;
    this.notify(automatic?'auto':'stun',b); return true;
  }
  cut(x,z){
    if(this.phase!=='play'||this.flight||this.dashCD>0)return false;
    const p=this.holder,dx=x-p.x,dz=z-p.z,len=Math.hypot(dx,dz);
    if(len<.3)return false;
    const m=Math.min(len,3.7)/len;
    const waypoint=point(clamp(p.x+dx*m,-9.3,9.3),clamp(p.z+dz*m,-9,9.3));
    const next=p.route[0];
    p.detour+=dist(p,waypoint)+(next?dist(waypoint,next)-dist(p,next):0);
    p.route.unshift(waypoint);
    p.boost=Math.max(p.boost,.67); this.dashCD=2.3; this.notify('dash',p); return true;
  }
  pass(to,lob=false){
    if(this.phase!=='play'||this.flight||to===this.owner||!this.players[to])return false;
    let target=this.players[to];
    const ball=this.ball,from=this.owner;
    const oneTwo=to===this.lastFrom&&this.t-this.lastTime<=2.2;
    const speed=(lob?13:19)*(1+this.levels[2]*.1)*(oneTwo?1.12:1);
    const span=clamp(dist(ball,target)/speed,.22,1.22);
    this.holder.kick=.28; this.holder.face=Math.atan2(target.x-ball.x,target.z-ball.z);
    this.flight={...ball,tx:target.x,tz:target.z,ty:.41,arc:lob?3.4:.28,bend:0,from,to,lob,oneTwo,age:0,span};
    this.notify('pass',this.flight); return true;
  }
  aim(x,bend=0){
    const tx=clamp(x,-3.5,3.5),tz=-12.38;
    const speed=(this.owner===0?25*(1+.12*this.levels[0]):21)*(this.direct?1.35:1);
    return {...this.ball,tx,tz,ty:this.pierce?.42:Math.abs(bend)>.1?1.76:1.12,
      arc:this.pierce?.08:.56,pierce:this.pierce,bend,shot:true,
      direct:this.direct,age:0,span:Math.hypot(tx-this.ball.x,tz-this.ball.z)/speed};
  }
  shoot(x,bend=0){
    if(this.phase!=='play'||this.flight)return false;
    if(!this.ready){this.notify('locked');return false}
    this.flight=this.aim(x,bend);
    this.pierce=false;
    this.holder.kick=.34; this.holder.face=Math.atan2(x-this.ball.x,-12-this.ball.z);
    this.notify(bend?'curve':'shot',this.flight);return true;
  }
  end(goal,reason){
    if(this.phase!=='play')return;
    this.phase='break';this.reason=reason;
    if(goal){
      this.goals++;this.tricks.all=this.received.size===3;
      this.skill=this.skill||!!this.tricks[this.spec.key];
    }else this.misses++;
    this.notify(goal?'goal':'fail',reason);
  }
  movePlayers(dt){
    this.players.forEach((p,i)=>{
      p.kick=Math.max(0,p.kick-dt);p.boost=Math.max(0,p.boost-dt);
      p.run=0; const dest=p.route[0];
      if(p.stuck>0){p.stuck-=dt;return}
      if(!dest){if(!p.kick)p.face=Math.atan2(-p.x,-12-p.z);return}
      const d=dist(p,dest),v=p.v*(p.boost>0?2.25:1)*(this.owner===i&&!this.flight?.shot?0.91:1);
      if(!p.kick)p.face=Math.atan2(dest.x-p.x,dest.z-p.z);
      const a=Math.min(1,v*dt/Math.max(.00001,d));
      p.detour=Math.max(0,p.detour-d*a);
      p.x+=(dest.x-p.x)*a;p.z+=(dest.z-p.z)*a;p.run=1;
      if(d<=v*dt+.002)p.route.shift();
    });
  }
  moveKeeper(dt){
    const k=this.gk,s=this.flight,l=this.index;
    let goal=clamp(this.holder.x*.52+Math.sin(this.t*1.85)*.88,-2.67,2.67);
    let speed=3+l*.15;
    if(this.decoy>0){goal=this.lureX;speed=6}
    else if(s?.shot){
      const delay=(.25-l*.023)+(s.direct?.09:0)+(s.bend?.068:0);
      goal=s.age>delay?s.tx:k.x;speed=4.5+l*.56;
    }
    const diff=clamp(goal-k.x,-speed*dt,speed*dt);
    k.lean+=(diff/(speed*dt||1)-k.lean)*Math.min(1,dt*10);
    k.x=clamp(k.x+diff,-3.5,3.5);
  }
  step(dt){
    if(this.phase!=='play')return;
    this.t+=dt;this.dashCD=tickDown(this.dashCD,dt);
    this.cardCD=tickDown(this.cardCD,dt);
    this.freeze=tickDown(this.freeze,dt);this.decoy=tickDown(this.decoy,dt);
    if(this.charge<cap){
      this.refill+=dt;if(this.refill>=4-1e-9){this.refill=Math.max(0,this.refill-4);this.charge++}
    }else this.refill=0;
    this.movePlayers(dt);this.moveKeeper(dt);
    const s=this.flight;
    if(s){
      s.age+=dt;
      if(!s.shot){
        const target=touch(this.players[s.to]);
        s.tx=target.x;s.tz=target.z;
      }
      this.ball=shotPoint(s,Math.min(1,s.age/s.span));
    }else{
      this.ball=touch(this.holder);
      this.ball.y+=this.holder.run*.12*Math.abs(Math.sin(this.t*11));
    }
    for(let i=0;i<this.bots.length;i++){
      const b=this.bots[i];
      b.sleep=tickDown(b.sleep,dt);
      const cycle=4.9-this.index*.14,phase=(this.t+b.offset+1.1)%cycle;
      const old=b.state; b.phase=phase;
      b.state=b.sleep?'sleep':phase<.78?'warn':phase<cycle-1.22?'up':'down';
      if(old!=='up'&&b.state==='up')this.notify('pop',b);
      if(b.state!=='up'){b.contact=0;continue}
      const intercept=s&&!s.pierce&&this.ball.y<1.94&&dist(this.ball,b)<1.02;
      const tackle=!s&&dist(b,this.holder)<1.54&&this.holder.boost<=0;
      if(this.watch&&this.charge>0&&(intercept||tackle)){this.stun(i,true);continue}
      if(intercept){this.end(false,'intercept');return}
      if(tackle){
        b.contact+=dt;
        if(b.contact>.84-this.index*.065){this.end(false,'tackle');return}
      }else b.contact=0;
      this.players.forEach((p,i)=>{
        if(i!==this.owner&&dist(b,p)<1.15&&p.boost<=0)p.stuck=.24;
      });
    }
    if(s?.shot&&this.ball.z<=-11.25&&Math.abs(this.ball.x-this.gk.x)<(1.13+this.index*.075)){
      this.end(false,'save');return;
    }
    if(s&&s.age>=s.span){
      if(s.shot){
        this.tricks.curve=Math.abs(s.bend)>.1;this.tricks.direct=s.direct;
        this.end(true,'goal');return;
      }
      this.flight=null;this.owner=s.to;this.lastTime=this.t;this.lastFrom=s.from;
      this.passes++; this.totalPass++;this.charge=Math.min(cap,this.charge+1);
      this.received.add(s.to);this.tricks.pass=true;
      if(s.oneTwo){this.tricks.oneTwo=true;this.holder.boost=Math.max(this.holder.boost,.95)}
      if(s.lob)this.tricks.lob=true;
      this.notify('catch',s);
    }
    if(!this.remaining&&!this.flight?.shot)this.end(false,'time');
  }
}
