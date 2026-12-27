// Static, vertex-coloured grandstand sections share draw calls across all eight
// sides. The grass, field paint, net and LED signage are generated locally.
import * as THREE from './three.module.min.js';

function texture(width, height, paint) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  paint(c.getContext('2d', {willReadFrequently:true}), width, height);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function turf(random) {
  // World coordinates are also the painting coordinates. The outfield extends
  // two metres beyond both sidelines, and four metres beyond the goal lines.
  return texture(1352, 1664, (c, w, h) => {
    c.scale(52, 52);
    c.translate(13, 16);
    c.fillStyle = '#108557';
    c.fillRect(-13,-16,26,32);
    for (let i=-7; i<7; ++i) {
      c.fillStyle = i%2 ? '#17ac68' : '#19b873';
      c.fillRect(-13,i*2.5,26,2.51);
    }
    const wash = c.createRadialGradient(-1,-2,0,0,0,17);
    wash.addColorStop(0,'#c1ff540f');
    wash.addColorStop(.48,'#125f7303');
    wash.addColorStop(.8,'#00567525');
    wash.addColorStop(1,'#002e5b65');
    c.fillStyle = wash;
    c.fillRect(-13,-16,26,32);
    // Runner track and soft contact shadows at the advertising boards.
    for (const [x,z,a,b] of [[-13,0,2.1,0],[13,0,-2.1,0],[0,-16,0,3.2],[0,16,0,-3.8]]) {
      const g = c.createLinearGradient(x,z,x+a,z+b);
      g.addColorStop(0,'#001e47cc');
      g.addColorStop(.45,'#00264840');
      g.addColorStop(1,'#00264800');
      c.fillStyle = g;
      c.fillRect(-13,-16,26,32);
    }
    // Fine clumps survive while the single-pixel grain blends into the mipmaps.
    for (let i=0; i<14500; ++i) {
      c.fillStyle = i%2 ? '#dfff950f' : '#0049451e';
      const x=random()*26-13, z=random()*32-16;
      c.fillRect(x,z,.027+random()*.056,.018+random()*.067);
      if (i%3===0) c.fillRect(x+.053,z+.035,.029,.075);
    }
    c.save();
    c.setTransform(1,0,0,1,0,0);
    // Tile a small noise swatch rather than reading the field back from the GPU.
    const swatch = document.createElement('canvas');
    swatch.width = swatch.height = 192;
    const noise = swatch.getContext('2d'), pixels = noise.createImageData(192,192);
    const data=pixels.data;
    for (let i=0; i<data.length; i+=4) {
      data[i] = data[i+1] = data[i+2] = random()<.5 ? 255 : 0;
      data[i+3] = random()*11;
    }
    noise.putImageData(pixels,0,0);
    c.fillStyle=c.createPattern(swatch,'repeat');
    c.fillRect(0,0,w,h);
    c.restore();

    c.strokeStyle=c.fillStyle='#edfff0';
    c.lineWidth=.105;
    c.lineJoin='round';
    function line(x,z,u,v) {
      c.beginPath(); c.moveTo(x,z); c.lineTo(u,v); c.stroke();
    }
    function arc(x,z,r,a=0,b=Math.PI*2,fill=false) {
      c.beginPath(); c.arc(x,z,r,a,b);
      fill ? c.fill() : c.stroke();
    }
    c.strokeRect(-11,-12,22,24);
    c.strokeRect(-7.2,-12,14.4,5.25);
    c.strokeRect(-5.2,-12,10.4,2.05);
    arc(0,-8,.145,0,7,true);
    const angle = Math.asin(1.25/3.25);
    arc(0,-8,3.25,angle,Math.PI-angle);
    line(-11,8,11,8);
    arc(0,8,3.25);
    arc(0,8,.15,0,7,true);
    for (let i=0; i<4; i++) {
      arc(i===0 || i===3 ? -11 : 11,i<2?-12:12,.76,i*Math.PI/2,(i+1)*Math.PI/2);
    }
    // The goal casts a soft shadow with a foreshortened grid.
    c.fillStyle = '#00285544';
    c.beginPath();
    c.moveTo(-4,-12); c.lineTo(-4,-14); c.lineTo(4.8,-14.2);
    c.lineTo(5,-13); c.lineTo(4,-12); c.fill();
    c.strokeStyle='#042b5833';
    c.lineWidth=.044;
    for(let i=0;i<=20;i++) line(-4+i*.4,-12,-3+i*.4,-13.95);
    for(let i=0;i<=6;i++) line(-4+i/6,-12-.325*i,4+i/6,-12-.325*i);
    c.lineWidth=.14;
    line(-3,-13,5,-13); line(4,-12,5,-13); line(-4,-12,-3,-13);
    c.strokeStyle='#08204b66';
    c.lineWidth=.22;
    line(-4,-12,-4,-14); line(4,-12,4,-14); line(-4,-14,4,-14);
  });
}

