import * as THREE from './three.module.min.js';

// Miniature athletes. +Z is forward. Each articulated part is one indexed mesh.
// Bake colours into the vertices so a new jersey or haircut needs no texture.
const V = THREE.Vector3, PI = Math.PI;
const ink = 0x121636, navy = 0x202856, gold = 0xffb400, sun = 0xffe21a, white = 0xfff9ee;
const kit = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const cache = new Map();
const signedPow = (x,p) => Math.sign(x) * Math.pow(Math.abs(x),p);
const colours = new Map();
function rgb(id) {
  if (id.isColor) return id;
  if (!colours.has(id)) colours.set(id,new THREE.Color(id));
  return colours.get(id);
}

class Part {
  constructor() {
    this.pos=[]; this.col=[]; this.idx=[];
    this.matrix=new THREE.Matrix4();
  }
  frame(x,y,z,rx,ry,rz,draw) {
    const prior=this.matrix;
    const transform=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ'));
    this.matrix=prior.clone().multiply(transform.setPosition(x,y,z));
    draw();
    this.matrix=prior;
  }
  point(x,y,z,c) {
    const p=new V(x,y,z).applyMatrix4(this.matrix);
    this.pos.push(p.x,p.y,p.z);
    const color=rgb(c);
    this.col.push(color.r,color.g,color.b);
    return this.pos.length/3-1;
  }
  // Stacked superellipse rings. Rows contain y, half-width, half-depth,
  // centre offsets x and z, and an optional colour for a bevel or gradient.
  loft(c,rows,n=12,exponent=1) {
    const start=this.pos.length/3;
    rows.forEach(([y,w,d,x=0,z=0,shade=c],j)=>{
      for(let i=0;i<n;i++) {
        const a=i*2*PI/n;
        this.point(x+w*signedPow(Math.sin(a),exponent),y,z+d*signedPow(Math.cos(a),exponent),shade);
        if(j) {
          const k=start+(j-1)*n, p=k+i, q=k+(i+1)%n;
          this.idx.push(p,q,p+n,p+n,q,q+n);
        }
      }
    });
  }
  oval(c,x,y,z,w,h,d,n=12,shape=1) {
    const count=Math.max(6,Math.ceil(n/2));
    const rows=[];
    for(let i=0;i<=count;i++) {
      const a=PI*i/count;
      const r=signedPow(Math.sin(a),shape);
      rows.push([y-h*signedPow(Math.cos(a),shape),w*r,d*r,x,z]);
    }
    this.loft(c,rows,n,shape);
  }
  // A decal facing the local +Z axis. The optional surface function lets
  // the coloured shapes wrap around a face, shirt, or visor.
  decal(c,xy,surface) {
    let i0;
    xy.forEach(([x,y],i)=>{
      const k=this.point(x,y,typeof surface==='function'?surface(x,y):surface,c);
      if(!i) i0=k;
      if(i>1) this.idx.push(i0,k-1,k);
    });
  }
  finish() {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.col,3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}
function mesh(parent,id,draw,x=0,y=0,z=0) {
  if(!cache.has(id)) {
    const b=new Part();
    draw(b);
    cache.set(id,b.finish());
  }
  const m=new THREE.Mesh(cache.get(id),kit);
  m.position.set(x,y,z);
  m.name=id;
  parent.add(m);
  return m;
}
function joint(parent,x=0,y=0,z=0) {
  const j=new THREE.Group();
  j.position.set(x,y,z);
  if(parent) parent.add(j);
  return j;
}

const squad=[
  {number:'10',skin:0xffb477,shadow:0xe47c53,hair:0x191939,mid:0x263366,edge:0x4761a0,iris:0x087ec8,accent:0x00dbe2},
  {number:'7',skin:0xb8653d,shadow:0x8d4030,hair:0xa22b22,mid:0xff5319,edge:0xffab28,iris:0x34b5aa,accent:0xff5824},
  {number:'11',skin:0xffca9d,shadow:0xef936e,hair:0x198599,mid:0x6ae4e2,edge:0xe4fcff,iris:0x6953cc,accent:0x51e4db},
];

function shirt(b,p) {
  b.loft(ink,[[.47,.02,.02],[.48,.30,.198],[.55,.32,.222],[.68,.278,.196,0,0,navy],[.68,.01,.01]],16,.8);
  b.loft(gold,[[.61,.04,.03],[.615,.311,.233],[.665,.307,.224,0,0,sun],[.83,.302,.226,0,.003,sun],[1.035,.386,.246,0,.012,sun],[1.118,.3,.20,0,.012,gold],[1.15,.168,.163]],20,.8);
  // Contrast yoke and diagonals on the shoulders
  for (const s of [-1,1]) {
    b.frame(s*.302,1.083,.008,0,0,-s*.49,()=>{
      b.oval(navy,0,0,0,.115,.049,.164,12);
      b.oval(sun,s*.023,.017,0,.019,.046,.166,12);
    });
    b.frame(s*.303,.83,0,0,0,-s*.13,()=>b.oval(navy,0,0,0,.033,.18,.092,10));
  }
  b.loft(p.skin,[[1.1,.146,.143],[1.35,.16,.15]],12);
  b.loft(ink,[[1.076,.224,.209,0,.014],[1.128,.219,.201,0,.014],[1.15,.153,.149]],16);
  // Chest stripe, lightning crest and sewn-on digits on the back
  b.frame(0,0,.014,0,0,0,()=>{
    const front=(x,y)=> {
      const w=.302+Math.max(0,(y-.83)*.415);
      return (.233+Math.max(0,(y-.83)*.129)) * Math.pow(1-Math.pow(Math.abs(x/w),2.5),.4);
    };
    for(const dy of [0,.031]) {
      for(let k=-4;k<4;k++) {
        const x=.055*k, y=.787+dy+.17*x;
        b.decal(navy,[[x,y],[x+.055,y+.00935],[x+.055,y+.02535],[x,y+.016]],front);
      }
    }
    b.frame(.147,.952,.23,0,.297,0,()=>{
      b.decal(ink,[[-.062,-.022],[0,-.078],[.062,-.022],[.065,.054],[-.065,.054]],.008);
      b.decal(white,[[-.042,.038],[.026,.038],[-.011,-.017]],.013);
      b.decal(gold,[[.039,.018],[-.014,-.052],[-.012,.018]],.014);
    });
    b.decal(ink,[[-.21,.939],[-.139,.939],[-.113,.971],[-.182,.971]],.226);
  });
  b.frame(0,.852,0,0,PI,0,()=>{
    const panel=(x,y)=>.236-.67*x*x;
    [...p.number].forEach((digit,i)=>{
      const dx=(i-(p.number.length-1)/2)*.182;
      const rect=(a,b0,c,d)=>b.decal(ink,[[dx+a,b0],[dx+c,b0],[dx+c,d],[dx+a,d]],panel);
      if(digit==='1') {
        rect(-.023,-.142,.033,.149);
        rect(-.066,.089,-.022,.149);
        rect(-.062,-.142,.068,-.107);
      } else if (digit==='7') {
        rect(-.084,.095,.084,.149);
        b.decal(ink,[[-.070,-.142],[-.008,-.142],[.084,.096],[.026,.096]],panel);
      } else {
        rect(-.08,-.139,-.028,.143);
        rect(.028,-.139,.08,.143);
        rect(-.028,.093,.028,.143);
        rect(-.028,-.139,.028,-.09);
      }
    });
  });
}
function arm(b,p,s) {
  // Sleeve, piped cuff and forearm projecting forward from a bent elbow
  b.loft(sun,[[-.185,.116,.139,0,0,gold],[-.097,.135,.159],[.042,.139,.15],[.104,.103,.106],[.127,.007,.007]],12);
  b.loft(navy,[[-.211,.122,.139],[-.169,.125,.142]],12);
  b.loft(p.skin,[[-.346,.076,.073,0,.025],[-.279,.104,.102],[-.178,.105,.111,0,0,p.shadow]],12);
  b.frame(0,-.294,0,-.84,0,0,()=>{
    b.loft(p.skin,[[-.234,.076,.084],[-.153,.083,.089],[-.027,.099,.099],[.036,.082,.082]],12);
    b.loft(white,[[-.22,.093,.105],[-.155,.091,.102]],12);
    b.loft(p.accent,[[-.2,.096,.108],[-.172,.095,.105]],12);
    b.oval(p.skin,0,-.288,0,.115,.128,.111,12,.77);
    b.oval(p.skin,-.072*s,-.262,.068,.052,.074,.061,8);
  });
}
function thigh(b,s) {
  b.loft(navy,[[-.185,.134,.157],[-.129,.151,.169],[.028,.146,.166],[.071,.086,.128]],12,.88);
  b.loft(gold,[[-.19,.139,.163],[-.164,.145,.166]],12);
  b.oval(sun,.14*s,-.081,0,.019,.097,.046,8);
}
function shin(b,p,s) {
  b.oval(p.skin,0,.028,0,.112,.116,.119,12);
  b.loft(sun,[[-.242,.083,.079,0,0,gold],[-.111,.112,.104],[-.034,.119,.113]],12);
  for(const y of [-.06,-.113]) b.loft(ink,[[y-.03,.121,.115],[y,.122,.117]],12);
  b.loft(ink,[[-.345,.017,.041,0,.083],[-.337,.128,.194,0,.083],[-.279,.14,.207,0,.09,navy],[-.225,.118,.164,0,.053],[-.181,.096,.093,0,-.002]],12,.79);
  b.loft(p.accent,[[-.35,0,0,0,.084],[-.35,.117,.194,0,.084],[-.323,.139,.21,0,.087]],12,.77);
  b.frame(s*.128,-.26,.086,0,s*PI/2,-s*.19,()=>{
    b.decal(white,[[-.089,-.021],[.069,-.018],[.105,.016],[-.052,.018]],.006);
  });
  b.oval(p.accent,0,-.249,.227,.111,.035,.067,10);
  for (const z of [.088,.147]) b.oval(white,0,-.214-(z-.088)*.45,z,.072,.015,.017,8);
}

function face(b,p,i) {
  b.loft(p.skin,[[-.492,.01,.01,0,.052,p.shadow],[-.459,.242,.244,0,.042,p.shadow],[-.387,.383,.34,0,.033],[-.267,.477,.415,0,.019],[-.085,.517,.463],[.115,.522,.46],[.284,.472,.415],[.424,.31,.293],[.48,.007,.01]],24,.86);
  for(const s of [-1,1]) {
    b.oval(p.skin,s*.506,-.153,-.002,.084,.125,.094,12);
    b.oval(p.shadow,s*.553,-.146,.045,.028,.064,.047,8);
    // Large foreshortened irises, two catchlights and raised brows
    b.frame(.211*s,-.099,.437,.077,.304*s,0,()=>{
      b.oval(ink,0,.007,0,.107,.141,.031,16,.86);
      b.oval(white,0,-.011,.005,.108,.133,.036,16,.86);
      b.oval(ink,-s*.014,-.003,.024,.079,.124,.032,16,.89);
      b.oval(p.iris,-s*.014,-.039,.034,.063,.077,.025,12);
      b.oval(0x0b112c,-s*.014,.013,.046,.047,.087,.019,12);
      b.oval(0xffffff,-.041,.047,.067,.029,.035,.008,10);
      b.oval(white,.012,-.059,.063,.013,.016,.008,8);
      b.frame(0,.135,.033,0,0,s*(i===2 ? .19 : .31),()=>{
        b.oval(i===1?0x602020:ink,0,0,0,.138,.032,.027,12,.77);
      });
    });
    b.frame(s*.335,-.239,.327,.24,s*.62,0,()=>{
      b.oval(i===1?0xb9533e:0xff906d,0,0,0,.058,.022,.013,10);
    });
    if(i===1) for(let j=0;j<3;j++) b.oval(0x733b39,s*(.27+.029*j),-.217+.013*(j%2),.387-.019*j,.012,.011,.009,8);
  }
  b.oval(p.skin,0,-.204,.452,.043,.046,.036,10);
  b.frame(.014,-.307,.412,.507,0,.114,()=>{
    b.decal(0x762936,[[-.107,.016],[-.059,-.022],[.045,-.031],[.107,.03],[.024,.008]],.003);
    if(i!==2) b.decal(white,[[-.074,.014],[.04,-.01],[.082,.02],[.01,.009]],.005);
  });
}
// Curved locks taper to a point. A bright tip colour models painted streaks
// on the silhouette without requiring per-character texture maps.
function lock(b,p,x,y,z,w,h,d,dx,dz,tilt=0,az=0,bright=false) {
  b.frame(x,y,z,tilt,az,0,()=>{
    b.loft(p.mid,[[-.06*h,.2*w,.16*d,0,0,p.hair],[.18*h,w,d,0,0,bright?p.mid:p.hair],[.51*h,.807*w,.77*d,.35*dx,.25*dz,bright?p.edge:p.mid],[.808*h,.384*w,.282*d,.725*dx,.71*dz,bright?p.edge:p.mid],[h,.002,.002,dx,dz,bright?p.edge:p.mid]],7);
  });
}
function cut(b,p,i) {
  b.loft(p.hair,[[-.402,.06,.07,0,-.231],[-.341,.334,.225,0,-.207],[-.2,.47,.303,0,-.202],[.043,.55,.387,0,-.153],[.212,.55,.48,0,-.041],[.362,.468,.435,0,-.012,p.mid],[.503,.307,.274,0,0,p.mid],[.555,.01,.01]],20,.87);
  for (const s of [-1,1]) {
    b.frame(s*.451,-.016,.209,.08,0,s*.16,()=>{
      b.loft(p.hair,[[-.203,.002,.004],[-.036,.072,.13],[.153,.099,.116],[.183,.044,.051]],10);
    });
    lock(b,p,s*.407,.077,-.179,.132,.366,.169,s*.231,-.127,1.94);
    lock(b,p,s*.392,.135,.16,.141,.314,.18,s*.19,.045,.61);
  }
  if(i===0) {
    // Captain's gold tie, triple swept crest and trailing ends
    b.loft(sun,[[.055,.566,.546,0,-.013,gold],[.088,.576,.55,0,-.013],[.199,.574,.53,0,-.014],[.224,.532,.49]],24,.89);
    b.loft(0xff9610,[[.086,.579,.553,0,-.013],[.109,.578,.553,0,-.013]],24,.89);
    b.oval(sun,.221,.129,-.514,.126,.094,.105,10,.88);
    b.frame(.201,.139,-.538,.52,.08,.683,()=>{
      b.loft(sun,[[-.367,.092,.015,.043,-.098,gold],[-.283,.086,.021,.031,-.074],[-.133,.068,.028,-.01,-.025],[.01,.051,.036]],8);
    });
    b.frame(.2,.124,-.518,.84,-.14,.19,()=>{
      b.loft(gold,[[-.286,.073,.012,0,-.14],[-.193,.091,.02,.018,-.07],[-.017,.059,.032]],8);
    });
    b.frame(0,.149,.543,0,0,0,()=>{
      for(const x of [-.051,.015]) b.decal(ink,[[x-.027,-.023],[x+.007,-.023],[x+.045,.031],[x+.011,.031]],0);
    });
    for (let j=-2;j<=2;j++) {
      lock(b,p,.168*j,.177,-.299,.196,.39+.035*(2-Math.abs(j)),.168,.056+j*.106,-.222,-.77);
      lock(b,p,.168*j,.273,-.038,.231,.45-.041*Math.abs(j),.217,.177+j*.097,-.175,-.177,0,j===1);
    }
    lock(b,p,-.017,.299,.204,.209,.39,.21,.317,-.063,.013,0,true);
    lock(b,p,-.26,.238,.246,.196,.363,.17,.021,-.151,-.142);
    lock(b,p,-.306,.349,.345,.16,.31,.113,-.117,-.06,2.83);
    lock(b,p,.148,.361,.368,.192,.304,.112,-.14,-.077,2.86);
    lock(b,p,.349,.348,.31,.113,.303,.147,.088,-.018,2.816);
  } else if(i===1) {
    for (let j=-2;j<=2;j++) {
      lock(b,p,.182*j,.143,-.25,.216,.426,.197,.089*j,-.189,-1,0,true);
      lock(b,p,.21*j,.215,.019,.206,.461-.046*Math.abs(j),.21,.113*j,-.31,-.29);
    }
    // Flame-shaped pompadour with two shaved temple stripes
    for(let j=-1;j<=1;j++) {
      lock(b,p,j*.169,.204,.237,.219,.554-Math.abs(j)*.095,.228,j*.13,-.136,-.21,0,true);
    }
    lock(b,p,-.302,.251,.302,.177,.302,.144,-.034,.02,2.759);
    lock(b,p,.204,.293,.31,.153,.267,.136,-.107,-.026,2.68);
    for (const s of [-1,1]) b.frame(s*.522,-.009,.11,0,s*PI/2,-s*.146,()=>{
      for (const y of [-.032,.032]) b.oval(gold,0,y,.011,.144,.017,.021,8);
    });
  } else {
    // Swept aqua fringe and short high ponytail
    b.oval(navy,-.251,.384,-.336,.19,.162,.195,12);
    b.oval(sun,-.292,.433,-.404,.177,.147,.174,12);
    lock(b,p,-.303,.487,-.427,.222,.509,.213,-.286,-.222,-1.556,0,true);
    lock(b,p,-.293,.449,-.411,.196,.515,.195,.133,-.3,-1.93);
    for(let j=-2;j<=2;j++) {
      lock(b,p,j*.175,.202,-.205,.199,.547-.038*Math.abs(j),.213,-.294,-.305,-.269,0,j>=0);
      lock(b,p,j*.165,.237,.146,.205,.452-.032*Math.abs(j),.223,-.264,-.179,-.152,0,j<=0);
    }
    lock(b,p,.279,.299,.309,.174,.399,.167,-.025,-.104,2.77,0,true);
    lock(b,p,.122,.364,.312,.201,.389,.138,-.294,-.087,2.724,0,true);
    lock(b,p,-.137,.365,.291,.194,.417,.135,-.281,-.062,2.774);
    lock(b,p,-.33,.298,.242,.159,.393,.114,-.123,-.031,2.805,0,true);
    for (const x of [.341,.404]) b.frame(x,.129,.364,0,.669,-.5,()=>b.oval(gold,0,0,.081,.021,.098,.029,8));
  }
}

export function makePlayer(index=0) {
  const p=squad[index], root=joint(), body=joint(root);
  mesh(body,'Jersey '+p.number,b=>shirt(b,p));
  const head=mesh(body,'Head '+p.number,b=>{face(b,p,index);cut(b,p,index);},0,1.675,.072);
  const limbs=[-1,1].map(s=>{
    const hand=mesh(body,'Arm '+p.number+s,b=>arm(b,p,s),s*.379,1.028,.007);
    const hip=mesh(body,'Thigh '+s,b=>thigh(b,s),s*.159,.596,0);
    const knee=mesh(hip,'Boot '+p.number+s,b=>shin(b,p,s),0,-.253,0);
    return {hand,hip,knee,s};
  });
  root.name='Striker '+p.number;
  root.userData.animate=(t,run=0,kick=0,hit=0)=>{
    const beat=t*10.9+index*1.88, step=Math.sin(beat);
    const idle=Math.sin(t*3.21+index*2.075), stride=run*(1-kick);
    // Compensate for the trailing boot rolling onto its toe.
    const toe=Math.max(0,-Math.sin(2*beat));
    const rise=.041+.006*idle+stride*(.069*step*step+.013+.026*toe*toe);
    body.position.y=rise+.051*kick-.039*hit;
    body.position.z=-.193*hit;
    body.rotation.set(.032+stride*.133+kick*.096-hit*.216,step*stride*.166-kick*.271,
      -.017*idle+step*stride*.038+kick*.142+hit*.151);
    head.rotation.set(-.101+idle*.024-.055*stride+kick*.167,-body.rotation.y*.8+.067*Math.sin(t*1.84+index),-.056*idle);
    for (const {hip,knee,hand,s} of limbs) {
      const phase=step*s, back=Math.max(0,Math.cos(beat)*s);
      hip.rotation.x=-.215+stride*(phase*.724-.137)-kick*(s===1?1.301:-.133);
      hip.rotation.z=s*(.101-.067*stride)+kick*.092;
      knee.rotation.x=.322+stride*back*1.049-kick*(s===1 ? .276 : .097);
      hand.rotation.x=-.078-phase*.784*stride+kick*s*.615-hit*.853;
      hand.rotation.z=s*(.276+.042*idle+stride*.14+kick*.554+hit*.63);
    }
  };
  root.userData.animate(0);
  return root;
}

const violet=0x8021fb, plum=0x411399, lilac=0xc192ff, pink=0xff3470, screen=0x120d2a;
const led=rgb(0xff124b).clone().multiplyScalar(2.4);

function robotHead(b,keeper) {
  // Armoured pod, recessed LED display, crown and hinge caps
  b.loft(violet,[[-.577,.08,.05,0,0,ink],[-.543,.396,.356,0,0,plum],[-.398,.635,.533,0,.013,plum],[-.26,.71,.601],[-.014,.745,.633],[.195,.713,.603],[.328,.639,.532],[.459,.477,.413,0,0,0x963bff],[.533,.272,.24,0,0,0xa955ff],[.565,.01,.01,0,0,lilac]],20,.87);
  b.oval(plum,0,-.049,.448,.697,.394,.262,20,.72);
  b.oval(ink,0,-.043,.467,.679,.378,.263,20,.71);
  b.oval(screen,0,-.046,.496,.643,.337,.253,20,.73);
  b.frame(0,.321,.548,-.51,0,0,()=>{
    b.oval(keeper?gold:lilac,0,0,0,.455,.058,.073,12,.83);
    b.decal(keeper?white:sun,[[-.098,.071],[0,-.067],[.098,.071]],.074);
  });
  for(const s of [-1,1]) {
    b.frame(s*.713,-.036,0,0,s*PI/2,0,()=>{
      b.oval(ink,0,0,.006,.202,.218,.087,12,.75);
      b.oval(plum,0,0,.055,.158,.166,.075,12,.84);
      b.oval(keeper?gold:pink,0,0,.095,.097,.101,.043,10);
    });
    b.frame(.313*s,.002,.752,0,s*.193,0,()=>{
      const tri=(w,h,offset,z,c)=>b.decal(c,[[-s*w,-.015+offset],[s*w,h+offset],[s*w*.84,-h+offset],[s*w*.22,-h*1.18+offset]],z);
      tri(.211,.152,.016,0,0x9b124e);
      tri(.186,.126,.018,.009,led);
      tri(.128,.066,.008,.014,0xffadbe);
    });
    b.frame(s*.501,.328,-.014,.051,0,-s*.595,()=>{
      b.loft(keeper?gold:violet,[[-.101,.12,.152,0,0,plum],[.082,.127,.121],[.296,.014,.012,0,-.048,keeper?white:lilac]],8,.83);
    });
  }
  // Jagged smile and a pair of inset vents
  for(let i=-1;i<=1;i++) {
    const x=.138*i;
    b.frame(x,-.2+.014*Math.abs(i),.735,.255,.16*i,0,()=>{
      b.decal(0xff477c,[[-.068,.032],[0,-.036],[.068,.032]],.012);
    });
  }
  for(const s of [-1,1]) b.frame(s*.21,.501,.053,-1.16,s*.291,-s*.253,()=>{
    for(const i of [-1,0,1]) b.oval(plum,0,i*.077,0,.106,.021,.054,8);
  });
  if(keeper) {
    b.frame(0,.499,-.056,0,0,0,()=>{
      b.loft(0xff920c,[[0,.235,.183],[.118,.255,.222,0,0,gold],[.139,.245,.201,0,0,sun]],12);
      for(let j=0;j<5;j++){
        const a=2*PI*j/5;
        b.frame(.176*Math.sin(a),.095,.148*Math.cos(a),.18,a,0,()=>{
          b.loft(gold,[[0,.147,.082],[.168,.032,.045,0,0,sun]],6);
          b.oval(sun,0,.167,0,.037,.039,.039,8);
        });
      }
      b.oval(pink,0,.087,.202,.069,.071,.032,8);
    });
  }
}
function glove(b,s,keeper) {
  const shell=keeper?white:violet;
  b.loft(ink,[[-.346,.154,.173],[-.152,.186,.193],[-.089,.179,.192]],10);
  b.loft(keeper?gold:lilac,[[-.254,.144,.145],[-.254,.189,.202],[-.155,.197,.207],[-.155,.144,.143]],12);
  b.oval(keeper?gold:plum,0,.013,0,.281,.287,.251,12,.77);
  b.oval(shell,0,.063,.026,.283,.257,.254,12,.75);
  b.oval(shell,-.198*s,-.017,.105,.134,.164,.126,10,.85);
  if(keeper) {
    for(let i=-1;i<=1;i++) b.oval(white,i*.171,.256-.043*Math.abs(i),.059,.103,.272,.168,10,.81);
    b.oval(0xffc91e,0,.02,.266,.139,.126,.042,10);
  } else {
    b.frame(0,.098,.282,-.159,0,0,()=>{
      b.decal(lilac,[[-.132,.032],[0,-.063],[.132,.032],[0,.122]],.012);
    });
  }
}
export function makeBot(keeper=false) {
  const root=joint(), pod=joint(root), key=keeper?'Keeper':'Guard';
  root.name=key;
  mesh(pod,key+' base',b=>{
    b.loft(ink,[[0,.12,.11],[.033,.436,.388],[.107,.487,.446,0,0,plum],[.177,.45,.412,0,0,navy],[.216,.321,.311],[.301,.288,.262],[.553,.368,.33],[.664,.336,.261]],16);
    for(const y of [.236,.372,.508]) b.loft(keeper?gold:led,[[y,.277,.243],[y,.348,.33],[y+.056,.353,.34],[y+.056,.276,.242]],14);
    for(const s of [-1,1]) {
      b.frame(.48*s,.598,.013,.13,0,-s*.729,()=>{
        b.loft(ink,[[-.171,.116,.113],[.186,.158,.142],[.264,.103,.123]],10);
      });
    }
  });
  const head=mesh(pod,key+' helmet',b=>robotHead(b,keeper),0,1.064,0);
  const hands=[-1,1].map(s=>mesh(pod,key+' glove '+s,b=>glove(b,s,keeper),s*.79,.842,.411));
  root.userData.animate=(t,run=0,kick=0,hit=0)=>{
    const bounce=Math.sin(t*(keeper?5.36:4.2)), stance=1-.237*hit;
    const size=keeper?1.27:1;
    pod.scale.set(size*(1+.095*hit),size*stance,size);
    pod.position.y=.022+.02*bounce;
    pod.rotation.z=.022*bounce+.085*run*Math.sin(t*8.21);
    head.position.y=1.072+.047*bounce;
    head.rotation.set(-.287+.037*bounce+.47*hit,.061*Math.sin(t*2.32),-.218*hit);
    hands.forEach((fist,j)=>{
      const s=j?1:-1;
      const strike=Math.pow(Math.max(0,s*Math.sin(t*4.2)),5);
      fist.position.set(s*((keeper ? .844 : .777)+.055*bounce+.24*hit+.153*kick),
        (keeper?1.034:.853)+s*.091*bounce+.141*strike+.303*kick,
        .419+strike*.176+.269*kick);
      fist.rotation.set(.194+strike*.426,-s*.204,s*(keeper?-.347:-.119)+s*.155*bounce);
    });
  };
  root.userData.animate(0);
  return root;
}

// A truncated icosahedron has twelve black pentagons and twenty white
// hexagons. Project each panel onto the sphere, rolling its rim inward.
function panels(b) {
  const raw=new THREE.IcosahedronGeometry(1,0);
  const pos=raw.getAttribute('position'), verts=[], neighbors=[];
  function vertex(i) {
    const v=new V().fromBufferAttribute(pos,i).normalize();
    const found=verts.findIndex(q=>q.distanceToSquared(v)<.00001);
    if(found>=0) return found;
    verts.push(v);
    neighbors.push(new Set());
    return verts.length-1;
  }
  function panel(points,c) {
    const mid=new V();
    for(const q of points) mid.add(q);
    mid.normalize();
    const reversed=new V().crossVectors(points[0],points[1]).dot(mid)<0;
    if(reversed) points.reverse();
    const center=b.point(...mid.clone().multiplyScalar(.4).toArray(),c);
    let prev;
    for (const [u,r,color] of [[.51,.4,c],[.922,.4,c],[.964,.398,c],[1,.391,0x1d253b]]) {
      const ring=[];
      points.forEach((p,i)=>{
        const q=points[(i+1)%points.length];
        for(let j=0;j<3;j++) {
          const edge=p.clone().lerp(q,j/3).normalize();
          const v=mid.clone().lerp(edge,u).normalize().multiplyScalar(r);
          ring.push(b.point(v.x,v.y,v.z,color));
        }
      });
      for(let a=0;a<ring.length;a++) {
        const d=(a+1)%ring.length;
        if(prev) b.idx.push(prev[a],ring[a],ring[d],prev[a],ring[d],prev[d]);
        else b.idx.push(center,ring[a],ring[d]);
      }
      prev=ring;
    }
  }
  const edge=(a,b)=>verts[a].clone().lerp(verts[b],1/3).normalize();
  for(let i=0;i<pos.count;i+=3) {
    const face=[vertex(i),vertex(i+1),vertex(i+2)];
    const hex=[];
    for(let j=0;j<3;j++) {
      const a=face[j],q=face[(j+1)%3];
      neighbors[a].add(q);
      neighbors[q].add(a);
      hex.push(edge(a,q),edge(q,a));
    }
    panel(hex,0xffffff);
  }
  verts.forEach((p,i)=>{
    const adjacent=[...neighbors[i]].map(j=>edge(i,j));
    const up=new V().crossVectors(p,adjacent[0]).normalize();
    const side=new V().crossVectors(up,p);
    const angle=q=>Math.atan2(q.dot(up),q.dot(side));
    adjacent.sort((a,b)=>angle(a)-angle(b));
    panel(adjacent,0x101632);
  });
  raw.dispose();
}
export function makeBall() {
  const root=joint();
  root.name='Ball';
  mesh(root,'Panels',panels);
  return root;
}
