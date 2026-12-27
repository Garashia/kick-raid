// BREAKLINE squad. Geometry is indexed and batched once per articulated part.
// +Z is the forward axis. The ground plane is at the soles of the boots.
import * as T from './three.module.min.js';

const pi=Math.PI, V=T.Vector3, geom=new Map(), colors=new Map();
const ink=0x0a1329, steel=0x344562, gunmetal=0x182444, white=0xedf7ff, grey=0x95b6d8,
  cyan=0x36f8ff, lemon=0xffdc19, amber=0xff9a10, glass=0x06112a;
const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const navy={base:0x164de5,light:0x2975ff,edge:0x092e9d,trim:cyan,eye:cyan,plate:white};
const red={base:0xde1234,light:0xff483c,edge:0x7e0c34,trim:0xffac25,eye:0xffdb54,plate:0x23233e};
const mint=0x62ffc0, lime=0xaaff17, orchid=0xf284ff, pink=0xff6eaa;
// Row order is also the atlas order. Silhouette and stripe identify a
// player from either side of the pitch; the team colour stays constant.
const kits=[
  // number, helmet, stripe, equipment trim, eyes
  [10,'crest',lemon],[7,'wings',white],[4,'tank',cyan],
  [9,'flame',amber,amber,lemon],[11,'aero',mint,mint,mint],
  [8,'scope',white,0x62bfff,cyan],[6,'headset',lime,lime,lime],
  [5,'ram',orchid,orchid,orchid],[3,'fox',pink,pink,white],
  [2,'goggles',lemon,lemon,lemon],[1,'crown',white,cyan],
  [9,'spikes',red.light],[5,'tank',red.light],[8,'scope',red.light],
  [1,'crown',amber],[7,'wings',white,white],[6,'headset',amber,lemon],
  [4,'ram',0xffa639,amber],[11,'fox',amber,lemon]
].map(([num,style,stripe,trim,eye],id)=>{
  const ally=id<11,team=ally?navy:red;
  return {...team,num,style,stripe,ally,trim:trim??team.trim,eye:eye??team.eye,
    heavy:style==='tank'||style==='ram',keeper:style==='crown'};
});

function tint(c){
  if(!colors.has(c))colors.set(c,new T.Color(c));
  return colors.get(c);
}

