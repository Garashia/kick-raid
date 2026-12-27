import {View} from './view.js?v=2';
import * as rules from './match.js';
import {icon,stars,pad,btn,pages} from './ui.js';
import {audio} from './audio.js';

const {Match,stages,cards,team,clamp,line}=rules;
const $=id=>document.getElementById(id);
const ids=['auto','dash','lure','shot','time','stop'];
const key='kickraid-save-1';
const data={stars:[0,0,0,0,0,0],levels:[0,0,0],sound:true,slow:false,deck:[0,1,2,3,4,5]};
try{
  const d=JSON.parse(localStorage.getItem(key));
  const valid=(a,n,max)=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isInteger(x)&&x>=0&&x<=max);
  if(valid(d?.stars,6,3)&&valid(d?.levels,3,3)&&valid(d?.deck,6,5)&&new Set(d.deck).size===6){
    data.stars=d.stars;data.levels=d.levels;data.deck=d.deck;
    data.sound=!!d.sound;data.slow=!!d.slow;
  }
}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify(data))}catch{toast('記録はこの画面を閉じるまで保持されます')}}
const sum=a=>a.reduce((x,y)=>x+y,0),wins=()=>data.stars.filter(Boolean).length;
const current=()=>Math.min(wins(),stages.length-1),points=()=>wins()-sum(data.levels);
let m=null,view,modal='',closeAction,backAction,newPoint=false,toastID=0;
let input=null,aim=null,breakTime=0,accum=0,prev=performance.now(),suspended=false;
const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
const html=(id,s)=>{const el=$(id);if(el.contentCache!==s){el.innerHTML=s;el.contentCache=s}};
const label=(id,s)=>html(id,'<span>'+s+'</span>');
function toast(txt){
  $('toast').textContent=txt;$('toast').classList.add('on');clearTimeout(toastID);
  toastID=setTimeout(()=>$('toast').classList.remove('on'),1700);
}
function sound(){
  audio.setEnabled(data.sound);html('sound',icon(data.sound?'sound':'muted'));
  $('sound').setAttribute('aria-pressed',String(data.sound));
}
const toggleSound=()=>{data.sound=!data.sound;sound();audio.unlock();audio.play('ui');save()};
function updateTools(){
  $('expand').hidden=!!m||!document.fullscreenEnabled;$('pause').hidden=!m||m.phase==='break';
}
function close(){
  modal='';$('layer').hidden=true;closeAction=null;audio.scene(m?.phase||'menu');
  prev=performance.now();cancel();
}
function menu(){
  m=null;close();document.body.className='menu';$('home').hidden=false;$('hud').hidden=true;
  $('banner').hidden=true;updateTools();
  label('start',icon('play')+(wins()&&wins()<6?'つづきから':'ゲームスタート')+icon('next'));
  label('guide',icon('book')+'遊び方');label('select',icon('trophy')+'ステージ');
}
function panel(name,eyebrow,title,content,back=close){
  cancel();modal=name;closeAction=back;
  $('sheet').innerHTML=(back?'<button class="round close" aria-label="閉じる" data-act="back">'+icon('close')+'</button>':'')+
    '<div class="eyebrow">'+eyebrow+'</div><h2 id="panelTitle">'+title+'</h2>'+content;
  $('layer').hidden=false;$('sheet').scrollTop=0;audio.scene('pause');
}
function guide(i=0){
  const [title,steps]=pages[i];
  panel('guide','HOW TO PLAY  /  0'+(i+1),title,'<div class="steps">'+steps.map(([sym,head,body])=>
    '<article>'+icon(sym)+'<div><b>'+head+'</b>'+body+'</div></article>').join('')+'</div>'+
    '<div class="pages">'+pages.map((_,n)=>'<button data-act="guide'+n+'" aria-label="ページ'+(n+1)+'" class="'+(i===n?'active':'')+'"></button>').join('')+'</div>'+
    (i<2?btn('guide'+(i+1),'次へ','next',true):btn('back',m?'ポーズに戻る':'タイトルへ','play',true)),m?pause:close);
}
function select(){
  panel('select','RAID CUP  /  ★ '+sum(data.stars)+' OF 18','ステージ選択',
    stages.map((s,i)=>'<button class="stageRow '+(i===current()?'current':'')+'" data-act="stage'+i+'" '+(i>current()?'disabled':'')+'><b class="number">'+pad(i+1)+'</b><span>'+s.name+'</span>'+stars(data.stars[i])+'</button>').join('')+
    '<div class="sides">'+btn('train','選手強化 '+points()+'P','energy')+btn('deck','デッキ編集','cards')+'</div>',menu);
}
function train(){
  panel('train','TRAINING  /  '+points()+' PT','選手強化',team.map((p,i)=>
    '<div class="train"><span class="number">'+p.n+'</span><div><b>'+p.name+'　Lv.'+(data.levels[i]+1)+'</b><small>'+p.skill+' ＋'+p.rate*data.levels[i]+'%</small></div>'+
    '<button aria-label="'+p.name+'を下げる" class="round" data-act="minus'+i+'" '+(!data.levels[i]?'disabled':'')+'>'+icon('minus')+'</button>'+
    '<button aria-label="'+p.name+'を上げる" class="round" data-act="plus'+i+'" '+(!points()||data.levels[i]>=3?'disabled':'')+'>'+icon('plus')+'</button></div>').join('')+
    '<p>初クリアで1ポイント。配分はいつでも変更できます。<br>強化は次の試合から有効です。</p>'+btn('back','決定','play',true),backAction);
}
function deck(){
  panel('deck','DECK ORDER','デッキ編集',
    '<p>上の3枚が最初の手札。使ったカードは一番下へ。</p>'+
    data.deck.map((id,i)=>'<div class="stageRow deckRow c'+id+(i<3?' current':'')+'"><b>'+pad(i+1)+'</b><div class="name">'+icon(ids[id])+cards[id].name+'</div><span>'+cards[id].cost+' AP</span><button class="round" aria-label="'+cards[id].name+'を先頭に" data-act="top'+i+'" '+(!i?'disabled':'')+'>↑</button></div>').join('')+
    '<p>矢印で先頭へ移動。次の攻撃から反映されます。</p>'+btn('back','決定','play',true),backAction);
}
function pause(){
  if(!m||m.phase==='break')return;
  const speed=data.slow?'0.65倍':'標準';
  panel('pause','PAUSE  /  '+pad(m.index+1),m.spec.name,
    '<p class="gold">'+m.spec.goals+'ゴールで勝利　／　必要パス '+m.spec.need+'本<br>★ '+m.spec.task+'</p>'+
    '<div class="setting">試合速度<button data-act="speed">'+speed+'　⇄</button></div>'+
    '<div class="setting">サウンド<button data-act="audio">'+icon(data.sound?'sound':'muted')+(data.sound?' ON':' OFF')+'</button></div>'+
    btn('back','試合に戻る','play',true)+'<div class="sides">'+btn('guide0','遊び方','book')+btn('retry','最初から','reset')+'</div>'+btn('home','タイトルへ','home'));
}
function hand(){
  if(!m||m.phase==='break'||m.flight)return;
  const plan=m.phase==='plan',ap=plan?m.budget-m.moveCost:m.charge;
  panel('cards','TACTICS  /  '+ap+' AP',plan?'カードを予約':'戦術カード',
    '<div class="hand">'+m.hand.map(id=>{
      const card=cards[id],chosen=m.queued===id;
      return '<button data-act="card'+id+'" class="tactic c'+id+(chosen?' chosen':'')+'" '+(!chosen&&(card.cost>ap||m.cardCD>0||id===0&&m.watch||id===3&&m.pierce)?'disabled':'')+'>'+
      '<span class="art">'+icon(ids[id])+'</span><strong>'+card.name+'</strong><small>'+card.desc+'</small><b>'+card.cost+' AP<em>'+card.wait+' 秒</em></b></button>';
    }).join('')+'</div><p>'+(m.cardCD>0?'再使用まで '+m.cardCD.toFixed(1)+'秒':plan?'1枚選ぶと攻撃開始時に発動。もう一度選ぶと解除。':'選ぶと即発動。パス成功で1 AP回復。')+
    '<br>右下は再使用までの秒数。次の補充は<b class="gold">「'+cards[m.deck[3]].name+'」</b>です。</p>'+
    (plan&&!m.t?btn('deck','デッキ編集','cards'):'')+btn('back','ピッチに戻る','play',true));
}
function begin(i){
  m=new Match(i,data.levels,event,data.deck);newPoint=false;
  document.body.className='game';$('home').hidden=true;$('hud').hidden=false;ready();
}
function ready(){
  close();updateTools();$('banner').hidden=true;$('dock').hidden=false;
  html('stageNo','STAGE '+pad(m.index+1));html('stageName',m.spec.name);
  $('planBtns').hidden=false;$('playBtns').hidden=true;
  label('kick',icon('play')+(m.t?'再開':'キックオフ'));
  hud();
}
function start(){
  if(m.phase!=='plan')return;
  if(!m.start())return toast('AP不足。ルートを短くするか予約を解除');
  $('planBtns').hidden=true;$('playBtns').hidden=false;
  prev=performance.now();accum=0;audio.scene('play');hud();
}
function event(type,p){
  if(type==='locked')return toast(m.passes<m.spec.need?'あと'+(m.spec.need-m.passes)+'本パスを通そう':'点線を越えるとシュートできます');
  if(type==='empty')return toast('AP不足。パスを通すと＋1 AP');
  if(type==='auto'||type==='stun'){view.burst(p,type==='auto'?'AUTO!':'HIT!','#ffea1a');audio.play('stun');return}
  if(type==='card'){view.burst(m.holder,p.name);audio.play('upgrade');return}
  if(type==='catch')view.burst(m.holder,p.oneTwo?'ONE-TWO!':p.lob?'LOB!':'PASS!');
  if(type==='dash')view.burst(p,'CUT!');
  if(type==='curve'||type==='shot')view.burst(m.holder,(p.direct?'DIRECT ':'')+(p.bend?'CURVE!':'SHOT!'),'#ffe821');
  if(type==='goal'||type==='fail'){
    cancel();breakTime=0;audio.scene('result');updateTools();
    $('dock').hidden=true;$('cards').hidden=true;
    $('banner').hidden=false;$('banner').textContent=({save:'SAVE!',goal:'GOAL!',intercept:'BLOCK!',tackle:'STOLEN!',time:'TIME UP!'})[p];
    if(m.result==='won'){
      newPoint=!data.stars[m.index];data.stars[m.index]=Math.max(m.stars,data.stars[m.index]);save();
    }
  }
  audio.play(type);
}
const reasons={
  save:['キーパーがセーブ','キーパーがいる側と逆の隅を狙おう。パス直後なら球速もアップ。'],
  intercept:['パス・シュートをブロック','紫のロボを先にタップ。味方の長押しでロブパスも使えます。'],
  time:['タイムアップ','点線を越えたら左右のゴールをタップ。時間延長カードも有効です。'],
  tackle:['ボールを奪われた','ロボをタップして止めよう。自動迎撃カードで味方を守る手もあります。'],
  goal:['ナイスゴール！','次の攻撃で勝利を決めよう！']
};
function report(){
  $('banner').hidden=true;
  const [title,tip]=reasons[m.reason];
  if(m.result==='again')return panel('again','GOAL  '+m.goals+' / '+m.spec.goals+'　・　LIFE  '+(3-m.misses),title,'<p>'+tip+'</p>'+btn('again','次の攻撃へ','play',true)+btn('home','タイトルへ','home'),null);
  if(m.result==='lost')return panel('lost','TIME TO REGROUP','試合終了','<p><b class="gold">'+title+'</b><br>'+tip+'</p>'+btn('retry','再挑戦','reset',true)+btn('select','ステージ選択','trophy'),null);
  const final=m.index===5;
  audio.play('star');
  panel('won',final?'RAID CUP  /  CHAMPION':'STAGE '+pad(m.index+1)+'  /  CLEAR',final?'カップ優勝！':'ステージクリア！',
    '<div class="big">'+stars(m.stars)+'</div>'+
    [[true,m.spec.goals+'ゴール達成'],[!m.misses,'ノーミス'],[m.skill,m.spec.task]].map(([ok,q])=>'<div class="stat">'+q+icon('star',ok?'gold':'dim')+'</div>').join('')+
    '<p>パス '+m.totalPass+'本　ロボ撃退 '+m.totalStun+'回'+(newPoint?'<br><b class="gold">初クリア！　強化ポイント ＋1</b>':'')+(final?'<br>獲得した星　'+sum(data.stars)+' / 18':'')+'</p>'+
    (final?btn('select','ステージ選択','trophy',true):btn('next','次の試合へ','next',true))+
    '<div class="sides">'+btn('train','選手強化 '+points()+'P','energy')+btn('retry','再挑戦','reset')+'</div>'+btn('home','タイトルへ','home'),null);
}
function hud(){
  const plan=m.phase==='plan',rem=m.remaining,ap=m.freeAP;
  html('clock',rem.toFixed(1));$('clock').classList.toggle('late',rem<5);
  html('goals',icon('goal')+m.goals+' / '+m.spec.goals);
  html('hearts',[0,1,2].map(i=>icon('heart',i>=3-m.misses?'dim':'')).join(''));
  const route=plan?'<small>移動 '+m.moveCost+' / '+m.budget+'</small>':'';
  const need=m.spec.need;
  $('mission').hidden=!plan;
  html('mission',icon('star')+m.spec.task);
  html('status','<div>'+route+'<b class="'+(ap<0?'warn':'')+'">'+icon('energy')+ap+' AP</b></div>'+
    '<div><small>パス</small><b>'+m.passes+(need?' / '+need:'')+'</b></div>'+
    (m.activeText?'<div class="buff">'+m.activeText+'</div>':''));
  $('cards').hidden=m.phase==='break';$('cards').disabled=!!m.flight;
  $('cards').classList.toggle('queued',m.queued>=0);
  html('cards',icon('cards')+(cards[m.queued]?.name||'戦術カード')+(m.cardCD>0?'<b>'+m.cardCD.toFixed(1)+'</b>':''));
  if(plan){
    html('preset',icon('route')+(['中央突破','左サイド','右サイド'][m.preset]||'自分の作戦'));
    html('hint',ap<0?'<b>AP不足</b>　走路を短くしよう':input?.kind==='path'?'<b>作戦中</b>　指を離して走路を決定':'<b>作戦中</b>　選手から線を描いて走路を変更');
    return;
  }
  const lob=input?.kind==='pass'&&performance.now()-input.began>=275;
  team.forEach((p,i)=>{
    const own=i===m.owner,held=lob&&input.id===i;
    $('p'+i).classList.toggle('own',own);$('p'+i).classList.toggle('lob',!!held);
    html('p'+i,'<b class="num">'+p.n+'</b>'+(own?'キープ':held?'ロブ':'パス'));
  });
  $('regroup').disabled=!m.replans||!!m.flight;
  const shoot=m.ready&&!m.flight;
  $('shoot').classList.toggle('locked',!shoot);
  label('shoot',icon('shot')+(aim?.bend?'カーブ':m.direct&&shoot?'ダイレクト':'シュート'));
  html('hint',aim?'<b>左右でコースを選び、離してシュート</b>':
    lob?'指を離すと<b>ロブパス</b>':
    m.bots.some(b=>b.contact>0)?'<b>危険！</b>　紫のロボをタップ':
    m.ready?'<b>ゴールをタップ！</b>　シュートを左右に引くとカーブ':
    m.passes<need?'<b>あと'+(need-m.passes)+'本パス</b>　味方を長押しでロブ':
    !ap?'<b>パスで1 AP回復</b>　点線を越えよう':
    '<b>紫のロボをタップ</b>　味方にパスして点線を越えよう');
}
function handle(action){
  audio.play('ui');
  const n=Number(action.at(-1));
  if(action==='back')return closeAction?.();
  if(action.startsWith('guide'))return guide(n);
  if(action.startsWith('stage'))return begin(n);
  if(action.startsWith('card')){
    if(m.useCard(n===m.queued?-1:n)){close();hud()}else toast('今は使えません');return;
  }
  if(action.startsWith('top')){
    data.deck.unshift(data.deck.splice(n,1)[0]);save();
    if(m&&m.phase==='plan'&&!m.t){
      m.setDeck(data.deck);
    }
    return deck();
  }
  if(action.startsWith('plus')||action.startsWith('minus')){
    data.levels[n]+=action.startsWith('plus')?1:-1;save();audio.play('upgrade');return train();
  }
  switch(action){
    case 'deck':backAction=modal==='cards'?hand:select;return deck();
    case 'home':return menu();
    case 'select':return select();
    case 'train':backAction=modal==='won'?report:select;return train();
    case 'next':return begin(m.index+1);
    case 'again':m.setup();return ready();
    case 'retry':return begin(m.index);
    case 'audio':toggleSound();return pause();
    case 'speed':data.slow=!data.slow;save();return pause();
  }
}
function cancel(){input=null;aim=null}
const pos=e=>({x:e.clientX,y:e.clientY});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function find(objects,p,size,allow=()=>true){
  let id=-1,d=Math.max(23,view.scale*1.25);
  objects.forEach((o,i)=>{
    if(!allow(o,i))return;
    for(const height of size){
      const near=distance(p,view.at(o.x,height,o.z));
      if(near<d){d=near;id=i}
    }
  });return id;
}
function pointerDown(e){
  if(input||modal||!m||m.phase==='break'||e.button>0)return;
  const p=pos(e),plan=m.phase==='plan',b=e.target.closest('button');
  function hold(kind,id){
    input={kind,id,began:performance.now(),start:p,pointer:e.pointerId,path:[]};
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  if(b){
    if(b.id==='shoot'){
      if(m.flight)return;
      if(!m.ready)return event('locked');
      hold('shot');aim={x:m.gk.x>=0?-3.15:3.15,bend:0};
    }else if(b.dataset.player&&!m.flight){
      const id=Number(b.dataset.player);
      if(id!==m.owner)hold('pass',id);
    }
    return;
  }
  const id=find(m.players,p,[1.9,1,-.48]);
  if(plan){if(id!==-1)hold('path',id);return}
  const g=view.at(0,1.45,-12),gw=view.at(4,1.45,-12).x-g.x;
  if(Math.abs(p.x-g.x)<gw+12&&Math.abs(p.y-g.y)<Math.max(25,view.scale*1.48)){
    m.shoot((p.x-g.x)/gw*4);return;
  }
  const bot=find(m.bots,p,[.4,1.54],q=>q.state==='up'||q.state==='warn');
  if(bot>=0){m.stun(bot);return}
  if(m.flight)return;
  if(id!==-1&&m.owner!==id){hold('pass',id);return}
  const q=view.world(p.x,p.y);
  if(Math.abs(q.x)<=11&&Math.abs(q.z)<=12){
    if(m.dashCD>0)toast('切り返しまで '+m.dashCD.toFixed(1)+'秒');
    else m.cut(q.x,q.z);
  }
}
function pointerMove(e){
  if(!input||e.pointerId!==input.pointer||modal)return;
  const p=pos(e),dx=p.x-input.start.x;
  if(input.kind==='path'){
    if(distance(p,input.start)<7&&!input.path.length)return;
    const to=view.world(p.x,p.y);
    const path=input.path,prev=path.at(-1)||m.players[input.id];
    if(Math.hypot(to.x-prev.x,to.z-prev.z)>.85&&path.length<55){
      path.push(to);m.route(input.id,path);
    }else m.route(input.id,[...path,to]);
  }else if(input.kind==='shot'){
    const x=clamp(dx/Math.min(60,innerWidth*.13),-1,1);
    aim=Math.abs(dx)>9?{x:x*3.45,bend:-Math.sign(dx)*(.9+1.45*Math.abs(x))}:{x:m.gk.x>=0?-3.15:3.15,bend:0};
  }
}
function pointerUp(e){
  if(!input||e.pointerId!==input.pointer||modal)return;
  pointerMove(e);
  if(input.kind==='pass')m.pass(input.id,performance.now()-input.began>=275);
  if(input.kind==='path'&&distance(pos(e),input.start)<7&&!input.path.length)m.route(input.id,[]);
  if(input.kind==='shot')m.shoot(aim.x,aim.bend);
  cancel();
}
function bind(){
  document.addEventListener('pointerdown',audio.unlock,true);
  $('sheet').addEventListener('click',e=>{const target=e.target.closest('[data-act]');if(target&&!target.disabled)handle(target.dataset.act)});
  $('start').onclick=()=>{audio.play('ui');begin(wins()===6?0:current())};
  $('guide').onclick=()=>{audio.play('ui');guide()};
  $('select').onclick=()=>{audio.play('ui');select()};
  $('pause').onclick=pause;$('sound').onclick=toggleSound;
  $('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('この画面では全画面表示を使えません')}};
  $('preset').onclick=()=>{audio.play('ui');m.formation((m.preset+1)%3);hud()};
  $('kick').onclick=start;
  $('cards').onclick=()=>{audio.play('ui');hand()};
  $('regroup').onclick=()=>{if(m.regroup())ready()};
  html('regroup',icon('route')+'再指示');html('expand',icon('expand'));html('pause',icon('pause'));
  html('passBtns',team.map((p,i)=>'<button class="slate" id="p'+i+'" data-player="'+i+'" aria-label="'+p.n+'番 '+p.name+'"></button>').join(''));
  for(const el of [$('pitch'),$('shoot'),...$('passBtns').children]){
    el.addEventListener('pointerdown',pointerDown);
    el.addEventListener('pointermove',pointerMove);
    el.addEventListener('pointerup',pointerUp);
    el.addEventListener('pointercancel',cancel);
    el.addEventListener('contextmenu',e=>e.preventDefault());
  }
  window.addEventListener('keydown',e=>{
    if(e.repeat)return;audio.unlock();
    if(e.key==='Escape')return modal?closeAction?.():pause();
    if(modal||!m)return;
    const i=['1','2','3'].indexOf(e.key);
    if(i>=0){m.pass(i,e.shiftKey);return}
    if(e.code==='Space'){e.preventDefault();if(m.phase==='plan')start();else m.shoot(m.gk.x>=0?-3.15:3.15)}
    if(e.key.toLowerCase()==='c')hand();
    if(e.key.toLowerCase()==='p')pause();
  });
  document.addEventListener('visibilitychange',()=>{
    suspended=document.hidden;prev=performance.now();
    if(suspended&&m?.phase==='play'&&!modal)pause();
  });
  window.addEventListener('resize',()=>{cancel();view.resize();view.draw(m,{aim},0)});
}
function loop(now){
  requestAnimationFrame(loop);
  let dt=clamp((now-prev)/1000,0,.11);
  if(suspended||modal)return;
  if((!m||m.phase==='plan')&&dt<1/(quiet?15:32))return;
  prev=now;
  if(m&&!modal){
    if(m.phase==='play'){
      accum+=dt*(data.slow?.65:1)*(aim?.25:input?.kind==='pass'?.56:1);
      while(accum>=1/60&&m.phase==='play'){m.step(1/60);accum-=1/60}
    }else if(m.phase==='break'&&(breakTime+=dt)>1.08)report();
    hud();
  }
  view.draw(m,{aim},quiet&&!m?0:dt);
}
async function boot(){
  const canvas=$('pitch');
  const options={antialias:true,alpha:false,powerPreference:'high-performance'};
  const gfx=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options);
  let light=null;
  if(!gfx){
    const {loadLight}=await import('./light.js');
    light=await loadLight(canvas);
    canvas.setAttribute('aria-label','サッカーピッチ（軽量表示）');
  }
  view=new View(canvas,$('fx'),light);bind();sound();menu();
  view.draw(null,{},0);$('load').hidden=true;requestAnimationFrame(loop);
}
boot().catch(err=>{
  console.error(err);
  $('load').innerHTML='<b>ゲームを起動できませんでした</b><p>通信環境を確認して、もう一度お試しください。</p><button class="slate" onclick="location.reload()">再読み込み</button>';
  $('load').style.font='bold 15px sans-serif';
});
