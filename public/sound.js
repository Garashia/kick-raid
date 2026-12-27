// BREAKLINE • the stands. All notes, foley and crowd sounds are synthesised locally.
let ctx, mix, band, effects, hiss, brass, timer, phase='silent', enabled=true;
let nextBeat=0, pulse=0, foot=0, lastGoal=-5;
const pitch=n=>440*2**((n-69)/12);
const active=()=>ctx&&enabled&&!document.hidden;
function bus(){
  const g=ctx.createGain();g.connect(mix);return g;
}
function fade(g){
  if(!g)return;
  const t=ctx.currentTime;
  g.gain.cancelScheduledValues(t);
  g.gain.setTargetAtTime(0,t,.022);
  setTimeout(()=>g.disconnect(),170);
}
function envelope(node,to,t,d,v,p,attack,hold=0){
  const g=ctx.createGain();
  g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(v,t+attack);
  if(hold)g.gain.setValueAtTime(v,t+attack+hold);
  g.gain.exponentialRampToValueAtTime(.00005,t+d);
  node.connect(g);
  if(p&&ctx.createStereoPanner){
    const lr=ctx.createStereoPanner();
    lr.pan.value=Math.min(1,Math.max(-1,p));g.connect(lr);lr.connect(to);
  }else g.connect(to);
}
function note(to,t,hz,d,v,p=0,type='sine',end=hz,attack=.004,hold=0){
  const osc=ctx.createOscillator();
  if(type==='brass')osc.setPeriodicWave(brass);
  else osc.type=type;
  osc.frequency.setValueAtTime(hz,t);
  if(end!==hz)osc.frequency.exponentialRampToValueAtTime(end,t+d*.7);
  envelope(osc,to,t,d,v,p,attack,hold);
  osc.start(t);osc.stop(t+d+.01);
}
function air(to,t,hz,end,d,v,p=0,attack=.004,hold=0,q=.7){
  const src=ctx.createBufferSource(),f=ctx.createBiquadFilter();
  src.buffer=hiss;src.loop=true;f.type='bandpass';f.Q.value=q;
  f.frequency.setValueAtTime(hz,t);
  f.frequency.exponentialRampToValueAtTime(end,t+d);
  src.connect(f);envelope(f,to,t,d,v,p,attack,hold);
  src.start(t,Math.random()*hiss.duration);src.stop(t+d+.01);
}
function horn(to,t,n,d,v,p){
  const hz=pitch(n);
  note(to,t,hz*.986,d,v,p,'brass',hz*1.004,.028,d*.37);
  note(to,t+.016,hz*1.01,d,v*.42,p-.15,'brass',hz,.031,d*.33);
  // A short reflection from the opposite stand.
  note(to,t+.124,hz,d,v*.16,-p,'triangle',hz,.03,d*.27);
}
function thump(to,t,v,p=0,hz=152){
  note(to,t,hz,.26,v,p,'sine',57);
  note(to,t,hz*1.7,.08,v*.37,p,'triangle',hz*.86);
}
function clap(to,t,v,p){
  note(to,t,213,.125,v*.27,p,'triangle',151);
  for(const i of [0,1,2])air(to,t+i*.014,1650+i*210,970,i===2?.20:.045,v*(1-i*.14),p);
}

