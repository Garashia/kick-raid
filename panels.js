// Modular walls painted at pitch scale. Shared with the non-WebGL renderer.
const maps=new Map();
export function panel(type,top=false){
 const k=type+3*(top?1:0);
 if(maps.has(k))return maps.get(k);
 const a=document.createElement('canvas'),W=a.width=384,H=a.height=top?384:[248,940,416][type],c=a.getContext('2d');
 const box=(col,...r)=>{c.fillStyle=col;c.fillRect(...r)};
 const poly=(col,...pts)=>{c.fillStyle=col;c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.closePath();c.fill()};
 const ink='#101731',edge='#51658c',orange='#ffab25';
 const stud=(x,y)=>{for(const [v,off,size] of [[ink,1,8],['#aebad1',-2,5],[edge,1,4]]){c.fillStyle=v;c.beginPath();c.arc(x,y+off,size,0,7);c.fill()}};
 const bar=(x,y,w,h,color)=>{
   box(ink,x-4,y-4,w+8,h+8);box(color,x,y,w,h);box('#fff4bb90',x,y,w,5);box('#09092066',x,y+h-8,w,8);
 };
 const stripes=(y,h=34)=>{
   bar(9,y,W-18,h,orange);
   for(let i=0;i<7;i++)poly(ink,12+i*49,y+h,36+i*49,y+h,61+i*49,y,37+i*49,y);
 };
 box(ink,0,0,W,H);
 if(type===2){
   for(let j=0;j<7;j++)bar(14+j*51,0,46,H,['#a8501e','#bb6028','#d8752f'][j%3]);
   for(let sign of [1,-1]){
     c.save();c.translate(W/2,H/2);c.rotate(sign*.78);bar(-21,-250,42,500,'#f2a64c');c.restore();
   }
   for(let i of [8,W-45])bar(i,0,37,H,'#ea9339');
   for(let i of [10,H-50])bar(6,i,W-12,40,'#efaa54');
   for(let x of [28,W-28])for(let y of [29,H-29])stud(x,y);
 }else{
   const low=!type;
   bar(8,8,W-16,H-16,low?'#e75a26':'#344264');
   bar(38,50,W-76,H-100,low?'#a92e29':'#202946');
   for(let i=0;i<8;i++)bar(46+i*37,56,29,H-112,low?'#de481f':'#2a3659');
   for(let x of [10,W-38]){
     bar(x,20,28,H-40,low?orange:edge);
     for(let y of [60,H-60])stud(x+14,y)
   }
   if(!top&&type===1){
     for(let j of [155,638]){
       bar(20,j,344,130,'#46537a');
       for(let i=0;i<5;i++)bar(64,j+17+i*21,256,12,'#192540');
       for(let x of [42,342])for(let y of [j+24,j+108])stud(x,y);
     }
     bar(0,85,384,53,'#7386a1');bar(0,H-120,384,46,'#7585a5');
     for(let x of [27,308]){bar(x,76,48,70,edge);bar(x,H-134,48,72,edge);stud(x+24,107);stud(x+24,H-97)}
     bar(70,336,244,246,'#17233f');
     for(let i=0;i<3;i++){
       let y=375+i*62;
       poly(i===0?'#ffdf63':orange,95,y+41,192,y,289,y+41,289,y+73,192,y+32,95,y+73);
     }
     for(let i=0;i<3;i++)bar(133+i*45,833,33,12,'#77fffb');
   }else if(!top){
     for(let i=0;i<3;i++){
       const x=78+81*i;
       poly('#fff6d7',x-11,132,x+32,89,x+75,132,x+75,161,x+32,120,x-11,161);
     }
   }
   stripes(13);stripes(H-47);
 }
 maps.set(k,a);return a;
}

// Floor markings are rendered below the athletes and behind solid cover.
export function marking(level){
 const k=level+10;
 if(maps.has(k))return maps.get(k);
 const a=document.createElement('canvas');
 a.width=a.height=96;
 const c=a.getContext('2d'),color=['#71ffff','#ff3545','#ffde43'][level];
 c.fillStyle=color+['32','87','9c'][level];c.fillRect(2,2,92,92);
 c.lineWidth=4;c.strokeStyle=color;c.strokeRect(2,2,92,92);
 if(level===1){
   c.fillStyle='#10172e';c.beginPath();c.arc(48,48,17,0,Math.PI*2);c.fill();
   c.fillStyle='#ff755f';c.fillRect(45,36,6,14);c.fillRect(45,54,6,6);
 }
 maps.set(k,a);return a;
}