// Position-only builder for rigid pieces. Blending and depth order are reserved
// for the few translucent surfaces (the net and floodlight halos).
function batch(scene, material = new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide})) {
  const positions=[], colors=[], uvs=[], indices=[], lut=new Map();
  function face(a,b,c,d,color,uv) {
    const i=positions.length/3;
    positions.push(...a,...b,...c,...d);
    indices.push(i,i+1,i+2,i,i+2,i+3);
    if (uv) uvs.push(...uv);
    if (!color) return;
    if (!lut.has(color)) lut.set(color,new THREE.Color(color).toArray());
    const rgb=lut.get(color);
    colors.push(...rgb,...rgb,...rgb,...rgb);
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    if (uvs.length) g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    if (colors.length) g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setIndex(indices);
    const mesh=new THREE.Mesh(g,material);
    scene.add(mesh);
    return mesh;
  }
  return {face, finish};
}

function signage() {
  return texture(1024,512,c=>{
    function chevron(x,y,width,height,color) {
      c.fillStyle=color;
      c.beginPath(); c.moveTo(x,y); c.lineTo(x+width,y);
      c.lineTo(x+width+height*.34,y+height*.5); c.lineTo(x+width,y+height);
      c.lineTo(x,y+height); c.lineTo(x+height*.34,y+height*.5); c.fill();
    }
    for(let i=0;i<4;i++) {
      c.save();
      c.translate(0,i*128);
      const accent=['#f6fe42','#29f7e1','#ccd7ff','#f5f8ff'][i];
      c.fillStyle=['#101634','#0a2754','#4b25ac','#111d4c'][i];
      c.fillRect(0,0,1024,128);
      if(i===0 || i===2) {
        c.save();
        c.transform(1,0,-.22,1,0,0);
        c.font='1000 108px Arial, sans-serif';
        c.textAlign='right'; c.fillStyle='#fff'; c.strokeStyle=c.fillStyle; c.lineWidth=3;
        c.strokeText('KICK',525,102); c.fillText('KICK',525,102);
        c.textAlign='left'; c.fillStyle=accent; c.strokeStyle=accent;
        c.strokeText('RAID',545,102); c.fillText('RAID',545,102);
        c.restore();
        for(let j=0;j<3;j++) {
          chevron(35+j*50,20,30,88,accent);
          chevron(810+j*50,20,30,88,accent);
        }
      } else {
        for(let j=0;j<12;j++) {
          chevron(22+j*83,22,46,84,j%6<3?accent:'#3963ad');
        }
      }
      c.fillStyle='#08122a30';
      for(let y=0;y<128;y+=5) c.fillRect(0,y,1024,1.5);
      c.restore();
    }
  });
}

