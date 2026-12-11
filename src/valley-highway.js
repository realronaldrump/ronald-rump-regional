import * as T from 'three';
import {Kit,canvasTexture} from './terminal-kit.js';
import {height} from './landTerrain.js';
import {eastRoadZ,eastGrade,roadAccess} from './valley-routes.js';

export function addEastHighway(scene,helpers){
  const {staticKit,parkedCar,lights}=helpers,kit=new Kit(scene),p=[],co=[],c=new T.Color();
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  function groundPoint(x,offset=0){
    const derivative=(eastRoadZ(x+.1)-eastRoadZ(x-.1))*5,n=Math.hypot(1,derivative);
    return v(x-offset*derivative/n,eastGrade(x)+.13,eastRoadZ(x)+offset/n);
  }
  function tri(a,b,d,tint){c.set(tint);p.push(...a.toArray(),...b.toArray(),...d.toArray());for(let j=0;j<3;j++)co.push(c.r,c.g,c.b);}
  function strip(path,a,b,raise,tint){
    let l,r;for(const fn of path){const A=fn(a),B=fn(b);A.y+=raise;B.y+=raise;if(l){tri(l,r,B,tint);tri(l,B,A,tint);}l=A;r=B;}
  }
  const track=[];for(let i=0;i<=360;i++){const x=-100+i*200/360;track.push(n=>groundPoint(x,n));}
  strip(track,-2.68,2.68,.01,'#b4c2c6');strip(track,-2.47,2.47,.038,'#4b535a');
  for(const n of [-1.76,-.61,.61,1.76])for(const d of [-.18,.18])strip(track,n+d-.08,n+d+.08,.044,'#424b53');
  for(const n of [-2.35,2.35])strip(track,n-.025,n+.025,.06,'#dfdfd4');
  for(const n of [-.074,.074])strip(track,n-.025,n+.025,.063,'#e8b667');
  for(let x=-98;x<99;x+=4.35)for(const n of [-1.195,1.195])strip([o=>groundPoint(x,o),o=>groundPoint(x+1.38,o)],n-.027,n+.027,.061,'#d6dbd7');
  // A slim cutaway viaduct carries the highway above the exposed utility
  // gallery; vehicles remain visible and continuous across the section.
  const bridgeStart=-34.6,bridgeEnd=34.6;const structuralBlue='#58646b';
  for(let x=bridgeStart;x<bridgeEnd-.01;x+=1.65){
    const a=groundPoint(x),b=groundPoint(Math.min(x+1.65,bridgeEnd)),center=a.clone().lerp(b,.5);
    const yaw=-Math.atan2(b.z-a.z,b.x-a.x),len=a.distanceTo(b)+.055;
    kit.box(center.x,center.y-.29,center.z,len,.30,5.25,'#888b87',kit.matte,[0,yaw,Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z))]);
    for(const side of [-1,1]){
      const A=groundPoint(x,side*2.14),B=groundPoint(Math.min(x+1.65,bridgeEnd),side*2.14);
      const c=A.lerp(B,.5);kit.box(c.x,c.y-.48,c.z,len,.44,.11,structuralBlue,kit.metal,[0,yaw,0]);
      kit.box(c.x,c.y-.70,c.z,len,.059,.32,structuralBlue,kit.metal,[0,yaw,0]);
    }
  }
  for(const x of [-32.1,-11.2,18.5,32.1]){
    const q=groundPoint(x),bottom=-4.64,top=q.y-.48;
    kit.box(q.x,top-.14,q.z,.37,.22,4.67,'#8c8f8a');
    const n=groundPoint(x,.07);
    kit.cyl(n.x,(top+bottom)*.5,n.z,.32,top-bottom-.10,'#91948f',kit.matte);
    kit.box(n.x,bottom+.10,n.z,.85,.20,1.03,'#7e827e');
  }
  for(let x=-94;x<96;x+=2.3){
    const guard=Math.abs(x)<37||Math.abs(x)>83||x>50&&x<65;
    if(!guard)continue;
    for(const s of [-1,1]){
      const a=groundPoint(x,s*2.55),b=groundPoint(x+2.3,s*2.55);
      kit.box(a.x,a.y+.21,a.z,.08,.46,.092,'#818b89');
      kit.beam([a.x,a.y+.43,a.z],[b.x,b.y+.43,b.z],.057,.082,'#abb0aa',kit.metal);
    }
  }
  for(const side of [-1,1]){
    const ramp=[];for(let j=0;j<=60;j++){
      const t=j/60,[x,z]=roadAccess(side,t),[u,w]=roadAccess(side,Math.min(1,t+.002));
      const l=Math.hypot(u-x,w-z)||1; ramp.push(d=>{const xx=x-d*(w-z)/l,zz=z+d*(u-x)/l;return v(xx,height(xx,zz)+.155,zz);});
    }
    strip(ramp,-.86,.86,.02,'#7b8283');strip(ramp,-.65,.65,.031,'#566068');
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(co,3));g.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.63,metalness:.16,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 paving;').replace('#include <begin_vertex>','#include <begin_vertex>\npaving=position.xz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 paving;').replace('#include <color_fragment>',`#include <color_fragment>
      diffuseColor.rgb*=.95+.065*sin(paving.x*2.7+sin(paving.y*5.1))+.045*cos(paving.y*7.1+sin(paving.x*.62));`);
  };
  const road=new T.Mesh(g,mat);road.name='Colorado 82 / airport access and section bridge';road.receiveShadow=true;scene.add(road);
  const signTex=canvasTexture(216,260,(c,w,h)=>{
    c.fillStyle='#ececde';c.fillRect(0,0,w,h);c.lineWidth=7;c.strokeStyle='#273540';c.strokeRect(5,5,w-10,h-10);
    c.fillStyle='#375a79';c.fillRect(9,12,w-18,28);c.fillRect(9,64,w-18,28);
    c.beginPath();c.arc(88,52,37,.17*Math.PI,1.83*Math.PI);c.lineTo(88,52);c.closePath();c.fillStyle='#a94d44';c.fill();
    c.beginPath();c.arc(88,52,14,0,2*Math.PI);c.fillStyle='#e0bc5c';c.fill();
    c.fillStyle='#273540';c.textAlign='center';c.font='bold 120px Arial';c.fillText('82',w/2,200);
    c.fillStyle='#355749';c.fillRect(8,212,w-16,38);c.fillStyle='#e4e4ce';c.font='bold 23px Arial';c.fillText('ASPEN',w/2,240);
  });
  const panelMat=new T.MeshBasicMaterial({map:signTex}),panelGeo=new T.PlaneGeometry(.98,1.18);
  for(const [x,s] of [[-75,-1],[62,1],[-44,1],[88,-1]]){
    const q=groundPoint(x,s*2.93),yaw=s>0?-.80:1.80;
    kit.box(q.x,q.y+.79,q.z,.073,1.58,.084,'#89928e');kit.box(q.x,q.y+1.57,q.z,1.05,1.25,.08,'#546059',kit.metal,[0,yaw,0]);
    const obj=new T.Mesh(panelGeo,panelMat);obj.position.set(q.x+.05*Math.sin(yaw),q.y+1.57,q.z+.05*Math.cos(yaw));obj.rotation.y=yaw;scene.add(obj);
  }
  // Alternating shielded lamps on the bridge, with their reflections pitched
  // along the grade. Keep the light off the exposed gallery below.
  for(let i=0;i<19;i++){
    const x=-90+i*10,side=i%2?1:-1,p=groundPoint(x,side*2.51);
    const head=groundPoint(x,side*1.89),q=groundPoint(x,side*1.28),a=groundPoint(x+1,side*1.28);
    const pitch=-Math.atan2(a.y-q.y,Math.hypot(a.x-q.x,a.z-q.z)),yaw=Math.atan2(a.x-q.x,a.z-q.z);
    kit.cyl(p.x,p.y+1.13,p.z,.042,2.32,'#536573');
    kit.beam([p.x,p.y+2.26,p.z],[head.x,p.y+2.51,head.z],.059,.058,'#586675');
    kit.box(head.x,p.y+2.51,head.z,.37,.106,.25,'#36434d',kit.metal,[0,yaw,0]);
    kit.box(head.x,p.y+2.45,head.z,.32,.036,.20,'#ffcf85',kit.lit,[0,yaw,0]);
    lights.lens(head.x,p.y+2.43,head.z,'#ffb75d',1.9,1.43);
    lights.spill(q.x,q.y+.084,q.z,4.82,8.32,'#ffae59',.29,{pitch,yaw});
  }
  kit.draw();const vehicles=[],palette=['#9aa2a3','#846854','#7d8b9a','#bfc7bf','#71656c','#50646b','#9c5142','#89918a'];
  // Cars in a lane share a speed and irregular fixed gaps. The inner lanes
  // pass the slower ones without vehicles catching one another on wraparound.
  const gaps=[.012,.089,.28,.401,.64,.825];
  for(let lane=0;lane<4;lane++)for(let j=0;j<gaps.length;j++){
    const k=staticKit(),o=new T.Group(),side=lane<2?1:-1,fast=lane%2===0,ln=side*(fast?.61:1.76);
    const i=(lane*5+j)%palette.length;
    parkedCar(k,v(0,0,0),0,palette[i]);
    if(i%3===1){
      k.box(0,.411,-.29,.605,.271,.78,palette[i]);
      k.box(0,.51,-.26,.626,.128,.65,'#3a515e');
      k.box(0,.594,-.25,.64,.061,.69,palette[i]);
      for(const sign of [-1,1])k.box(sign*.21,.646,-.125,.042,.063,.8,'#263741');
    }
    k.finish(o,'CO 82 traffic',false);scene.add(o);lights.vehicle(o);
    vehicles.push({o,ln,side,rate:fast?5.7:4.9,phase:gaps[j]+lane*.133});
  }
  return t=>vehicles.forEach(car=>{
    const u=((car.phase+t*car.rate/204)%1+1)%1,x=(-102+204*u)*car.side,a=groundPoint(x,car.ln),b=groundPoint(x+car.side*.18,car.ln);
    const carSurface=a.y+.047;car.o.visible=Math.abs(x)<99.4&&height(a.x,a.z)<carSurface+1.05;
    car.o.position.set(a.x,carSurface,a.z);car.o.rotation.set(0,Math.atan2(b.x-a.x,b.z-a.z),0);
    car.o.rotateX(-Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z)));
  });
}
