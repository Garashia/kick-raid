// Pre-rendered views of our own Three.js meshes for browsers without WebGL.
// Projection, ray picking, match state, timing and user input stay unchanged.
export async function loadLight(canvas){
  const images={};
  await Promise.all(['intro-wide','intro-tall','pitch-wide','pitch-tall','squad'].map(async id=>{
    const image=new Image();image.src='./'+id+'.webp';await image.decode();images[id]=image;
  }));
  const c=canvas.getContext('2d',{alpha:false});
  const tau=2*Math.PI;
  let lastMenu=false;
  const {squad}=images;
  function actor(p,size,x,y,angle=0,sy=1){
    c.save();c.translate(p.x,p.y);c.rotate(angle);
    c.drawImage(squad,x*128,y*128,128,128,-size/2,-size*sy/2,size,size*sy);
    c.restore();
  }
  function disc(p,r,color,ratio=.73){
    c.fillStyle=color;c.beginPath();c.ellipse(p.x,p.y,r,r*ratio,0,0,tau);c.fill();
  }
  return {
    resize(w,h,d){
      canvas.width=w*d;canvas.height=h*d;
      c.setTransform(d,0,0,d,0,0);lastMenu=false;
    },
    draw(v,m){
      const {w,h,cam,t}=v,ratio=w/h;
      if(!m){
        if(lastMenu)return;
        const tall=ratio<.91,img=images[tall?'intro-tall':'intro-wide'];
        const iy=tall?5.65:3.94;
        const target=tall?Math.max(5.65,3.37/ratio):Math.max(3.94,5.03/ratio);
        const height=Math.max(h*iy/target,w*img.height/img.width);
        const width=height*img.width/img.height;
        c.fillStyle='#0b1341';c.fillRect(0,0,w,h);
        c.drawImage(img,(w-width)*(tall?.5315:.711),(h-height)*(tall?.5125:.5),width,height);
        lastMenu=true;return;
      }
      lastMenu=false;
      const img=images[ratio<.9?'pitch-tall':'pitch-wide'],a=cam.projectionMatrix.elements;
      const k=cam.position.length()*2*38;
      const width=img.width*w*a[0]/k,height=img.height*h*a[5]/k;
      const center=v.at(0,0,0);
      c.fillStyle='#091331';c.fillRect(0,0,w,h);
      c.drawImage(img,center.x-width/2,center.y-height/2,width,height);
      const scale=p=>v.at(p.x+1,0,p.z).x-v.at(p.x,0,p.z).x;
      function sprite(p,x,y,angle=0,rise=1,lift=0){
        const scl=scale(p),foot=v.at(p.x,0,p.z),pt=v.at(p.x,rise+lift,p.z);
        disc(foot,.92*scl,'#04133666',.52);
        if(!m.flight&&p===m.holder){
          c.strokeStyle='#ffeb33';c.lineWidth=Math.max(2,scl*.105);
          c.beginPath();c.ellipse(foot.x,foot.y,.94*scl,.72*scl,0,0,tau);c.stroke();
        }
        actor(pt,3.6*scl,x,y,angle,rise);
      }
      sprite(m.gk,1,9,-m.gk.lean*.2);
      for(const b of m.bots){
        const p=v.at(b.x,0,b.z),r=scale(b);
        disc(p,r*1.16,b.state==='up'?'#ff4670':b.state==='warn'?'#ffdf32':b.state==='sleep'?'#577692':'#b698fa');
        disc(p,r*1.02,'#151730');
        if(b.state==='up')sprite(b,0,9,0,1,.04*Math.sin(t*7+b.x));
      }
      m.players.map((p,i)=>({p,i})).sort((a,b)=>a.p.z-b.p.z).forEach(({p,i})=>{
        const dir=(Math.round(p.face*8/tau)+8)%8;
        const cycle=p.run?1+Math.floor(t*5+i)%2:0;
        sprite(p,dir,i*3+cycle,p.kick?-.16:0,1,p.run?.11*Math.abs(Math.sin(t*10)):0);
      });
      const b=m.ball,off=m.flight?0:.52;
      disc(v.at(b.x+off,0,b.z),.47*scale(b),'#00183266');
      actor(v.at(b.x+off,b.y,b.z+off*.37),3.8*scale(b),2,9,m.flight||m.holder.run?t*6:0);
    }
  };
}