// Eight bars in D, with gaps for the crowd's answer. Entries are sixteenth,
// top line, harmony, and length in sixteenths. Bars 9–16 use a lighter part.
const calls=[
  [[0,69,62,2],[3,71,66,1],[6,74,69,3],[11,76,69,2],[14,78,74,2]],
  [[3,76,69,1],[6,73,69,3],[12,69,64,2]],
  [],[[6,67,62,1],[9,71,67,2],[12,74,71,3]],
  [[0,78,74,3],[6,76,69,2],[10,74,66,1],[13,71,66,2]],
  [],[[0,71,67,2],[3,74,71,1],[7,79,74,3],[12,78,74,2]],
  [[0,76,73,2],[5,73,69,2],[8,69,64,4]]
];
const roots=[38,33,35,31,38,35,31,33];
const tick=60/112/4;
function rhythm(t,i){
  const step=i%16,bar=(i>>4)%16,b=bar%8,red=phase==='red';
  const root=red?[35,35,31,30][b%4]:roots[b];
  const down=step===0||step===8;
  if(down||step===6||step===11||(red&&step===14))thump(band,t,down?.117:.073);
  if(step===4||step===12)clap(band,t,.069,.25);
  if(step%2===0||red||b===7){
    const pan=step%4===0?-.39:.48;
    air(band,t+.009,6200,4250,step%4===2?.115:.062,step%4===2?.047:.027,pan);
  }
  if(step===3||step===10||step===14){
    note(band,t,step===10?309:375,.14,.041,-.25,'sine',step===10?198:234);
  }
  if([0,3,6,8,11,14].includes(step)){
    const n=root+({3:12,6:7,11:7,14:12}[step]||0),d=down?.32:.19;
    note(band,t,pitch(n),d,.088,0,'triangle',pitch(n),.01,d*.21);
  }
  if(red){
    if(step===0||step===6||step===13)horn(band,t,root+24,step===0?.48:.21,.047,-.24);
  }else if(bar<8||b%4===3){
    for(const [s,mel,low,length] of calls[b])if(step===s){
      horn(band,t,mel,tick*length+.052,.045,-.22);
      horn(band,t+.008,low,tick*length+.038,.033,.32);
    }
  }else if(step===2||step===10){
    horn(band,t,root+31,.174,.028,.32);
    horn(band,t,root+24,.174,.036,-.24);
  }
  if(!step)for(const side of [-.8,.8]){
    air(band,t,505,812,tick*25,.022,side,.55,tick*11);
  }
}
// Schedule against the audio clock, well clear of camera animation jitter.
function schedule(){
  if(!active()||!band||ctx.state!=='running')return;
  const t=ctx.currentTime;
  if(nextBeat<t)nextBeat=t+.014;
  while(nextBeat<t+.19){
    rhythm(nextBeat+(pulse%2?.009:0),pulse++);
    nextBeat+=tick;
  }
}
function restart(){
  clearInterval(timer);fade(band);band=null;
  if(!active()||!['blue','red'].includes(phase))return;
  band=bus();nextBeat=ctx.currentTime+.025;
  pulse=0;schedule();timer=setInterval(schedule,82);
}
function sync(){
  if(!ctx)return;
  if(!active()){
    fade(effects);effects=null;restart();
    ctx.suspend().catch(()=>{});return;
  }
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
  if(!effects){effects=bus();restart()}
}
function unlock(){
  if(!enabled||document.hidden)return;
  if(!ctx){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)return;
    try{ctx=new Context({latencyHint:'interactive'})}catch{return}
    mix=ctx.createDynamicsCompressor();
    mix.threshold.value=-13;mix.ratio.value=4;mix.attack.value=.005;mix.release.value=.15;
    const master=ctx.createGain();master.gain.value=.64;
    mix.connect(master);master.connect(ctx.destination);
    const harmonics=new Float32Array([0,1,.71,.49,.31,.21,.14,.056,.03]);
    brass=ctx.createPeriodicWave(new Float32Array(harmonics.length),harmonics);
    hiss=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const samples=hiss.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    document.addEventListener('visibilitychange',sync);
  }
  sync();
}
function celebrate(t){
  if(t-lastGoal<.6)return;
  lastGoal=t;
  for(const side of [-1,1]){
    air(effects,t,385,910,3.6,.157,side*.79,.25,.99);
    air(effects,t+.14,1470,1780,3.16,.086,side*.64,.51,.77);
    for(let i=0;i<6;i++){
      const freq=240+Math.random()*190;
      note(effects,t+.03*i,freq,1.2,.017,side*.73,'triangle',freq*1.86,.19,.24);
      clap(effects,t+.47+i*.187+Math.random()*.054,.062,side*.89);
    }
    note(effects,t+.61+side*.19,1740,1.14,.014,side*.82,'sine',2160,.13,.25);
  }
  for(const [dt,n,b,d] of [[.02,69,62,.24],[.18,74,66,.24],[.34,78,69,.25],[.58,81,74,.77],[1.14,78,69,.24],[1.37,81,74,.92]]){
    horn(effects,t+dt,n,d,.094,-.32);horn(effects,t+dt,b,d,.077,.24);
    thump(effects,t+dt,.14);
  }
}
function play(event,pan=0){
  if(!active()||!effects)return;
  const t=ctx.currentTime+.006,p=Math.max(-1,Math.min(1,Number(pan)||0));
  const tone=(hz,end,d,v,dt=0,shape='sine')=>note(effects,t+dt,hz,d,v,p,shape,end);
  const whoosh=(a,b,d,v,dt=0,atk=.008)=>air(effects,t+dt,a,b,d,v,p,atk);
  const chime=(notes,speed=.064,v=.11)=>notes.forEach((n,i)=>{
    tone(pitch(n),pitch(n),.28,v,i*speed,'triangle');
    tone(pitch(n+12),pitch(n+12),.12,v*.31,i*speed);
  });
  switch(event){
    case 'select':chime([81],0,.073);break;
    case 'cancel':tone(495,230,.14,.12);break;
    case 'ready':chime([69,74,78],.081);break;
    case 'move':
      foot^=1;tone(foot?212:185,87,.098,.101);
      whoosh(1800,620,.105,.127);break;
    case 'kick':case 'volley':
      thump(effects,t,.39,p,182);tone(495,164,.093,.135,0,'triangle');
      whoosh(2980,147,.215,.34);whoosh(850,2730,.33,.143,.025,.091);
      if(event==='volley'){
        whoosh(2870,430,.46,.24,.05,.08);tone(760,143,.34,.13,.016);
        chime([86,90],.04,.061);
      }break;
    case 'receive':
      tone(225,126,.156,.21);whoosh(1200,440,.134,.19);break;
    case 'tackle':case 'hit':
      thump(effects,t,.37,p,124);whoosh(3450,182,.37,.41);
      tone(364,71,.19,.18,.024,'brass');break;
    case 'duel':case 'charge':
      for(const d of [0,.145])tone(306,614,.18,.152,d,'brass');
      whoosh(234,1900,.43,.18,0,.17);break;
    case 'evade':case 'break':
      whoosh(312,3200,.32,.26,0,.072);chime([74,81,86],.058);break;
    case 'guard':
      tone(329,323,.27,.14);tone(845,804,.34,.091,.007);
      clap(effects,t,.172,p);break;
    case 'battery':chime([66,73,78,85],.059);break;
    case 'card':
      whoosh(4850,2050,.129,.18);chime([73,81],.056,.088);break;
    case 'skill':
      whoosh(210,2760,.54,.236,0,.129);chime([62,69,74,78,81],.063,.14);
      thump(effects,t+.162,.23,p);break;
    case 'whistle':
      for(const hz of [1526,1554])note(effects,t,hz,.463,.052,p,'sine',hz*1.065,.04,.179);
      whoosh(2320,1850,.388,.084);break;
    case 'goal':celebrate(t);break;
    case 'fail':
      [62,61,59,54].forEach((n,i)=>horn(effects,t+i*.172,n,i===3?.74:.29,.119,p));
      thump(effects,t+.52,.177,p);break;
  }
}
export const sound={
  unlock,play,
  enable(value){enabled=!!value;sync()},
  mode(value){
    if(value===phase)return;
    phase=value;restart();
    if(phase==='goal')play('goal');
  }
};