function makeGoal(scene, solids) {
  const map=texture(64,64,c=>{
    c.fillStyle='#d0faff';
    c.fillRect(28,0,8,64);
    c.fillRect(0,28,64,8);
  });
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  const net=batch(scene,new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,transparent:true,depthWrite:false,opacity:.72}));
  for(const x of [-4,4]) {
    net.face([x,0,-12],[x,0,-14],[x,3,-13],[x,3,-12],0,[0,0,5,0,2.5,8,0,8]);
  }
  net.face([-4,0,-14],[4,0,-14],[4,3,-13],[-4,3,-13],0,[0,0,20,0,20,8,0,8]);
  net.face([-4,3,-13],[4,3,-13],[4,3,-12],[-4,3,-12],0,[0,0,20,0,20,2.5,0,2.5]);
  net.finish();
  // Radial frame shading keeps the narrow goalposts visible at phone scale.
  function bar(a,b,r,tint) {
    const p=new THREE.Vector3(...a), q=new THREE.Vector3(...b);
    const axis=q.clone().sub(p).normalize();
    const u=new THREE.Vector3(axis.y===0?0:1,axis.y===0?1:0,0).cross(axis).normalize();
    const v=u.clone().cross(axis);
    const point=(s,i)=>s.clone().addScaledVector(u,r*Math.cos(i*Math.PI/4)).addScaledVector(v,r*Math.sin(i*Math.PI/4)).toArray();
    for(let i=0;i<8;i++) {
      const light=-Math.sin((i+.5)*Math.PI/4)*.42+Math.cos((i+.5)*Math.PI/4)*.58;
      solids.face(point(p,i),point(q,i),point(q,i+1),point(p,i+1),tint || (light<-.3?'#8daed8':light<0?'#c7ecff':'#ffffff'));
    }
  }
  for (const x of [-4.075,4.075]) {
    bar([x,.05,-12],[x,.05,-14],.065,'#95d0df');
    bar([x,.05,-14],[x,3.07,-13],.055,'#9dc8dd');
    bar([x,3.07,-13],[x,3.07,-12],.065,'#d7f7ff');
    bar([x,.1,-12],[x,3.14,-12],.092);
    bar([x,0,-12],[x,.21,-12],.106,'#4f68c0');
  }
  bar([-4.1,3.07,-13],[4.1,3.07,-13],.05,'#b3d6ef');
  bar([-4.1,.05,-14],[4.1,.05,-14],.05,'#95d0df');
  bar([-4.09,3.07,-12],[4.09,3.07,-12],.092);
  for (const x of [-11,11]) for (const z of [-12,12]) {
    bar([x,0,z],[x,1.38,z],.036,'#ffffff');
    bar([x,.05,z],[x,.15,z],.07,'#172942');
    const s=Math.sign(x);
    solids.face([x,1,z],[x+s*.54,.95,z+.15],[x+s*.54,1.34,z+.15],[x,1.4,z],'#ffdf34');
    solids.face([x,1,z],[x+s*.21,.98,z+.06],[x+s*.21,1.37,z+.06],[x,1.4,z],'#ff893c');
  }
}