// Plates, bevels, and decals share one colour material, including all numbers.
class Batch{
  xyz=[];rgb=[];index=[];m=new T.Matrix4();
  point(x,y,z,c){
    const v=new V(x,y,z).applyMatrix4(this.m),col=tint(c);
    this.xyz.push(v.x,v.y,v.z);this.rgb.push(col.r,col.g,col.b);return this.xyz.length/3-1;
  }
  frame(x,y,z,rx,ry,rz,draw){
    const prev=this.m;
    this.m=prev.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z));
    draw();this.m=prev;
  }
  // Stack rounded rectangular sections from the bottom to the top.
  shell(c,rings,n=3){
    const layers=rings.map(([y,w,d,r,z=0,color=c])=>{
      const points=[];
      r=Math.min(r,w/2,d/2);
      for(let i=0;i<4;i++){
        const sx=i===0||i===3?1:-1,sz=i<2?1:-1;
        for(let j=0;j<=n;j++){
          const a=(i+j/n)*pi/2;
          points.push(this.point(sx*(w/2-r)+r*Math.cos(a),y,z+sz*(d/2-r)+r*Math.sin(a),color));
        }
      }
      return points;
    });
    const N=layers[0].length;
    for(let j=1;j<layers.length;j++){
      const a=layers[j-1],b=layers[j];
      for(let i=0;i<N;i++){
        const k=(i+1)%N;
        this.index.push(a[i],b[i],a[k],a[k],b[i],b[k]);
      }
    }
    const lo=layers[0],hi=layers.at(-1);
    for(let i=1;i<N-1;i++)this.index.push(lo[0],lo[i],lo[i+1],hi[0],hi[i+1],hi[i]);
  }
  box(c,x,y,z,w,h,d,r=.015,b=.008){
    b=Math.min(b,h*.47,r*.91);
    const top=h/2;
    this.frame(x,y,z,0,0,0,()=>this.shell(c,[
      [-top,w-2*b,d-2*b,r-b],[-top+b,w,d,r],[top-b,w,d,r],[top,w-2*b,d-2*b,r-b]
    ],2));
  }
  disc(c,x,y,z,r,d){
    this.frame(x,y,z,pi/2,0,0,()=>this.shell(c,[[-d/2,2*r,2*r,r],[d/2,2*r,2*r,r]],3));
  }
  // Flat or extruded polygon on the local XY plane. Triangulation supports
  // the concave lightning crests and other hand-drawn markings.
  badge(c,pts,z,d=0){
    const face=pts.map(([x,y])=>this.point(x,y,z,c));
    const back=d?pts.map(([x,y])=>this.point(x,y,z-d,c)):null;
    const tris=T.ShapeUtils.triangulateShape(pts.map(([x,y])=>new T.Vector2(x,y)),[]);
    for(const [a,b,k] of tris){
      this.index.push(face[a],face[b],face[k]);
      if(back)this.index.push(back[a],back[k],back[b]);
    }
    if(back)for(let i=0;i<pts.length;i++){
      const j=(i+1)%pts.length;
      this.index.push(face[i],back[i],face[j],face[j],back[i],back[j]);
    }
  }
  finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
    g.setIndex(this.index);
    g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
}
function mesh(parent,name,make,x=0,y=0,z=0){
  if(!geom.has(name)){
    const b=new Batch();make(b);geom.set(name,b.finish());
  }
  const m=new T.Mesh(geom.get(name),paint);
  m.name=name;m.position.set(x,y,z);parent.add(m);return m;
}
function number(b,num,c){
  const str=String(num),size=str.length===2?.098:.122;
  [...str].forEach((ch,i)=>{
    const x=(i-(str.length-1)/2)*size*1.09;
    b.frame(x,0,0,0,0,0,()=>{
      const w=size*.48,h=.087,t=.032;
      const rect=(x,y,w,h)=>b.badge(c,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],.006);
      if(ch==='1'){
        b.badge(c,[[-w*.63,h*.72],[-.012,h],[.021,h],[.021,-h],[-.015,-h],[-.015,h*.52],[-w*.63,h*.34]],.006);
        return;
      }
      const segs={0:'abcdef',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgecd',7:'abc',8:'abcdefg',9:'abfgcd'}[ch];
      if(segs.includes('a'))rect(-w,h-t,2*w,t);
      if(segs.includes('g'))rect(-w,-t/2,2*w,t);
      if(segs.includes('d'))rect(-w,-h,2*w,t);
      if(segs.includes('b'))rect(w-t,0,t,h);
      if(segs.includes('c'))rect(w-t,-h,t,h);
      if(segs.includes('e'))rect(-w,-h,t,h);
      if(segs.includes('f'))rect(-w,0,t,h);
    });
  });
}
function torso(b,p){
  const large=p.heavy||p.keeper;
  const w=large?.406:.352;
  b.box(ink,0,.325,0,.262,.122,.213,.047,.018);
  b.box(gunmetal,0,.394,0,.231,.101,.181,.044);
  b.box(p.trim,0,.385,0,.245,.028,.2,.048);
  b.shell(p.base,[
    [.399,w-.119,.23,.06,0,p.edge],[.422,w-.08,.25,.065],
    [.595,w,.27,.062],[.626,w-.028,.25,.058],[.648,w-.075,.213,.048,0,p.light]
  ]);
  b.box(ink,0,.662,0,.197,.079,.176,.049);
  b.box(p.trim,0,.653,0,.214,.024,.186,.044);
  for(const s of [-1,1]){
    b.frame(s*(w*.45-.008),.54,.012,0,0,-s*.16,()=>{
      b.box(p.plate,0,0,0,.059,.163,.235,.022);
      b.box(p.edge,0,-.054,0,.062,.027,.24,.023);
    });
  }
  // Chest bib with an embossed chevron and shield.
  b.frame(0,.535,.126,-.065,0,0,()=>{
    b.box(p.light,0,0,0,w-.066,.174,.039,.014);
    b.badge(p.plate,[[-.133,.072],[0,.014],[.133,.072],[.133,.025],[0,-.06],[-.133,.025]],.025);
    b.badge(ink,[[-.052,.05],[.052,.05],[.048,-.019],[0,-.07],[-.048,-.019]],.032);
    b.badge(p.ally?lemon:p.eye,[[.002,.042],[.038,.042],[.011,.004],[.025,.004],[-.018,-.044],[-.007,-.009],[-.026,-.009]],.035);
  });
  // The rear panel leans upward to keep the jersey readable from above.
  b.frame(0,.527,-.172,-.255,pi,0,()=>{
    b.box(p.edge,0,0,-.031,w-.063,.245,.067,.02,.013);
    b.box(p.base,0,0,-.014,w-.085,.222,.035,.011);
    for(const s of [-1,1])b.box(p.trim,s*(w*.5-.05),-.003,-.004,.018,.176,.023,.006);
    number(b,p.num,white);
    b.badge(p.stripe,[[-.069,.097],[.069,.097],[.05,.111],[-.05,.111]],.008);
  });
}
function helmet(b,p){
  const {heavy:tank,ally,style,stripe}=p;
  const w=tank?.532:.492;
  b.shell(ink,[
    [-.181,w-.197,.244,.089,0,gunmetal],[-.157,w-.085,.335,.115],
    [-.095,w-.041,.371,.126],[.092,w-.043,.369,.121],[.14,w-.123,.317,.112]
  ]);
  // Chin guard and main crown.
  b.shell(p.base,[[-.183,w-.214,.231,.071],[-.17,w-.102,.32,.108],[-.126,w-.032,.381,.131,.005,p.edge]]);
  b.box(ally?white:steel,0,-.145,.173,.117,.052,.058,.019,.01);
  b.box(ink,0,-.142,.201,.072,.016,.012,.005);
  for(const s of [-1,1]){
    b.frame(s*.135,-.143,.145,.0,s*.5,0,()=>{
      b.box(ink,0,0,0,.067,.023,.026,.008);
      b.box(p.trim,0,0,.013,.042,.008,.006,.002);
    });
  }
  b.shell(tank?p.plate:p.base,[
    [.056,w-.016,.416,.136,.001,p.edge],[.077,w,.429,.146],
    [.121,w-.01,.404,.146],[.162,w-.063,.353,.134],[.197,w-.137,.291,.119,0,tank?p.plate:p.light],
    [.21,w-.223,.217,.085,0,tank?grey:p.light]
  ],4);
  // Rear casing with a bright band, cooling slots and a top racing stripe.
  b.box(p.base,0,-.018,-.157,w-.097,.211,.108,.052,.019);
  b.box(gunmetal,0,-.036,-.207,.232,.113,.039,.019);
  b.box(p.trim,0,-.012,-.228,.199,.028,.013,.005);
  for(let i=-1;i<=1;i++)b.box(ink,.058*i,-.058,-.229,.04,.016,.014,.004);
  b.shell(stripe,[[.052,.077,.442,.017],[.119,.079,.421,.017],[.167,.077,.368,.015],[.207,.076,.291,.013],[.217,.073,.216,.018]]);
  for(const s of [-1,1]){
    b.frame(s*(w*.5-.021),-.007,-.009,0,s*pi*.5,0,()=>{
      b.disc(ink,0,0,0,.107,.063);
      b.disc(ally?white:p.edge,0,0,.035,.086,.039);
      b.disc(p.base,0,0,.059,.056,.024);
      b.disc(p.trim,0,0,.072,.026,.01);
    });
  }
  // Dark glass face, inset luminous perimeter, reflections and different optics.
  b.frame(0,-.026,.157,-.16,0,0,()=>{
    b.box(ink,0,0,0,w-.055,.209,.145,.071,.035);
    b.box(ally?0x238cd8:0xff4130,0,0,.067,w-.093,.173,.044,.021,.018);
    b.box(glass,0,-.002,.073,w-.101,.164,.049,.023,.021);
    b.badge(0x163261,[[-.147,.059],[-.032,.059],[-.147,-.039]],.099);
    b.badge(0x70d6f7,[[-.145,.059],[-.101,.059],[-.138,.05]],.100);
    b.badge(0x14284c,[[.023,.059],[.105,.059],[.007,-.04],[-.072,-.04]],.099);
    if(style==='scope'){
      b.disc(ally?0x2798cf:0xc52e35,0,0,.101,.072,.008);
      b.disc(ink,0,0,.108,.054,.009);
      b.disc(ally?cyan:amber,0,0,.114,.043,.009);
      b.disc(white,-.01,.014,.12,.021,.004);
      for(const s of [-1,1])b.box(p.eye,s*.117,0,.1,.071,.018,.011,.004);
    }else for(const s of [-1,1]){
      b.frame(s*.087,0,.102,0,0,s*(style==='wings'?.15:ally?.31:.41),()=>{
        if(style==='goggles'){
          b.disc(p.trim,0,0,0,.087,.028);
          b.disc(ink,0,0,.018,.072,.022);
          b.disc(p.eye,0,0,.031,.042,.01);
          b.disc(white,-.012,.01,.039,.018,.01);
        }else if(style==='fox'){
          b.badge(p.eye,[[-.06,-.024],[0,.045],[.06,-.024],[.032,-.024],[0,.006],[-.032,-.024]],.01);
        }else if(style==='wings'||style==='aero'){
          b.box(p.eye,0,0,0,.059,.103,.016,.007);
          b.box(white,-.009,.016,.009,.019,.057,.006,.002);
        }else{
          const pts=[[-.052,.036],[.052,.036],[.037,-.036],[-.037,-.036]];
          b.badge(p.eye,pts,0);
          b.badge(white,[[-.045,.029],[.043,.029],[.036,.013],[-.042,.013]],.002);
        }
      });
    }
  });
  // Distinct silhouettes, visible even when the wearer is facing away.
  if(style==='crest'){
    b.frame(0,0,0,0,pi/2,0,()=>{
      b.badge(0xea8214,[[-.18,.094],[-.062,.221],[.237,.285],[.172,.092]],.046,.092);
      b.badge(lemon,[[-.174,.115],[-.064,.244],[.259,.304],[.143,.144]],.047,.094);
      b.badge(0xfff77c,[[-.066,.242],[.259,.304],[.018,.227]],.048,.096);
    });
  }else if(style==='wings'||style==='spikes'){
    const wing=style==='wings';
    for(const s of [-1,1]){
      b.frame(s*.191,.042,-.012,0,s*.45,s*-.12,()=>{
        const q=wing?white:0xffb024;
        const pts=wing?[[0,0],[s*.152,.253],[s*.141,.051],[s*.216,.095],[s*.113,-.035],[0,-.055]]:
          [[0,.041],[s*.083,.258],[s*.15,.301],[s*.118,.063],[s*.043,-.005]];
        b.badge(q,pts,.011,.081);
        b.badge(ally?cyan:0xff6838,[[s*.054,.019],[s*.127,wing?.154:.224],[s*.104,.029]],.013,.084);
      });
    }
  }else if(tank){
    for(const s of [-1,1]){
      b.box(p.edge,s*.139,.18,-.012,.086,.081,.26,.026,.011);
      b.box(p.trim,s*.139,.222,-.023,.041,.009,.169,.004);
      b.box(steel,s*.175,-.094,.131,.089,.133,.18,.024);
    }
    b.box(p.base,0,.095,.203,.325,.065,.096,.021,.013);
    if(style==='ram')for(const s of [-1,1]){
      b.frame(s*.236,0,0,0,s*pi/2,0,()=>{
        b.badge(p.trim,[[-.085,-.052],[-.078,.193],[.014,.269],[.155,.236],[.184,.047],[.115,-.039],[.033,.012],[.097,.118],[.041,.177],[-.011,.134],[.006,-.015]],.094,.085);
      });
    }
  }else if(style==='scope'){
    b.box(gunmetal,.153,.172,-.069,.047,.239,.047,.012);
    b.box(p.trim,.153,.294,-.069,.074,.062,.074,.024,.01);
    b.box(steel,-.111,.202,-.025,.101,.048,.17,.014,.008);
  }else if(style==='crown'){
    b.badge(ally?cyan:amber,[[-.201,.082],[-.222,.257],[-.094,.172],[0,.312],[.094,.172],[.222,.257],[.201,.082]],.13,.093);
    b.badge(ally?white:lemon,[[-.196,.113],[-.21,.243],[-.081,.164],[0,.296],[.098,.161],[.206,.242],[.186,.113]],.132,.065);
    b.disc(p.base,0,.176,.139,.048,.022);
  }else extraHelmet(b,p);
}
function extraHelmet(b,p){
  const {style,trim,ally}=p;
  if(style==='flame'){
    // Swept head fin, cut into three swept tongues at the back.
    b.frame(0,.115,.005,0,pi/2,-.12,()=>{
      b.badge(0xff6415,[[-.182,.006],[-.10,.161],[.107,.235],[.031,.139],[.265,.183],[.169,.104],[.28,.081],[.131,-.053]],.055,.11);
      b.badge(amber,[[-.155,.015],[-.073,.112],[-.02,.142],[-.03,.097],[.173,.139],[.071,.062],[.211,.059],[.139,.004]],.057,.114);
    });
    for(const s of [-1,1])b.frame(s*.235,.026,-.027,0,s*pi/2,0,()=>{
      b.badge(amber,[[-.04,-.03],[.071,.113],[.19,.148],[.096,.011],[.02,-.041]],.052,.04);
    });
  }else if(style==='aero'){
    for(const s of [-1,1])b.frame(s*.122,.155,-.043,.11,s*2.12,-s*.24,()=>{
      b.badge(white,[[-.104,-.02],[-.044,.087],[.171,.159],[.079,-.029]],.026,.048);
      b.badge(trim,[[-.069,.014],[-.027,.073],[.135,.135],[.077,.042]],.031,.058);
      b.badge(trim,[[.002,-.057],[.177,.024],[.125,-.065]],.024,.046);
    });
  }else if(style==='headset'){
    b.shell(trim,[[.061,.501,.443,.14],[.096,.496,.441,.14]]);
    for(const s of [-1,1])b.frame(s*.273,.007,-.006,0,s*pi/2,0,()=>{
      b.disc(gunmetal,0,0,0,.122,.06);
      b.disc(trim,0,0,.033,.096,.02);
      b.disc(ink,0,0,.048,.069,.013);
      for(let i=-1;i<=1;i++)b.box(trim,i*.027,0,.056,.014,i?.049:.083,.01,.004);
    });
    b.frame(.24,-.073,.123,.46,-.22,0,()=>{
      b.box(steel,0,0,0,.029,.027,.261,.008);
      b.box(ink,-.051,0,.135,.129,.033,.039,.009);
      b.box(trim,-.107,0,.136,.058,.051,.057,.019);
    });
  }else if(style==='fox'){
    for(const s of [-1,1])b.frame(s*.152,.122,-.009,0,s*.2,-s*.16,()=>{
      b.badge(ally?white:p.edge,[[-s*.083,.018],[s*.043,.186],[s*.098,.02],[s*.051,-.042]],.071,.148);
      b.badge(trim,[[-s*.043,.026],[s*.037,.139],[s*.071,.015],[s*.042,-.015]],.075,.156);
    });
  }else if(style==='goggles'){
    b.box(trim,0,.094,.197,.394,.029,.146,.026,.011);
    for(const s of [-1,1]){
      b.frame(s*.155,.179,.008,.14,0,-s*.62,()=>{
        b.box(ink,0,.054,0,.041,.177,.039,.01);
        b.disc(trim,0,.132,0,.043,.061);
      });
    }
  }
}
function shoulder(b,p,s){
  const keeper=p.keeper,heavy=p.heavy||keeper;
  b.box(ink,0,-.044,0,.111,.162,.124,.04,.012);
  const w=heavy?.207:.158;
  b.box(p.edge,0,.005,0,w,.111,.19,.04,.018);
  b.box(p.light,0,.039,0,w+.002,.093,.191,.044,.021);
  b.box(p.plate,0,.076,0,w*.85,.038,.155,.023);
  b.box(p.trim,s*w*.48,.028,0,.031,.026,.112,.012);
  b.box(steel,0,-.112,.008,.104,.058,.113,.032);
  b.frame(s*w*.5,0,0,0,s*pi/2,0,()=>{
    for(const k of [-1,0,1])b.badge(ink,[[k*.028-.009,-.012],[k*.028+.009,-.012],[k*.028+.015,.008],[k*.028-.003,.008]],.004);
  });
  b.frame(0,-.13,.01,-.46,0,0,()=>{
    b.box(p.plate,0,-.046,0,.141,.108,.152,.042,.013);
    b.box(p.base,0,-.071,0,.147,.046,.159,.041,.009);
    b.box(ink,0,-.112,0,.121,.059,.109,.029);
    if(keeper){
      b.box(white,0,-.201,0,.207,.176,.148,.047,.024);
      for(let i=-1;i<=1;i++){
        b.box(white,i*.069,-.296,0,.064,.121,.124,.021,.014);
        b.box(p.trim,i*.069,-.301,.058,.057,.039,.014,.006);
      }
      b.box(white,-s*.115,-.185,.032,.065,.144,.103,.02);
      b.box(ink,0,-.199,.073,.143,.083,.028,.013,.006);
      b.box(p.light,0,-.196,.087,.081,.041,.016,.007);
    }else{
      b.box(ink,0,-.167,.004,.146,.128,.157,.044,.016);
      b.box(p.light,s*.031,-.159,.009,.11,.111,.174,.031,.012);
      b.box(gunmetal,-s*.045,-.141,.074,.067,.072,.067,.023);
      for(let i=-1;i<=1;i++)b.box(steel,-s*.02,-.207,i*.047,.092,.054,.043,.011);
    }
  });
}
function thigh(b,p){
  b.box(ink,0,-.066,0,.118,.17,.135,.044,.018);
  b.box(p.edge,0,-.053,0,.137,.085,.149,.039,.011);
  b.box(p.base,0,-.028,0,.144,.047,.151,.036);
  b.box(p.plate,0,-.082,0,.135,.017,.144,.035,.005);
}
function boot(b,p,s){
  b.box(gunmetal,0,0,0,.124,.1,.118,.037);
  b.box(p.base,0,-.048,0,.141,.085,.139,.034,.015);
  b.box(p.plate,0,-.036,.048,.114,.093,.083,.019,.011);
  b.box(p.trim,0,-.063,-.061,.101,.029,.024,.008);
  b.box(ink,0,-.125,.037,.166,.092,.242,.048,.015);
  b.box(p.light,0,-.122,.067,.169,.083,.206,.043,.016);
  b.box(p.plate,0,-.145,.145,.158,.056,.073,.029,.014);
  b.box(white,0,-.172,.049,.173,.022,.271,.047,.006);
  b.box(ink,0,-.189,.049,.177,.019,.268,.046,.005);
  for(const z of [-.045,.139])b.box(steel,0,-.201,z,.113,.018,.029,.01,.004);
  b.box(p.trim,0,-.135,-.083,.114,.029,.022,.009);
  b.frame(s*.084,-.12,.033,0,s*pi/2,0,()=>b.badge(p.trim,[[-.055,.006],[.003,.004],[.056,.026],[.013,-.018],[-.049,-.01]],.004));
}
export function makeUnit(id=0){
  const root=new T.Group(), body=new T.Group(), prev='BL-'+id+'-';
  const p=kits[id],{heavy,keeper}=p,team=p.ally?'BLUE':'RED';
  root.name=team+' #'+p.num;root.add(body);
  const scale=keeper?1.075:heavy?1.045:1;
  body.scale.set(scale,scale,scale);
  mesh(body,prev+'shirt',b=>torso(b,p));
  const head=mesh(body,prev+'helmet',b=>helmet(b,p),0,.837,.013);
  const limb=team+'-'+p.trim;
  const limbs=[-1,1].map(s=>{
    const arm=mesh(body,limb+(keeper?'keeper':heavy?'large':'arm')+s,b=>shoulder(b,p,s),s*(keeper?.238:heavy?.229:.197),.568,.004);
    const hip=mesh(body,team+'-hip',b=>thigh(b,p),s*.081,.349,0);
    const knee=mesh(hip,limb+'boot'+s,b=>boot(b,p,s),0,-.143,0);
    return {s,arm,hip,knee};
  });
  root.userData.animate=(t,run=0,kick=0,hit=0)=>{
    const beat=t*12+id*.67,idle=Math.sin(t*3.3+id),stride=run*(1-kick),step=Math.sin(beat);
    // Compensation around hip height keeps feet anchored as the torso turns.
    body.rotation.set(.044+.167*stride+.08*kick-.28*hit,stride*.14*step-.33*kick,.02*idle+.045*stride*step+.153*kick+.173*hit);
    body.position.set(0,.016*scale+.002*(1+idle)+.031*stride*step*step+.027*kick+.006*hit,-.044*stride-.076*hit);
    head.rotation.set(-.112-.067*stride+.017*idle+.128*hit,-body.rotation.y*.51+.096*Math.sin(t*2+id),-.027*idle-.114*hit);
    for(const {s,arm,hip,knee} of limbs){
      const swing=step*s;const leading=s===1;
      arm.rotation.x=-.105-swing*.861*stride+s*.7*kick-.692*hit-(keeper?.311:0);
      arm.rotation.z=s*((keeper?.812:heavy?.253:.177)+.049*stride+.028*idle+.625*kick+.681*hit);
      hip.rotation.x=-.193+stride*(swing*.744-.219)-kick*(leading?1.318:-.136);
      hip.rotation.z=s*(.157-.081*stride)+.046*kick;
      knee.rotation.x=.271+stride*Math.max(0,s*Math.cos(beat))*1.13-kick*(leading?.212:.077);
      knee.rotation.y=s*.108;
    }
  };
  root.userData.animate(0);return root;
}

