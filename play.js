import {Game,chapters,gears,roster,cards,pi,key,bearing,dist,delta,clamp} from './game.js';
import {Stadium} from './camera.js';
import {sound} from './sound.js';

const $=id=>document.getElementById(id);
const field=$('field'),deck=$('deck'),header=$('header'),hint=$('hint'),assist=$('assist'),panel=$('panel'),notify=$('notify');
const icons={
 bolt:'<path fill="currentColor" stroke="none" d="M11 1h11L13 10h7L4 24l5-11H3z"/>',
 menu:'<path d="M3 5h18M3 12h18M3 19h18"/>',
 help:'<circle cx="12" cy="12" r="10"/><path d="M9 8a3 3 0 1 1 4 3c-1 .5-1 1.5-1 2M12 17v.2"/>',
 move:'<circle cx="15" cy="4" r="2" fill="currentColor"/><path d="M4 10l3-3h5l4 5 5-1M12 7l-3 7 6 2-2 6M9 14l-4 5H1"/>',
 pass:'<circle cx="6" cy="17" r="4"/><path d="M8 6q8-5 14 5M22 5v6h-6M3 8l1-1M10 20h7"/>',
 shoot:'<circle cx="13" cy="11" r="8"/><circle cx="13" cy="11" r="3"/><path d="M13 1v4M13 17v5M3 11h4M19 11h4M2 22l6-6"/>',
 tackle:'<path d="M12 2L3 5v5q1 8 9 12 8-4 9-12V5zM8 12l3 3 5-6"/>',
 card:'<path d="M4 5L21 2l1 16-13 4zM3 10l-1 8 4 1M14 7l-2 5 5-1-3 5"/>',
 end:'<path d="M3 11h15M12 5l6 6-6 6M22 4v15"/>',
 list:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 6 0 1 1 14 0v2zM16 4a4 4 0 0 1 0 7M19 14q4 1 3 7h-3"/>',
 ball:'<circle cx="12" cy="12" r="10" fill="white" stroke="#09152d"/><path fill="#0b132a" stroke="none" d="M12 7l5 4-2 5H9l-2-5zm-4-4h8l-4 2zM2 9l4 2-3 4zm20 0-4 2 3 4zM5 19l4-1 1 4zm14 0-4-1-1 4z"/>',
 undo:'<path d="M3 4v7h7M3 11a9 8 0 1 1 3 8"/>',
 back:'<path d="M11 4l-8 8 8 8M4 12h17"/>',
 close:'<path d="M5 5l14 14M19 5L5 19"/>',
 goal:'<path d="M2 18V6h20v12M6 18v-8h12v8M12 21v-7M9 17l3-3 3 3"/>',
 check:'<path d="M3 12l6 6L21 5"/>',
 run:'<path d="M4 5l6 7-6 7M13 5l6 7-6 7"/>',
};
const icon=(n,cls='')=>'<svg aria-hidden="true" class="'+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+icons[n]+'</svg>';
const btn=(cmd,html,cls='',disabled=false,name='')=>'<button type="button" data-cmd="'+cmd+'" class="'+cls+'" '+(disabled?'disabled ':'')+(name?'aria-label="'+name+'" title="'+name+'"':'')+'>'+html+'</button>';
const pad=n=>String(n).padStart(2,'0');
const portrait=id=>'<span class="portrait" style="background-position:'+id%8*100/7+'% '+(58+Math.floor(id/8))*100/60+'%"></span>';
const saveKey='breakline.11.v1';
let prefs={stars:Array(6).fill(0),gear:Array(11).fill(0),order:[0,1,2,3,4,5],sound:true,slow:false,stage:0};
try{Object.assign(prefs,JSON.parse(localStorage.getItem(saveKey)||'{}'))}catch{}
function save(){try{localStorage.setItem(saveKey,JSON.stringify(prefs))}catch{}}
sound.enable(prefs.sound);
const view=new Stadium($('scene'),$('overlay'));
let m,s,toastTimer,pointer,frameAt=0,lastInput=0;
const resetState=()=>({mode:'look',tilt:0,tr:null,progress:0,busy:false,event:null,target:-1,kind:'ground',aim:0,duel:null,dest:null,passIds:[]});
const pulse=()=>{lastInput=performance.now();frameAt=0};
function toast(msg='',ms=1100){
 clearTimeout(toastTimer);notify.innerHTML=msg;
 if(msg)toastTimer=setTimeout(()=>notify.innerHTML='',ms);
}
function start(stage){
 if(panel.open)panel.close();
 prefs.stage=stage;save();
 m=new Game(stage,prefs.gear,prefs.order);s=resetState();view.last=null;
 sound.mode('blue');toast();ui();
}
function look(){
 Object.assign(s,{mode:'look',tilt:0,tr:null,target:-1,dest:null,paths:null});
 ui();
}
function nearby(a=m.active){
 return m.blues.filter(q=>q!==a).sort((x,y)=>dist(a,x)-dist(a,y)||x.id-y.id);
}
function playerButton(p){
 let bars='';
 for(let i=0;i<p.max;i++)bars+='<i class="'+(i<p.ap?'on':'')+'"></i>';
 const content=portrait(p.id)+'<span><b>'+p.num+'</b><small>'+(p.stopped?'STOP':p.role+' · '+p.ap)+'</small></span><div class="meter">'+bars+'</div>'+(p===m.holder?icon('ball','ball'):'');
 return btn('unit:'+p.id,content,'player '+(p===m.active?'pick':''),false,p.num+'番 '+p.name+' エネルギー'+p.ap+'/'+p.max);
}
function guidance(){
 const a=m.active;
 if(s.mode==='pass')return s.tr.error==='壁に当たる'&&s.kind==='ground'?'低い壁にはロブを試そう':'受け手とパスの高さを選ぼう';
 if(s.mode==='shot')return (m.direct===a.id?'ダイレクト！ ':'')+'赤い守備範囲を外して狙おう';
 if(s.mode==='move')return a.stopped?'このターンは行動不能':'行き先をタップ ・ 赤は迎撃の危険';
 if(a.stopped)return a.num+'番は行動不能。別の味方に切り替えよう';
 if(!m.controlling)return m.stealCost()?'奪える距離！「奪う」でボールを取り返す':'相手の近くへ移動か、正面を向いて迎撃';
 if(a!==m.holder)return m.runners.some(r=>r.id===a.id)?'次のパスで走り込み ・ ボールは'+m.holder.num+'番':'走り込む方向をドラッグで決めよう';
 if(m.stage===0&&m.direct===1)return '左隅へダイレクトシュートを狙おう';
 if(m.stage===0&&m.turn===1&&!m.stats.passes&&a.x===0&&a.z===8)return '<i>TIP</i>7番へロブパスで壁を越そう';
 if(m.direct===a.id)return '今ならダイレクトで消費−1・射程アップ';
 if(a.z>7)return '味方とつないでゴールへ ・ 横ドラッグで見回す';
 return 'ゴールを狙え ・ ドラッグで見回す';
}
function ui(){
 const a=m.active,has=a===m.holder,back=btn('back',icon('back')+'戻る','return');
 header.innerHTML=btn('menu',icon('bolt')+'<b>BREAK<span>LINE</span></b><div class="stage"><b>STAGE '+pad(m.stage+1)+'</b><br>'+m.spec.name+'</div>','brand',false,'試合メニュー')+
 '<div class="turn"><b>TURN</b><em>'+pad(m.turn)+'</em><small>/ '+pad(m.spec.limit)+'</small></div>'+btn('help',icon('help'),'',false,'遊び方')+btn('menu',icon('menu'),'',false,'メニュー');
 assist.innerHTML='';hint.innerHTML=s.busy?'':guidance();field.dataset.mode=s.mode;
 const team=[a,...(m.controlling&&!has?[m.holder]:[]),...nearby().filter(q=>q!==m.holder)].slice(0,3);
 const squad='<div class="team">'+team.map(playerButton).join('')+btn('team',icon('list')+'<small>全11人</small>','all')+'</div>';
 const cmds=(html,withTeam=false)=>{deck.innerHTML=(withTeam?squad:'')+'<div class="commands '+(withTeam?'':'full')+'">'+html+'</div>'};
 const undo=btn('undo',icon('undo')+'1歩戻す','',!m.history.length);
 const goal=btn('goal',icon('goal')+'正面','ghost',false,'ゴール方向を向く');
 if(s.busy){
   const msg=s.duel?'赤い的をタップしてかわす！':m.phase==='red'?'相手のターン':m.phase==='end'?'試合終了':'プレー中';
   deck.innerHTML='<div class="wait">'+(s.duel?'<em>BREAK!</em>':'')+msg+'</div>';
   if(m.phase==='red')assist.innerHTML='<div class="right">'+btn('skip',icon('run')+'早送り')+'</div>';
 }else if(s.mode==='look'){
   cmds(btn('move',icon('move')+'移動','',a.stopped||!a.ap)+
      (has?btn('pass',icon('pass')+'パス','go',a.stopped||!a.ap)+btn('shot',icon('shoot')+'シュート','yellow',a.stopped):
       m.controlling?btn('auto',icon('run')+(m.runners.some(r=>r.id===a.id)?'走行解除':'走り込み'),'yellow',a.stopped||!a.ap)+btn('holder',icon('ball')+m.holder.num+'番へ','go'):btn('steal',icon('tackle')+'奪う','yellow',a.stopped))+
      btn('skills',icon('card')+'作戦')+btn('turn',icon('end')+'ターン終了','end'),true);
   const status=[m.runners.length?'走行予約 '+m.runners.map(r=>'#'+m.units[r.id].num).join(' '):'',a.ghost?'すり抜け':a.power?'ブレイカー':'',m.pair?'リターン':m.press?'ハイプレス':''].filter(Boolean).join(' / ');
   assist.innerHTML=(m.history.length?undo:status?'<span class="ribbon">'+status+'</span>':'')+'<div class="right">'+goal+'</div>';
 }else if(s.mode==='move'){
   const p=s.dest,c=p?.steps.length||0;
   const remaining=a.ap-c;
   assist.innerHTML='<div class="ribbon"><b>#'+a.num+'　'+a.ap+' → '+remaining+'</b>　'+(p?.risk?'迎撃注意':remaining>=2?'迎撃待機可':'迎撃不可')+'</div><div class="right">'+goal+'</div>';
   cmds(back+undo+btn('step',icon('move')+'前へ1歩','go',!a.ap||a.stopped)+btn('run',icon('check')+(c?c+'歩進む':'移動決定'),'yellow',!c));
 }else{
   const tr=s.tr,pass=s.mode==='pass';
   const opt=(kind,name)=>btn('kind:'+kind,name,kind===s.kind?'pick':'');
   const call=btn('kick',icon(pass?'pass':'shoot')+(pass?'蹴る':'打つ'),'yellow',!!tr.error);
   if(pass)cmds(back+btn('targets','<em>#'+m.units[s.target].num+'</em><span class="sub">パス先変更</span>','go')+opt('ground','ゴロ')+opt('lob','ロブ')+call);
   else cmds(back+opt('left','左カーブ')+opt('straight','直線')+opt('right','右カーブ')+call);
   const msg=tr.error||(tr.block==='save'?'GKの守備範囲':tr.block==='cut'?'カットの危険':pass?'パスコースあり':'射線クリア');
   const slider='<div class="right">'+btn('left','左隅')+'<input type="range" min="-140" max="140" step="1" value="'+Math.round(s.aim*100)+'" aria-label="シュートの狙い">'+btn('right','右隅')+'</div>';
   assist.innerHTML='<div class="ribbon"><b>'+a.ap+' − '+tr.cost+'</b>　<span id="prediction">'+msg+'</span></div>'+(pass?'<div class="right">'+btn('targets',icon('list')+'パス先')+'</div>':slider);
 }
 view.resize();pulse();
}
function change(id){
 if(m.choose(id)){sound.play('select');look()}
}
function openMove(){
 s.mode='move';s.tilt=0;s.dest=null;s.paths=m.paths();ui();
}
function passTo(id){
 const a=m.active;
 if(!m.blues[id]||a.id===id||a!==m.holder)return;
 s.mode='pass';s.target=id;s.kind='ground';preview();
}
function preview(redraw=true){
 s.tr=s.mode==='pass'?m.trace(m.units[s.target],s.kind):m.shot(s.aim,s.kind);
 if(redraw)ui();else{
  const tr=s.tr;$('prediction').textContent=tr.error||(tr.block==='save'?'GKの守備範囲':tr.block==='cut'?'カットの危険':'射線クリア');
  deck.querySelector('[data-cmd="kick"]').disabled=!!tr.error;pulse();
 }
}
function step(side=0){
 const a=m.active,heading=Math.round((a.face+side)/(pi/2))*pi/2;
 const p={x:a.x+Math.round(Math.sin(heading)),z:a.z+Math.round(Math.cos(heading))};
 if(a.ap&&m.open(p)&&!a.stopped)play(m.move(p),true);
 else toast(a.ap?'その先には進めない':'エネルギー不足');
}
function dialog(title,body,eng='',lock=false){
 panel.innerHTML='<h2>'+(eng?'<em>'+eng+'</em>':'')+title+(lock?'':btn('close',icon('close'),'',false,'閉じる'))+'</h2>'+body;
 panel.dataset.lock=String(lock);if(!panel.open)panel.showModal();panel.scrollTop=0;
}
const row=(...items)=>'<div class="row">'+items.join('')+'</div>';
const list=items=>'<div class="list">'+items.join('')+'</div>';
function menu(){
 dialog('試合メニュー','<h3>STAGE '+pad(m.stage+1)+'　'+m.spec.name+'</h3><p>'+m.spec.tip+'</p>'+
 row(btn('close','試合に戻る','yellow'),btn('restart','やり直す'))+
 row(btn('team','選手一覧'),btn('help','遊び方'))+
 row(btn('config','装備とカード'),btn('stages','ステージ選択'))+
 row(btn('sound','サウンド '+(prefs.sound?'ON':'OFF')),btn('slow','回避 '+(prefs.slow?'ゆっくり':'標準'))),'BREAKLINE');
}
function stages(){
 dialog('ステージ選択','<p>試合を選ぶと初期配置からスタート。星の最高記録はこのブラウザに保存されます。</p>'+
 chapters.map((sp,i)=>btn('stage:'+i,'<b>'+pad(i+1)+'</b><span>'+sp.name+'<small>'+sp.limit+'ターン以内　'+('★'.repeat(prefs.stars[i])+'☆'.repeat(3-prefs.stars[i]))+'</small></span>','card')).join(''),'CUP');
}
function help(){
 dialog('遊び方','<h3>'+m.spec.name+'</h3><p>'+m.spec.tip+'</p><h3>1点先取 ・ '+m.spec.limit+'ターン以内</h3>'+
 '<p>ピッチをドラッグして見回します。「正面」でゴールの方を向きます。下の顔か「全11人」で選手を交代。味方を直接タップすると、ボールを持っている時はパスの準備、持っていない時は視点変更です。</p>'+
 '<h3>走る、蹴る、温存する</h3><p>黄枠の選手が操作中。顔の下の目盛りが残りエネルギー。移動は1マス1、ゴロ1、ロブ2、直線シュート3、カーブ4。受けてすぐならシュートが1安くなり、射程も延びます。赤い帯は相手GKの守備範囲です。</p>'+
 '<p>「移動」でマスをタップして確認し、もう一度タップで実行。「前へ1歩」は今の向きに最も近い縦横の方向です。移動だけなら「1歩戻す」で回復。緑の補給で＋3。補給・迎撃・キック・作戦で移動が確定します。</p>'+
 '<h3>壁、迎撃、カウンター</h3><p>低い壁はロブで越せます。高い壁の陰の敵は見えません。赤いマスは見える相手の迎撃範囲。プレスされたら赤い的をタップして回避（1消費、各選手1ターンに1回）。メニューで制限時間を延ばせます。</p>'+
 '<p>敵の方を向き、2以上残してターン終了。射程内で敵が動くと自動で迎撃します。奪われても隣まで走れば奪い返せます。背後からは1、正面は2消費です。</p>'+
 '<h3>作戦</h3><p>各選手の固有技は1試合に1回。カードは全員で待ち時間を共有。ボールを持たない味方を選び、進む方を向いて「走り込み」を押すと、次のパス成功で最大3歩進みます。2人まで予約でき、壁に当たると自動で方向転換。受け手に選んだ選手は走りません。ターン終了やロストで予約解除。カード「リターン」でパスを出した選手も別に走ります。装備とカード順は試合メニューから変更できます。</p>'+
 '<p>キーボードはWASDで移動、左右キーで方向転換、Pでパス、Fでシュート、Escで戻る。</p>'+row(btn('close','ピッチへ','yellow')),'GUIDE');
}
function lineup(pass=false){
 const a=m.active;
 const choices=(pass?nearby():m.blues).map(q=>{
   let label=q.stopped?'行動不能':q.ap+'/'+q.max+'　'+(q===m.holder?'ボール':q.skill);
   if(pass){
    const ground=m.trace(q),lob=m.trace(q,'lob');
    label=q.stopped?'行動不能':(!ground.error&&!ground.block?'ゴロ可':!lob.error&&!lob.block?'ロブ可':ground.error||'カット注意')+' ・ '+dist(a,q).toFixed(1);
   }
   return btn((pass?'passTo:':'unit:')+q.id,portrait(q.id)+'<span><b>'+q.num+' '+q.role+'</b> '+q.name+'<small>'+label+'</small></span>',q===a?'current':'',pass&&q.stopped);
 });
 dialog(pass?'パス先を選ぶ':'操作する味方を選ぶ',list(choices)+'<p>'+(pass?'距離はマス単位。見えていない相手にカットされることがあります。':'数字は残量と上限。選手の切り替えは無料です。')+'</p>',pass?'PASS':'XI');
}
function tactics(){
 const a=m.active;
 dialog('作戦　#'+a.num+' '+a.name,
 '<p>残り <strong>'+a.ap+' / '+a.max+'</strong>　毎ターン＋'+a.regen+'　迎撃射程 '+a.range+'</p>'+
 btn('skill',portrait(a.id)+'<span>'+a.skill+'　'+(a.used?'使用済み':'試合に1回')+'<small>'+a.desc+'</small></span>','card',a.used||a.stopped)+
 '<h3>戦術カード '+(m.cool?'　あと'+m.cool+'ターン':'')+'</h3>'+
 m.hand.map(i=>{const card=cards[i];return btn('card:'+i,'<b>−'+card.cost+'</b><span>'+card.name+'　待ち'+card.wait+'ターン<small>'+card.desc+'</small></span>','card',!!m.cool||a.ap<card.cost||a.stopped)}).join('')+
 '<p>使用後、山札の末尾へ。次は「'+cards[m.deck[3]].name+'」。</p>','PLAY');
}
function config(scroll=0){
 dialog('装備とカード順','<p>選手を押して装備を変更。左は最大量、右は毎ターンの回復量。設定は次の試合から有効です。</p>'+
 list(m.blues.map(q=>{const g=gears[prefs.gear[q.id]],r=roster[q.id];return btn('gear:'+q.id,portrait(q.id)+'<span>#'+q.num+' '+g.name+'<small>'+ (r.max+g.max)+' ／ ＋'+(r.regen+g.regen)+'</small></span>')}))+
 '<h3>カードを押して先頭に移動</h3><p>上から3枚が最初の手札になります。</p>'+
 prefs.order.map((id,i)=>btn('order:'+id,'<b>'+pad(i+1)+'</b><span>'+cards[id].name+'<small>'+cards[id].desc+'</small></span>','card')).join('')+
 row(btn('close','閉じる'),btn('restart','この設定で再開','yellow')),'GEAR');
 panel.scrollTop=scroll;
}
function results(){
 const win=m.outcome==='goal',n=m.stage,stars=m.stars;
 if(win){prefs.stars[n]=Math.max(prefs.stars[n],stars);save()}
 const msg=win?(n===5?'決勝ゴール！':'ステージクリア'):m.outcome==='limit'?'ターン上限に到達':'カウンターで失点';
 const recap=win?'クリア ★　'+m.spec.par+'ターン以内 '+(m.turn<=m.spec.par?'★':'☆')+'　ロストなし '+(m.stats.losses?'☆':'★'):m.spec.tip;
 dialog(m.spec.name,'<div class="hero"><em>'+(win?'GOAL!':'FULL TIME')+'</em><h3>'+msg+'</h3><div class="stars">'+('★'.repeat(stars)+'☆'.repeat(3-stars))+'</div>'+
 '<p>'+m.turn+'ターン　パス '+m.stats.passes+'　回避 '+m.stats.evades+'　迎撃 '+m.stats.stops+'</p><p>'+recap+'</p></div>'+
 row(btn('restart','再挑戦',win?'':'yellow'),btn('stages','試合一覧'),win&&n<5?btn('stage:'+(n+1),'次の試合','yellow'):''),
 'STAGE '+pad(n+1),true);
}
function confirmTurn(){
 const n=m.blues.filter(q=>!q.stopped&&q.ap>=2&&!q.fired).length;
 dialog('ターン終了','<p>'+ (m.turn===m.spec.limit?'最終ターンです。得点なしで終えると敗北です。':'迎撃できる選手は'+n+'人。敵の進路を向き、2以上残した選手が自動で反応します。')+'</p>'+row(btn('close','戻る'),btn('end','終了する','yellow')),'TURN '+pad(m.turn));
}
function clock(ms){
 return new Promise(resolve=>{
   s.timer={len:ms,last:performance.now(),elapsed:0,resolve};s.progress=0;pulse();
 });
}
async function animate(e){
 s.event=e;s.progress=0;
 const q=m.units[e.id],n=q?.num;
 const show=(msg,ms)=>{toast(msg,ms);return clock(ms)};
 switch(e.type){
 case 'move':{
   if(e.id<11)sound.play('move');
   const seen=e.id<11||m.sees(m.active,q);
   return clock(seen?e.id<11?205:172:40);
 }
 case 'run':return show(n+'番が走り込む！',430);
 case 'duel':{
   sound.play('duel');toast('プレス！',560);
   s.duel={id:e.enemy,start:performance.now(),len:prefs.slow?4100:1750};ui();
   await clock(s.duel.len);
   const hit=s.duel.hit;s.duel=null;ui();return !!hit;
 }
 case 'evade':sound.play('evade');return show('<em>BREAK!</em>　突破',560);
 case 'stop':sound.play('tackle');return show(n+'番が足止めされた',740);
 case 'battery':sound.play('battery');return show('補給 ＋3',510);
 case 'guard':m.selected=e.id;sound.play('guard');return show(n+'番が迎撃！',640);
 case 'kick':sound.play(e.shot&&e.volley?'volley':'kick');return clock(380+e.distance*73);
 case 'receive':sound.play('receive');return show('#'+n+'　パス成功',350);
 case 'take':{
   const msgs={save:'キーパーがセーブ',counter:'ボールを奪われた',cut:'パスカット！',press:'プレスでロスト',steal:'奪い返した！',guard:'インターセプト！'};
   sound.play('tackle');return show(msgs[e.why],790);
 }
 case 'skill':sound.play('skill');return show(q.skill+'！',680);
 case 'card':sound.play('card');return show(cards[e.card].name,630);
 case 'turn':sound.mode(e.red?'red':'blue');s.fast=false;ui();return show(e.red?'相手のターン':'自分のターン　'+m.turn,650);
 case 'goal':sound.mode('goal');return show('<em>GOAL!</em>'+(e.volley?'　ダイレクト':''),1420);
 case 'limit':case 'conceded':sound.mode('silent');sound.play('fail');return show(e.type==='conceded'?'失点…':'試合終了',850);
 }
}
async function play(events,moving=false){
 if(s.busy)return;
 s.busy=true;s.tr=null;s.target=-1;s.dest=null;s.fast=false;s.tilt=0;ui();toast();
 try{
   let step=events.next();
   while(!step.done)step=events.next(await animate(step.value));
 }finally{
   s.busy=false;s.event=null;s.timer=null;toast();
   if(m.outcome){pulse();deck.innerHTML='<div class="wait">試合終了</div>';results()}
   else if(moving&&!m.active.stopped&&m.active.ap)openMove();
   else look();
 }
}
function frame(now){
 requestAnimationFrame(frame);
 if(document.hidden)return;
 if(panel.open&&frameAt)return;
 const t=s.timer;
 if(t){
  const dt=clamp(now-t.last,0,s.duel?100:175);
  t.last=now;t.elapsed+=dt*(s.fast?5:1);
  s.progress=clamp(t.elapsed/t.len,0,1);
  if(s.duel)s.duel.start=now-t.elapsed;
 }
 if(now-frameAt<(t||now-lastInput<650?16:54)&&frameAt)return;
 frameAt=now;view.draw(m,s,now);
 if(t&&s.progress===1){s.timer=null;t.resolve()}
}
function handle(action){
 const [cmd,arg]=action.split(':'),id=Number(arg),a=m.active;
 if(s.busy){if(cmd==='skip')s.fast=true;return}
 sound.unlock();
 if(cmd==='close'){panel.close();return}
 const simple={help,menu,stages,config:()=>config(),team:()=>lineup(),targets:()=>lineup(true),turn:confirmTurn,skills:tactics};
 if(simple[cmd]){simple[cmd]();return}
 if(cmd==='sound'){prefs.sound=!prefs.sound;sound.enable(prefs.sound);save();menu();return}
 if(cmd==='slow'){prefs.slow=!prefs.slow;save();menu();return}
 if(cmd==='gear'||cmd==='order'){
   const scroll=panel.scrollTop;
   if(cmd==='gear')prefs.gear[id]=(prefs.gear[id]+1)%gears.length;
   else prefs.order=[id,...prefs.order.filter(x=>x!==id)];
   save();config(scroll);return;
 }
 if(cmd==='restart'){
   dialog('試合をやり直す','<p>現在の配置をリセットし、選んだ装備とカード順で最初から始めます。</p>'+row(btn('close','戻る'),btn('stage:'+m.stage,'やり直す','yellow')),'RESET');return;
 }
 if(panel.open)panel.close();
 switch(cmd){
 case 'unit':change(id);break;
 case 'holder':change(m.owner);break;
 case 'auto':{
   if(!m.orderRun()){toast('走り込みは2人まで');break}
   const r=m.runners.find(r=>r.id===a.id);
   toast(r?'次のパスで'+(r.dx?(r.dx===1?'右へ':'左へ'):(r.dz===1?'後方へ':'前方へ'))+'最大3歩':'走り込み解除',1400);
   sound.play('ready');ui();break;
 }
 case 'stage':start(id);sound.play('whistle');break;
 case 'back':sound.play('cancel');look();break;
 case 'undo':if(m.undo()){sound.play('cancel');s.mode==='move'?openMove():look()}break;
 case 'move':if(a.ap&&!a.stopped){openMove();sound.play('select')}break;
 case 'step':step();break;
 case 'run':if(s.dest)play(m.move(s.dest),true);break;
 case 'pass':{
   const good=nearby().filter(q=>!q.stopped&&q.z<a.z&&(!m.trace(q).error||!m.trace(q,'lob').error));
   passTo(!m.stage&&a.id===0&&a.z===8?1:(good[0]||nearby()[0]).id);sound.play('select');break;
 }
 case 'passTo':passTo(id);break;
 case 'shot':if(a===m.holder){s.mode='shot';s.aim=0;s.kind='straight';preview();sound.play('ready')}break;
 case 'left':case 'right':s.aim=cmd==='left'?-1.4:1.4;preview();break;
 case 'kind':s.kind=arg;preview();sound.play('select');break;
 case 'kick':if(!s.tr?.error)play(m.kick(s.mode==='pass'?s.target:{x:s.aim},s.kind));break;
 case 'goal':m.turnFace(bearing(a,{x:0,z:-.58}));s.tilt=0;if(s.mode==='move')openMove();pulse();break;
 case 'steal':if(!m.stealCost())toast('相手の隣に移動しよう');else if(m.stealCost()>a.ap)toast('エネルギー不足');else play(m.steal());break;
 case 'skill':play(m.skill());break;
 case 'card':play(m.card(id));break;
 case 'end':play(m.enemy());break;
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-cmd]');
 if(b&&!b.disabled)handle(b.dataset.cmd);
});
panel.addEventListener('cancel',e=>{if(panel.dataset.lock==='true')e.preventDefault()});
panel.addEventListener('close',()=>{pulse();if(m.outcome&&!panel.open)results()});
assist.addEventListener('input',e=>{if(e.target.tagName==='INPUT'){s.aim=e.target.value/100;preview(false)}});
field.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.target.closest('button,input')||panel.open)return;
 sound.unlock();
 if(s.busy){
   const d=s.duel;
   if(d&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<d.r+18){d.hit=true;s.timer.elapsed=s.timer.len}
   return;
 }
 field.setPointerCapture(e.pointerId);pointer={x:e.clientX,y:e.clientY,angle:m.active.face,tilt:s.tilt,aim:s.aim};
});
field.addEventListener('pointermove',e=>{
 if(!e.isPrimary||!pointer||s.busy)return;
 const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
 if(!pointer.drag&&Math.hypot(dx,dy)<6)return;
 pointer.drag=true;
 if(s.mode==='shot'){
  s.aim=clamp(pointer.aim+dx*4/field.clientWidth,-1.4,1.4);assist.querySelector('input').value=s.aim*100;preview(false);
 }else if(s.mode!=='pass'){
  m.turnFace(pointer.angle+dx*3.65/Math.min(860,field.clientWidth));
  s.tilt=clamp(pointer.tilt+dy*1.15/field.clientHeight,s.mode==='move'?-.24:-.32,s.mode==='move'?.28:.54);
  pulse();
 }
});
field.addEventListener('pointercancel',()=>pointer=null);
field.addEventListener('pointerup',e=>{
 if(!pointer||!e.isPrimary)return;
 const drag=pointer.drag;pointer=null;
 if(s.busy)return;
 const x=e.clientX,y=e.clientY;
 if(drag){
   if(s.mode==='move'){s.paths=m.paths();s.dest=s.dest?s.paths.get(key(s.dest)):null;ui()}
   return;
 }
 if(s.mode==='move'){
   const q=view.floor(x,y),dest=q&&s.paths.get(key(q));
   if(!dest?.steps.length||m.blocked(m.active,q,true)){toast('見えるマスを選ぼう',700);return}
   if(s.dest&&key(s.dest)===key(dest)){play(m.move(dest),true);return}
   s.dest=dest;ui();sound.play('select');return;
 }
 if(s.mode==='shot'){
   const l=view.project(-1.4,.75,-.58),r=view.project(1.4,.75,-.58);
   s.aim=clamp((x-l.x)*2.8/(r.x-l.x)-1.4,-1.4,1.4);preview();return;
 }
 const hit=view.targets?.find(t=>t.id<11&&Math.hypot(t.x-x,t.y-y)<=t.r);
 if(hit){
   if(m.active===m.holder)passTo(hit.id);else change(hit.id);
 }else if(s.mode==='look')toast('ドラッグで見回す ・ 移動でマス表示',1050);
});
window.addEventListener('keydown',e=>{
 if(panel.open||s.busy||e.metaKey||e.altKey||e.ctrlKey||e.target.tagName==='INPUT')return;
 const k=e.key.toLowerCase();
 if(k==='escape'){s.mode==='look'?menu():look();return}
 if(k==='enter'&&s.tr&&!s.tr.error){e.preventDefault();handle('kick');return}
 if(s.mode==='shot'||s.mode==='pass')return;
 if(k==='arrowleft'||k==='arrowright'){
   e.preventDefault();m.turnFace(m.active.face+(k==='arrowleft'?1:-1)*pi/4);pulse();
   if(s.mode==='move')openMove();return;
 }
 if('wasd'.includes(k)&&k.length===1)step(({w:0,a:pi/2,s:pi,d:-pi/2})[k]);
 if(k==='p'||k==='f')handle(k==='p'?'pass':'shot');
});
window.addEventListener('resize',()=>{view.resize();pulse()});
new ResizeObserver(()=>{view.resize();pulse()}).observe(field);
document.addEventListener('visibilitychange',()=>{if(s.timer)s.timer.last=performance.now();pulse()});
start(prefs.stage);
requestAnimationFrame(frame);