export function buildStadium(scene) {
  let seed=7411;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const pick=array=>array[Math.floor(random()*array.length)];
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(26,32),new THREE.MeshBasicMaterial({map:turf(random)}));
  ground.rotation.x=-Math.PI*.5;
  scene.add(ground);
  const solids=batch(scene);
  makeGoal(scene,solids);
  const stands=[batch(scene),batch(scene),batch(scene)];
  const boards=batch(scene,new THREE.MeshBasicMaterial({map:signage(),vertexColors:true,side:THREE.DoubleSide}));
  const haloTex=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#edfaffce'); g.addColorStop(.22,'#7fe8ff69');
    g.addColorStop(.5,'#4d90ff2d'); g.addColorStop(1,'#3668ff00');
    c.fillStyle=g; c.fillRect(0,0,128,128);
  });
  const halos=batch(scene,new THREE.MeshBasicMaterial({map:haloTex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
  const ring=[[-10.7,-15.45],[10.7,-15.45],[12.85,-13.3],[12.85,12.3],[10.7,14.45],[-10.7,14.45],[-12.85,12.3],[-12.85,-13.3]];
  const flashPositions=[];
  const cool=['#315791','#1a326d','#354a9d','#373076','#24528d','#324382','#273968'];
  const palette=['#fec65e','#ff846c','#59e2df','#7474f7','#3a80e8','#ccb9ff','#f0edce','#e175bb'];
  for(let i=0;i<8;i++) {
    const [x,z]=ring[i], [ex,ez]=ring[(i+1)%8];
    const len=Math.hypot(ex-x,ez-z), tx=(ex-x)/len, tz=(ez-z)/len;
    const side=(i===2 || i===6), corner=(i%2===1);
    // u is the distance along a stand, y the elevation and r the depth into it.
    const point=(u,y,r)=>[x+tx*u+tz*r,y,z+tz*u-tx*r];
    const face=(u,v,y,h,r,col,out=solids,uv)=>out.face(point(u,y,r),point(v,y,r),point(v,h,r),point(u,h,r),col,uv);
    function band(y,h,r,col) {
      const end=.414214*r+.003;
      face(-end,len+end,y,h,r,col);
    }
    function floor(y,r,s,col) {
      const a=.414214*r+.003,b=.414214*s+.003;
      solids.face(point(-a,y,r),point(len+a,y,r),point(len+b,y,s),point(-b,y,s),col);
    }
    function box(u,y,r,w,h,d,front,top,edge,out=solids) {
      const a=u-w*.5, b=u+w*.5, l=r-d*.5, m=r+d*.5, t=y+h;
      face(a,b,y,t,l,front,out);
      if(top) out.face(point(a,t,l),point(b,t,l),point(b,t,m),point(a,t,m),top);
      for(const j of [a,b]) out.face(point(j,y,l),point(j,t,l),point(j,t,m),point(j,y,m),edge);
    }
    band(-1,.92,0,'#0b1734');
    band(.06,.103,-.015,'#28d9e5');
    floor(.92,0,.28,'#395387');
    floor(.93,0,.065,i%2?'#5a94e7':'#42d8e9');
    floor(.17,.28,1.25,'#151b36');
    band(.85,.9,-.015,i%3?'#40d4fa':'#ffdf5c');
    const ads=corner?1:side?4:3;
    for(let j=0;j<ads;j++) {
      const k=(i+(side?1:0)+j)%4;
      const l=j*len/ads, m=(j+1)*len/ads;
      if(corner) {
        face(l+.03,m-.03,.15,.8,-.01,'#ffffff',boards,[.25,.504,.75,.504,.75,.749,.25,.749]);
      } else {
        const tint=i===0 && j===1?'#5876ae':'#ffffff';
        face(l+.065,m-.065,.135,.82,-.01,tint,boards,[0,.754-k*.25,1,.754-k*.25,1,.997-k*.25,0,.997-k*.25]);
      }
    }
    // Lower tier of stands, including access stairs and small groups of fans.
    const rows=10;
    for(let j=0;j<rows;j++) {
      const r=1.25+j*.72, y=.4+j*.435, end=r*.414;
      band(y-.5,y,r,j%2?'#111c3b':'#0e1633');
      floor(y,r,r+.72,j%2?'#203059':'#192549');
      const count=Math.floor((len+2*end)/.51);
      for(let j2=0;j2<count;j2++) {
        const q=(j2+.5)/count;
        const u=-end+q*(len+2*end), d=r+.45+random()*.09;
        if(!corner && (Math.abs(q-.225)<.023 || Math.abs(q-.775)<.023)) {
          face(u-.24,u+.24,y-.075,y,r-.005,j%3?'#567090':'#f8b952');
          continue;
        }
        if(random()<.095) continue;
        const fan=pick(stands), level=y+random()*.12, hair=pick(['#151e42','#22274c','#162449','#333f72','#465996']);
        const shirt=random()<.24?pick(palette):pick(cool);
        const skin=pick(['#c098a4','#82647d','#a8808e','#81779e','#776889']);
        box(u,level,d,.37,.38,.31,shirt,null,'#14204c',fan);
        box(u,level+.35,d-.025,.32,.285,.29,hair,random()<.09?shirt:'#415884','#1f2b55',fan);
        face(u-.135,u+.135,level+.35,level+.51,d-.18,skin,fan);
        if(random()<.28) {
          const sign=pick([-1,1]), col=pick(palette);
          face(u+sign*.13,u+sign*.22,level+.14,level+.57,d-.19,shirt,fan);
          face(u+sign*.155,u+sign*.21,level+.57,level+.86,d-.19,col,fan);
        }
        if(random()<.016) flashPositions.push(point(u,level+.28,d-.33));
      }
    }
    // Upper concourse and crown.
    band(4.32,5.47,8.45,'#111938');
    band(4.76,4.86,8.42,'#39539d');
    band(5.31,5.44,8.42,i%2?'#5064ec':'#39ddff');
    floor(5.47,8.44,9.1,'#284880');
    floor(4.95,9.1,17.2,'#0e1c3e');
    band(-1,5.47,9.1,'#182851');
    floor(4.4,17.2,90,'#09112c');
    const n=Math.floor(len+7);
    for(let k=0;k<n;k++) face(-3.3+k,-2.44+k,4.98,5.13,8.41,k%5===0?'#ffe45e':'#2d69ad');

    // Tall banners and segmented LED floodlights beyond the back and side lines.
    if(i===4 || i===3 || i===5) continue;
    const towers=corner?[len*.5]:[len*.17,len*.83];
    for(let t=0;t<towers.length;t++) {
      const u=towers[t], y=corner?7.65:7, r=8;
      box(u,4.65,r,.26,y-4.3,.26,'#4166a5','#6490be','#203564');
      box(u,y-.64,r,3.7,1.28,.3,'#3c6093','#7496bd','#2d4472');
      for(let a=0;a<9;a++) for(let b=0;b<3;b++) {
        face(u+(a-4)*.391-.163,u+(a-4)*.391+.163,y+(b-1)*.397-.156,y+(b-1)*.397+.156,r-.16,random()<.25?'#abebff':'#ffffff');
      }
      face(u-4,u+4,y-3,y+3,r-.2,0,halos,[0,0,1,0,1,1,0,1]);
    }
    if(corner) continue;
    for(let k=0;k<5;k++) {
      const u=len*(.30+k*.1), y=6.27+(k%2)*.46;
      box(u,5.4,8.6,.055,y-5.23,.05,'#768fc0','#c7eeff','#292e47');
      const tone=pick(['#ffcb44','#406dfc','#9866ff','#09d7d2']);
      solids.face(point(u,y-.58,8.6),point(u+1.16,y-.81,8.83),point(u+1.16,y-.14,8.83),point(u,y+.09,8.6),tone);
      solids.face(point(u+.27,y-.59,8.59),point(u+.54,y-.645,8.64),point(u+.75,y-.065,8.68),point(u+.48,y-.012,8.63),'#e6eaff');
    }
  }
  solids.finish();
  boards.finish();
  const glow=halos.finish();
  const fans=stands.map(group=>group.finish());
  const flashes=new THREE.Points(new THREE.BufferGeometry().setFromPoints(flashPositions.map(p=>new THREE.Vector3(...p))),
    new THREE.PointsMaterial({map:haloTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,size:.54}));
  scene.add(flashes);
  return t=>{
    for(let i=0;i<fans.length;i++) fans[i].position.y=.048*Math.sin(t*4.9+i*2.15);
    glow.material.opacity=.88+.08*Math.sin(t*2.7);
    flashes.material.opacity=.45+.18*Math.sin(t*3.8);
  };
}