// Trim one third off the corners of an icosahedron. The remaining hexagons
// are white panels, the new corner pentagons are black panels.
function football(b){
  const raw=new T.IcosahedronGeometry(1,0),p=raw.getAttribute('position');
  const verts=[],near=[],faces=[];
  function id(n){
    const v=new V().fromBufferAttribute(p,n).normalize();
    const index=verts.findIndex(a=>a.distanceToSquared(v)<1e-8);
    if(index>=0)return index;
    near.push(new Set());return verts.push(v)-1;
  }
  const edge=(i,j)=>verts[i].clone().lerp(verts[j],1/3).normalize();
  for(let i=0;i<p.count;i+=3){
    const ta=[id(i),id(i+1),id(i+2)],points=[];
    for(let k=0;k<3;k++){
      const a=ta[k],d=ta[(k+1)%3];
      near[a].add(d);near[d].add(a);points.push(edge(a,d),edge(d,a));
    }
    faces.push(points);
  }
  raw.dispose();
  for(const [i,n] of near.entries()){
    const v=verts[i],a=v.clone().cross(new V(0,1,0)).normalize(),d=v.clone().cross(a);
    const angle=t=>Math.atan2(t.dot(d),t.dot(a));
    faces.push([...n].map(j=>edge(i,j)).sort((q,r)=>angle(q)-angle(r)));
  }
  for(const f of faces){
    const c=f.length===5?0x0a1832:0xffffff;
    const mid=f.reduce((v,q)=>v.add(q),new V()).normalize();
    if(f[0].clone().cross(f[1]).dot(mid)<0)f.reverse();
    const dot=(v,r,col)=>b.point(r*v.x,r*v.y,r*v.z,col);
    const center=dot(mid,.18,c);
    let inner;
    for(const [fraction,r,color] of [[.51,.18,c],[.931,.18,c],[1,.176,0x243251]]){
      const row=[];
      f.forEach((q,i)=>{
        for(let j=0;j<3;j++){
          const dir=q.clone().lerp(f[(i+1)%f.length],j/3).normalize();
          row.push(dot(mid.clone().lerp(dir,fraction).normalize(),r,color));
        }
      });
      for(let i=0;i<row.length;i++){
        const k=(i+1)%row.length;
        if(inner)b.index.push(inner[i],row[i],row[k],inner[i],row[k],inner[k]);
        else b.index.push(center,row[i],row[k]);
      }
      inner=row;
    }
  }
}
export function makeBall(){
  const ball=new T.Group();ball.name='Match ball';mesh(ball,'BL-ball',football);return ball;
}
