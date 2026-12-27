// Same world coordinates as the pitch. The wide layout rotates the board so
// play proceeds left to right. Numbers remain upright at either orientation.
import {bearing,key,clamp,dist,pi} from './game.js?v=12';
import {costPreview} from './preview.js';
const el=id=>document.getElementById(id);
const white='#f3fdff',cyan='#58f4ff',gold='#ffdd42',red='#ff5665',navy='#08152a',green='#baff64';
const at=(x,z)=>({x,z});
const keeper=m=>({id:30,num:1,name:'キーパー',x:m.keeper,z:-.08,face:0});
const fit=(canvas,wide,zoom=1)=>{
 const parent=canvas.parentElement,cols=wide?26.5:17.6,rows=wide?17.6:26.5;
 const side=Math.min(parent.clientWidth/cols,parent.clientHeight/rows)*zoom;
 const w=side*cols,h=side*rows,dpr=clamp(devicePixelRatio,1.5,2.5);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.style.width=w+'px';canvas.style.height=h+'px';
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
 }
 const c=canvas.getContext('2d');
 c.setTransform(canvas.width/cols,0,0,canvas.height/rows,0,0);
 c.clearRect(0,0,cols,rows);
 const xy=p=>wide?[25.25-p.z,p.x+8.8]:[p.x+8.8,p.z+1.25];
 const index=(x,y)=>wide?at(Math.round(y/side-8.8),Math.round(25.25-x/side)):at(Math.round(x/side-8.8),Math.round(y/side-1.25));
 return {c,xy,side,index,wide};
};
function pitch(pad,m,opts){
 const {c,xy,wide}=pad,{mini,plans=[],focus,unit,mode,path,tr,e,k}=opts;
 c.lineJoin='round';c.lineCap='round';c.textAlign='center';c.textBaseline='middle';
 const box=(p,dx,dz,col,border,lw=.05)=>{
   const [x,y]=xy(p),w=wide?dz:dx,h=wide?dx:dz;
   if(col){c.fillStyle=col;c.fillRect(x-w/2,y-h/2,w,h)}
   if(border){c.strokeStyle=border;c.lineWidth=lw;c.strokeRect(x-w/2,y-h/2,w,h)}
 };
 const circ=(p,r,col,border,lw=.06)=>{
   c.beginPath();c.arc(...xy(p),r,0,pi*2);
   if(col){c.fillStyle=col;c.fill()}
   if(border){c.strokeStyle=border;c.lineWidth=lw;c.stroke()}
 };
 const stroke=(pts,col,width=.08,fill=false)=>{
   c.beginPath();for(const p of pts)c.lineTo(...xy(p));
   if(fill){c.fillStyle=col;c.fill()}else{c.strokeStyle=col;c.lineWidth=width;c.stroke()}
 };
 const text=(p,v,col,sz=.58)=>{
   const [x,y]=xy(p);c.font='bold '+sz+'px Arial,sans-serif';c.fillStyle=col;c.fillText(v,x,y+.03);
 };
 const arrow=(p,q,color,size=.33)=>{
   if(dist(p,q)<.05)return;
   const r=bearing(p,q);
   stroke([q,...[.55,-.55].map(t=>at(q.x-Math.sin(r+t)*size,q.z-Math.cos(r+t)*size))],color,0,true);
 };
 const center=at(0,12);
 box(center,17,25,'#0f4b4c');
 for(let i=0;i<25;i+=2)box(at(0,i),17,1,'#125458');
 if(!mini){
   for(let x=-7.5;x<8;x++)stroke([at(x,-.5),at(x,24.5)],'#84e1dd3d',.03);
   for(let z=.5;z<24;z++)stroke([at(-8.5,z),at(8.5,z)],'#84e1dd3d',.03);
 }
 const chalk='#b8f5eb9c',width=mini?.11:.073;
 box(center,17,25,null,chalk,width);
 stroke([at(-8.5,12),at(8.5,12)],chalk,width);circ(center,2.45,null,chalk,width);circ(center,.12,chalk);
 for(const own of [false,true]){
   const z=own?24.5:-.5,d=own?-1:1,tone=own?cyan:red;
   box(at(0,z+1.75*d),10,3.5,null,chalk,width);box(at(0,z+.64*d),5,1.28,null,chalk,width);
   box(at(0,z-.31*d),3.28,.62,tone+'66',tone,mini?.21:.1);
 }
 if(!mini){
   const threatUnits=focus.id>=11?[focus]:m.reds;
   for(let z=0;z<25;z++)for(let x=-8;x<=8;x++){
     const p=at(x,z),q=opts.paths.get(key(p));
     const risk=threatUnits.some(t=>t.id!==30&&m.canReact(t,p));
     const friendly=mode==='watch'&&m.canReact(unit,p);
     if(mode==='move'&&q?.steps.length)box(p,.94,.94,'#33f7ff36','#50edfb97',.047);
     if(friendly)box(p,.94,.94,'#a4f66549',green,.05);
     if(risk){
       box(p,.92,.92,'#ff4b5c54','#ff8a96',.045);
       for(let i=-1;i<2;i++){
         const j=i*.375;
         stroke([at(x-.44+Math.max(0,j),z+.44+Math.min(0,j)),at(x+.44+Math.min(0,j),z-.44+Math.max(0,j))],'#ff879577',.072);
       }
     }
   }
 }
 for(const b of m.walls){
   const col=['#ff9839','#7c8bad','#ae6829'][b.type];
   if(mini){box(b,.96,.96,col);continue}
   box(b,.96,.96,navy);
   box(b,.83,.81,b.type===1?'#556686':col,b.type===1?'#adbbca':'#ffc573',.045);
   if(b.type===1){
     box(at(b.x,b.z-.27),.79,.14,'#aabad2');
     box(at(b.x,b.z+.24),.79,.12,'#334562');
   }else if(!b.type){
     for(let i=-.24;i<.3;i+=.24)stroke([at(b.x+i-.12,b.z+.34),at(b.x+i+.12,b.z-.34)],navy,.13);
   }else for(const d of [-1,1])stroke([at(b.x-.31,b.z+d*.3),at(b.x+.31,b.z-d*.3)],'#ffc277',.115);
 }
 for(const q of m.pads){
   if(mini)circ(q,.28,green);
   else{
     box(q,.81,.81,'#112f38',green,.06);
     stroke([[.02,-.35],[-.24,.03],[-.04,.03],[-.12,.34],[.25,-.06],[.04,-.06],[.18,-.35]].map(([a,b])=>at(q.x+a,q.z+b)),green,0,true);
   }
 }
 if(!mini){
   // The orange arrows indicate objectives. Exact paths can change after tackles.
   for(const f of plans){
     if(!f.goal||mode!=='plans'&&focus.id!==f.id)continue;
     if(focus.id>=11&&focus.id!==f.id)continue;
     const p=m.units[f.id],q=f.goal;
     if(dist(p,q)<.48)continue;
     const col='#ffab72';
     const route=f.steps.length?[p,...f.steps]:[p,q];
     c.setLineDash([.23,.2]);stroke(route,col,.108);c.setLineDash([]);arrow(route.at(-2),q,col,.55);
   }
   for(const r of m.runners){
     const p=m.units[r.id],q=at(p.x+1.5*r.dx,p.z+1.5*r.dz);
     stroke([p,q],cyan,.09);arrow(p,q,cyan,.43);
   }
   if(path){
     const pts=[unit,...path.steps];
     stroke(pts,navy,.24);stroke(pts,gold,.128);
     for(const p of path.steps)circ(p,.147,gold,navy,.06);
     box(path,.91,.91,'#ffe66a61',gold,.096);
   }
   if(tr){
     const pts=tr.points.slice(0,(tr.at??64)+1);
     stroke(pts,navy,.23);stroke(pts,tr.error||tr.block?red:gold,.13);
     circ(pts.at(-1),.3,null,gold,.095);
   }
 }
 const locations=new Map();
 for(const q of [...m.units,keeper(m)]){
   const rival=q.id>=11,isActive=focus?.id===q.id;
   const p=e?.type==='move'&&q.id===e.id?at(q.x+(e.from.x-q.x)*(1-k),q.z+(e.from.z-q.z)*(1-k)):q;
   locations.set(q.id,p);
   let fill=rival?'#d92648':'#0771da',edge=rival?'#ffacb7':'#a6f8ff';
   if(q.stopped){fill='#41516a';edge='#adbbcd'}
   if(!mini){
     const a=q.face;
     stroke([[-.27,.33],[0,.68],[.27,.33]].map(([u,v])=>at(p.x+u*Math.cos(a)+v*Math.sin(a),p.z-u*Math.sin(a)+v*Math.cos(a))),isActive?gold:edge,0,true);
     if(isActive)circ(p,.63,null,gold,.1);
   }
   circ(p,mini?.53:.49,navy);
   circ(p,mini?.41:.425,mini?(isActive?gold:rival?red:cyan):fill,isActive?gold:edge,mini?.1:.06);
   if(!mini){
     text(p,q.stopped?'×':q.num,white,q.num>=10?.52:.58);
     if(!rival){
       box(at(p.x,p.z+.47),.76,.13,navy);
       if(q.ap)box(at(p.x-.35*(1-q.ap/q.max),p.z+.47),.7*q.ap/q.max,.08,q.ap>=2?cyan:gold);
     }
   }
 }
 let ball=locations.get(m.owner);
 if(e?.points)ball=e.points[Math.round(k*(e.at??e.points.length-1))];
 else ball=at(ball.x+.39,ball.z-.36);
 circ(ball,mini?.55:.29,navy);
 circ(ball,mini?.42:.217,white);
 if(!mini)circ(ball,.089,navy);
}
export function drawRadar(canvas,m,s){
 if(!canvas.parentElement.clientWidth)return;
 const e=s.event;
 const id=e?.type==='guard'?e.id:m.phase==='red'?(e?.id??e?.from):m.selected;
 pitch(fit(canvas,true),m,{mini:true,focus:m.units[id],e,k:s.progress});
}
// Planning is local until a button commits a change. Closing restores even
// a half-prepared shot or a previously selected path without spending AP.
export function openBoard(m,s,api){
 const {btn,icon,portrait,apInfo,apBars,execute}=api;
 const board=el('board');
 let unit=m.active,focus=unit,path=s.mode==='move'?s.dest:null,tr=s.tr,zoom=1,mode='move',paths=m.paths(),geo;
 let spot=path,notice='';
 const plans=m.enemyPlans?.()||[];
 const forUnit=u=>{const copy=Object.create(m);copy.selected=u.id;return copy};
 const pitchKey='マスを選ぶと移動経路と消費を表示';
 board.innerHTML='<section class="mapMain"><div id="viewport"><canvas aria-label="全選手、地形と行動範囲" id="mapField"></canvas></div></section>'+
 '<section class="mapSide"><div class="mapHead"><em>TACTICS</em> 全体マップ <small>TURN '+m.turn+'/'+m.spec.limit+'</small>'+btn('mapClose',icon('close'),'mapClose',false,'マップを閉じる')+'</div>'+
 '<div class="mapTabs">'+[['move','移動範囲'],['watch','迎撃範囲'],['plans','敵の狙い']].map(([id,label])=>btn('mapLayer:'+id,label)).join('')+btn('mapZoom','＋','mapZoom',false,'拡大・縮小')+'</div>'+
 '<div class="mapLegend"><span class="lBlue">味方</span><span class="lRed">相手</span><span class="lWhite">ボール</span><span class="lRisk">敵の迎撃</span><span class="lPad">補給</span></div>'+
 '<div id="mapIntel"></div><div id="mapOrder"></div><div class="mapSpacer"></div>'+
 '<div class="mapKey"><span>赤の斜線は相手の迎撃範囲。三角は選手の向きです。</span><span>味方を押して選び、空きマスで移動を計画。敵を押すとその選手の狙いを確認できます。</span></div></section>';
 const surface=el('mapField'),viewport=el('viewport'),intel=el('mapIntel'),orders=el('mapOrder');
 function update(){
   const wide=innerHeight<=540&&innerWidth>innerHeight;
   geo=fit(surface,wide,zoom);
   pitch(geo,m,{mode,focus,unit,paths,path,tr,plans});
 }
 function refresh(){
   const rival=focus.id>=11;
   const plan=plans.find(p=>p.id===focus.id);
   const holder=focus===m.holder?' • 保持中':'';
   const target=plan?.targetId!=null?m.units[plan.targetId]:null;
   const enemyIntel=focus.id===30?'ゴールキーパー':focus.stopped?'行動不能':focus.fired?'迎撃済み':(plan?.intent||'待機')+(target?'　→ #'+target.num:'');
   const name=focus.num+' '+focus.name;
   const forecast=path&&!rival?costPreview(forUnit(unit),{type:'move',dest:path}):null;
   let help='',details='',buttons='';
   if(rival){
     details=enemyIntel+holder;
     help=focus.id===30?'守備幅はキックの種類で変化':'移動 '+focus.steps+'マス　迎撃 '+focus.range+'マス ・ 狙いは変化します';
     buttons=btn('mapFocus','味方に戻る')+btn('mapFace','この敵を向く','yellow');
   }else{
     details=unit.role+holder+(unit.stopped?'　行動不能':unit.used?'　技使用済み':'　'+unit.skill);
     if(path){
       const r=forecast;
       help=apInfo(r,unit,path.steps.length+'歩');
       buttons=btn('mapFocus','経路を消す')+btn('mapMove',r.steps+'歩進む'+(!r.reached?'・途中まで':''),'yellow',!r.valid);
     }else if(spot){
       help=notice;
       buttons=btn('mapFocus','選択解除')+btn('mapFace','ここを向く','yellow');
     }else{
       const guard=unit.ap>=2&&!unit.stopped&&!unit.fired;
       help=mode==='plans'?'破線は敵の予測。敵を押すと役割を表示':mode==='watch'?(guard?'黄緑は自分の迎撃範囲 ・ 迎撃時に2消費':'迎撃不可 ・ 迎撃は1回、残り2以上が必要'):unit.stopped?'行動不能 ・ 他の味方を選択':pitchKey;
       buttons=btn('mapUse',unit===m.active?'ピッチへ':'この選手を操作','yellow');
       if(unit!==m.holder&&m.controlling&&!unit.stopped){
         const g=forUnit(m.holder),flat=g.trace(unit),lob=g.trace(unit,'lob');
         const kick=(!flat.error&&!flat.block)||lob.error?flat:lob;
         const passLabel=kick.error?'パスを確認':(kick.kind==='lob'?'ロブ':'ゴロ')+' −'+kick.cost;
         buttons+=btn('mapPass',passLabel,'go',m.holder.stopped);
       }else if(unit===m.holder)buttons+=btn('mapKick','パスを狙う','go',unit.stopped||!unit.ap);
     }
   }
   intel.innerHTML='<div class="focusLine '+(rival?'opponent':'')+'">'+portrait(focus.model??14)+'<span><b>#'+name+'</b><small>'+details+'</small></span>'+
    (rival?'<strong>相手</strong>':'<div class="unitCharge"><b>AP '+unit.ap+' / '+unit.max+'</b><small>毎ターン ＋'+unit.regen+'</small></div>'+apBars(unit,forecast))+'</div>'+
    '<div class="mapHint" role="status">'+help+'</div>';
   orders.innerHTML=buttons;
   for(const b of board.querySelectorAll('[data-cmd^="mapLayer:"]')){
     const on=b.dataset.cmd==='mapLayer:'+mode;
     b.classList.toggle('pick',on);b.setAttribute('aria-pressed',String(on));
   }
   board.querySelector('.mapZoom').textContent=zoom>1?'−':'＋';
   update();
 }
 const choose=u=>{unit=focus=u;paths=m.paths(u);spot=path=tr=null;notice=''};
 const recentre=p=>{
   const [x,y]=geo.xy(p);
   viewport.scrollLeft=x*geo.side-viewport.clientWidth/2;
   viewport.scrollTop=y*geo.side-viewport.clientHeight/2;
 };
 board.onclick=event=>{
   const b=event.target.closest('button');
   if(b){
     const [cmd,id]=b.dataset.cmd.split(':');
     if(cmd==='mapClose'){board.close();return}
     if(cmd==='mapLayer'){
       mode=id;
       if(mode!=='plans'||focus.id===30)choose(unit);
       else{path=tr=spot=null;focus=unit}
     }
     else if(cmd==='mapZoom'){
       zoom=zoom>1?1:1.95;refresh();recentre(focus);return;
     }
     else if(cmd==='mapFocus')choose(unit);
     else {
       board.close();
       execute(cmd,unit,path,focus.id>=11?focus:spot);
       return;
     }
   }else if(event.target===surface){
     const rect=surface.getBoundingClientRect(),p=geo.index(event.clientX-rect.left,event.clientY-rect.top);
     if(Math.abs(p.x)>8||p.z>24||p.z<0)return;
     const chosen=m.unit(p)||(dist(keeper(m),p)<.68?keeper(m):null);
     tr=path=spot=null;notice='';
     if(chosen?.id<11)choose(chosen);
     else if(chosen)focus=chosen;
     else{
       focus=unit;spot=p;const q=paths.get(key(p)),wall=m.wall(p);
       if(q?.steps.length){path=q;mode='move'}
       else notice=wall?['低い壁 ・ ロブで越えられる','高い壁 ・ 視線とキックを遮る','木箱 ・ 衝撃波で破壊できる'][wall.type]:
         unit.stopped?'行動不能':!m.open(p)?'進入不可':'移動範囲外 ・ 方向だけ変更できます';
     }
   }else return;
   refresh();
 };
 board.showModal();refresh();
 const observer=new ResizeObserver(update);observer.observe(viewport);
 const quit=e=>{if(e.key.toLowerCase()==='m'){e.preventDefault();e.stopPropagation();board.close()}};
 board.addEventListener('keydown',quit);
 board.addEventListener('close',()=>{observer.disconnect();board.removeEventListener('keydown',quit);board.onclick=null},{once:true});
}
