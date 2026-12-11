import * as THREE from 'three';
import {villageWindowSpill} from './land-window-light.js';
import {addEastHighway} from './valley-highway.js';
import {villageClearance,eastRoadReserved} from './valley-routes.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {randomSource,height,grade,roadZ,noise,clamp,mix,smooth,facilityGrade} from './landTerrain.js';

import {lanes,curbLoops} from './landRoadBed.js';
import {createTransit} from './landTransit.js';

const up=new THREE.Vector3(0,1,0),v3=(x,y,z)=>new THREE.Vector3(x,y,z);
const basisBox=new THREE.BoxGeometry(1,1,1),tube=new THREE.CylinderGeometry(1,1,1,8),sphere=new THREE.SphereGeometry(1,9,7);
const solidMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87,side:THREE.DoubleSide});
const glowMaterial=new THREE.MeshBasicMaterial({vertexColors:true});
solidMaterial.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 villagePos; varying vec3 villageNormal;').replace('#include <begin_vertex>','#include <begin_vertex>\nvillagePos=position;villageNormal=normal;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 villagePos;varying vec3 villageNormal;
    float villageNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec3 a=vec3(1.,57.,113.);float n=dot(i,a);
      vec4 x=fract(sin(vec4(n,n+57.,n+113.,n+170.))*43758.5453);
      vec4 y=fract(sin(vec4(n+1.,n+58.,n+114.,n+171.))*43758.5453);
      vec4 r=mix(x,y,f.x);return mix(mix(r.x,r.y,f.y),mix(r.z,r.w,f.y),f.z);}
    `).replace('#include <color_fragment>',`#include <color_fragment>
      float coarse=villageNoise(villagePos*vec3(2.5,2.0,2.5));
      float grit=villageNoise(villagePos*27.0);
      float vertical=1.-abs(normalize(villageNormal).y);
      float lumber=smoothstep(.010,.053,diffuseColor.r-diffuseColor.b)*vertical;
      float brush=villageNoise(villagePos*vec3(1.8,40.,1.8));
      diffuseColor.rgb*=.86+.21*coarse+.085*grit+lumber*.16*(brush-.5);
    `);
};
function staticKit() {
  const bins=new Map(),materials=new Map();
  function material(color,emission=0){
    const key=color+'/'+emission;
    if(!materials.has(key)){
      const m=new THREE.MeshStandardMaterial({color,roughness:emission?.48:.86,
        metalness:0,emissive:emission?color:0,emissiveIntensity:emission,side:THREE.DoubleSide});
      materials.set(key,m);
    }return materials.get(key);
  }
  function shape(geom,p,scale,orientation,color,emit){
    const mat=material(color,emit),list=bins.get(mat)||[];
    const copy=geom.index?geom.toNonIndexed():geom.clone();
    copy.deleteAttribute('uv');
    copy.applyMatrix4(new THREE.Matrix4().compose(p,orientation,scale));list.push(copy);bins.set(mat,list);
  }
  function box(x,y,z,sx,sy,sz,color,ay=0,ax=0,az=0,emit=0){
    shape(basisBox,v3(x,y,z),v3(sx,sy,sz),new THREE.Quaternion().setFromEuler(new THREE.Euler(ax,ay,az,'YXZ')),color,emit);
  }
  function rod(a,b,r,color,emit=0){
    const delta=b.clone().sub(a),len=delta.length();
    shape(tube,a.clone().lerp(b,.5),v3(r,len,r),new THREE.Quaternion().setFromUnitVectors(up,delta.normalize()),color,emit);
  }
  function ball(x,y,z,sx,sy,sz,color,emit=0){
    shape(sphere,v3(x,y,z),v3(sx,sy,sz),new THREE.Quaternion(),color,emit);
  }
  function raw(positions,color,emit=0){
    const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geom.computeVertexNormals();
    const m=material(color,emit),a=bins.get(m)||[];a.push(geom);bins.set(m,a);
  }
  function finish(parent,name,shadow=true){
    const buckets=[[],[]];
    for(const [mat,geoms] of bins){
      const glows=mat.emissiveIntensity>0, tint=mat.color.clone().multiplyScalar(glows?1+mat.emissiveIntensity:1);
      for(const geom of geoms){
        const colors=new Float32Array(geom.attributes.position.count*3);
        for(let i=0;i<colors.length;i+=3){colors[i]=tint.r;colors[i+1]=tint.g;colors[i+2]=tint.b;}
        geom.setAttribute('color',new THREE.BufferAttribute(colors,3));buckets[glows?1:0].push(geom);
      }
      mat.dispose();
    }
    buckets.forEach((geoms,k)=>{
      if(!geoms.length)return;
      const merged=mergeGeometries(geoms),mesh=new THREE.Mesh(merged,k?glowMaterial:solidMaterial);
      mesh.name=name;mesh.castShadow=!k&&shadow;mesh.receiveShadow=!k&&shadow;parent.add(mesh);
      geoms.forEach(g=>g.dispose());
    });
  }
  return {box,rod,ball,raw,finish};
}
function highwayPoint(x,offset=0){
  const dz=(roadZ(x+.05)-roadZ(x-.05))/.1,l=Math.hypot(1,dz);
  return v3(x-offset*dz/l,grade(x),roadZ(x)+offset/l);
}
function stripSurface(kit,samples,left,right,raise,color){
  let prev=null;
  for(const frame of samples){
    const a=frame(left),b=frame(right);a.y+=raise;b.y+=raise;
    if(prev)kit.raw([...prev[0].toArray(),...a.toArray(),...b.toArray(),...prev[0].toArray(),...b.toArray(),...prev[1].toArray()],color);
    prev=[a,b];
  }
}
function portal(kit,x,dir){
  const center=highwayPoint(x),t=highwayPoint(x+.2).sub(highwayPoint(x-.2)).setY(0).normalize().multiplyScalar(dir),n=v3(-t.z,0,t.x);
  const local=(u,y,d)=>center.clone().addScaledVector(n,u).addScaledVector(t,d).addScaledVector(up,y);
  const shape=(r,theta,d)=>local(r*Math.cos(theta),.96+r*Math.sin(theta),d);
  const quarry='#646a68',lining='#7a7d78',dark='#20282b';
  const arr=[];
  for(let i=0;i<18;i++){
    const a=i/18*Math.PI,b=(i+1)/18*Math.PI;
    const pts=[shape(1.75,a,0),shape(2.10,a,0),shape(2.10,b,0),shape(1.75,a,0),shape(2.10,b,0),shape(1.75,b,0)];
    kit.raw(pts.flatMap(v=>v.toArray()),i%3===0?lining:quarry);
    const inside=[shape(1.75,a,0),shape(1.75,a,2.2),shape(1.75,b,2.2),shape(1.75,a,0),shape(1.75,b,2.2),shape(1.75,b,0)];
    kit.raw(inside.flatMap(v=>v.toArray()),dark);
    arr.push(...local(0,0,2.19).toArray(),...shape(1.75,a,2.19).toArray(),...shape(1.75,b,2.19).toArray());
  }
  kit.raw(arr,'#0b1014');
  const rect=[local(-1.76,0,2.19),local(1.76,0,2.19),local(1.76,.98,2.19),local(-1.76,0,2.19),local(1.76,.98,2.19),local(-1.76,.98,2.19)];
  kit.raw(rect.flatMap(v=>v.toArray()),'#0b1014');
  for(const s of [-1,1]){
    const p=local(s*1.93,.49,.70);kit.box(p.x,p.y,p.z,.40,.98,1.52,quarry,Math.atan2(t.x,t.z));
    const w=local(s*1.48,1.21,.65);kit.ball(w.x,w.y,w.z,.12,.082,.11,'#ffbe6c',2.5);
  }
}
function cabin(kit,x,z,w,d,h,yaw,index,facades){
  const y=height(x,z)-.07,cos=Math.cos(yaw),sin=Math.sin(yaw),pitch=.55+.07*(index%3);
  const loc=(lx,ly,lz)=>v3(x+lx*cos+lz*sin,y+ly,z-lx*sin+lz*cos);
  function box(lx,ly,lz,sx,sy,sz,col,az=0,emit=0){
    const v=loc(lx,ly,lz);kit.box(v.x,v.y,v.z,sx,sy,sz,col,yaw,0,az,emit);
  }
  const wood=facades[index%facades.length],trim='#514538',frost='#d7e3e6',glow='#ffd395';
  box(0,-.28,0,w+.12,1.12,d+.13,'#575955');
  box(0,h*.5+.17,0,w,h,d,wood);
  for(let k=0;k<Math.floor(h/.17);k++){
    const top=.18+k*.17;
    box(0,top,d/2+.012,w,.022,.025,trim);
    box(-w/2-.009,top,0,.023,.019,d,trim);
  }
  const walltop=h+.17, ridge=walltop+w*.5*Math.tan(pitch);
  const p=(x,y,z)=>loc(x,y,z).toArray();
  for(const s of [-1,1]) kit.raw([...p(-w/2,walltop,s*d/2),...p(w/2,walltop,s*d/2),...p(0,ridge,s*d/2)],wood);
  const rw=(w/2+.18)/Math.cos(pitch), depth=d+.38;
  for(const s of [-1,1]){
    const mid=s*(w/4+.09),roofY=ridge-Math.abs(mid)*Math.tan(pitch);
    box(mid,roofY,0,rw,.13,depth,'#494b48',-s*pitch);
    box(mid,roofY+.076,0,rw+.01,.12,depth+.06,frost,-s*pitch);
  }
  // Tin flashing, rafter tails, a rain chain and a crust of snow above the eaves.
  for(const sign of [-1,1]){
    for(let k=0;k<7;k++)box(sign*(w*.5+.09),walltop-.035,-d*.49+k*d*.163,.20,.077,.058,trim,0);
    box(sign*(w*.5+.13),walltop-.057,0,.105,.085,depth+.02,'#687071');
    box(sign*(w*.5+.075),walltop*.48,-d*.45,.058,walltop*.95,.058,'#767e80');
    if((index+sign)%3===0)for(let k=0;k<8;k++){
      const offset=-.41*d+k*.11*d;const drop=.09+.11*noise(index*11+k,32);
      const a=loc(sign*(w*.5+.15),walltop-.02,offset),b=loc(sign*(w*.5+.15),walltop-drop,offset);
      kit.rod(a,b,.012,'#c0d5d9');
    }
  }
  if(index%3===2){
    const xDorm=w*.19,roofY=ridge-xDorm*Math.tan(pitch);
    box(xDorm,roofY+.13,-d*.13,.38,.32,.44,wood);
    box(xDorm+.008,roofY+.309,-d*.13,.49,.068,.55,'#d7dfe0',-.12);
    box(xDorm+.205,roofY+.165,-d*.13,.016,.157,.28,'#debc8a',0,.62);
  }else if(index%3===1){
    for(let k=0;k<3;k++)box(w*.23,ridge-w*.23*Math.tan(pitch)+.174,-d*.34+k*d*.24,.47,.039,d*.215,'#71818a',-pitch);
  }
  box(-w*.24,ridge+.08,d*.19,.26,.87,.33,'#76675c');
  box(-w*.24,ridge+.53,d*.19,.33,.045,.4,frost);
  for(let j=0;j<4;j++)box(-w*.24,ridge+.46-j*.13,d*.19,.266,.014,.336,'#958579');
  for(const side of [-1,1]){
    const bx=side*w*.485;
    for(const sign of [-1,1])box(bx,walltop*.5,sign*d*.482,.105,walltop,.10,'#514538');
  }
  if(index%3!==0){
    const overhang=Math.min(w*.53,1.43);
    box(0,.28,d*.51+.25,overhang,.13,.62,'#796b58');
    box(0,walltop-.04,d*.51+.24,overhang+.15,.11,.77,'#665e51');
    box(0,walltop+.035,d*.51+.24,overhang+.19,.078,.80,'#d3dde0');
    for(const side of [-1,1])box(side*(overhang*.47),walltop*.51,d*.51+.53,.075,walltop*.89,.075,'#6d5844');
  }
  for(const side of [-1,1]){
    for(let k=0;k<3;k++) {
      const pz=d*(k-1)*.29;
      box(side*(w*.5+.018),.18+h*.59,pz,.046,h*.43,d*.18,trim);
      box(side*(w*.5+.042),.18+h*.59,pz,.035,h*.33,d*.14,glow,0,.72+.22*(index%4));
      box(side*(w*.5+.065),.18+h*.59,pz,.011,h*.34,.025,trim);
      box(side*(w*.5+.052),.18+h*.438,pz,.084,.036,d*.207,trim);
      box(side*(w*.5+.070),.18+h*.60,pz,.015,.022,d*.152,trim);
      const drawn=.12+.52*noise(index*5+k,side*4+20);
      box(side*(w*.5+.064),.18+h*.62,pz-d*.060,.012,h*.34,d*.105*drawn,'#b89e7e');
      if((k+index)%3===0)box(side*(w*.5+.058),.18+h*.704,pz,.013,h*.080,d*.144,'#987653');
    }
  }
  for(const side of [-1,1]){
    box(side*w*.26,.17+h*.57,d*.5+.02,w*.2,h*.42,.052,trim);
    box(side*w*.26,.17+h*.57,d*.5+.05,w*.158,h*.32,.033,glow,0,1.35);
  }
  box(0,.17+h*.39,d*.5+.018,w*.16,h*.77,.05,trim);
  box(0,.25,d*.5+.17,w*.34,.15,.4,'#7b7267');
  box(0,h*.66+.17,d*.50+.052,w*.11,h*.21,.016,'#dcc19a',0,.42);
  box(w*.048,h*.38+.17,d*.50+.068,.022,.049,.023,'#bfae8e');
  for(let k=0;k<3;k++)box(0,.19-.064*k,d*.5+.28+k*.13,w*.30,.095,.145,'#8c8273');
  box(w*.16,h*.64+.17,d*.5+.10,.087,.15,.096,'#ffe0aa',0,2.1);
  box(w*.16,h*.64+.267,d*.5+.10,.13,.035,.136,trim);
  for(let k=0;k<5;k++){
    const a=loc(-w*.52,.25+k%2*.082,-.37*d+k*.12),b=loc(-w*.52,.25+k%2*.082,-.37*d+k*.12+.28);
    kit.rod(a,b,.079,'#775a43');
  }
  if(index%3===1){
    box(0,.15,-d*.66,w*.78,.14,d*.38,trim);
    for(const s of [-1,1])box(s*w*.35,.48,-d*.8,.06,.66,.06,trim);
    box(0,.78,-d*.81,w*.78,.06,.065,trim);
  }
  return loc(-w*.24,ridge+.57,d*.19);
}
function parkedCar(kit,p,yaw,col) {
  const f=(x,z)=>v3(p.x+x*Math.cos(yaw)+z*Math.sin(yaw),p.y,p.z-x*Math.sin(yaw)+z*Math.cos(yaw));
  const local=(x,h,z,sx,sy,sz,c,em=0)=>{const q=f(x,z);kit.box(q.x,q.y+h,q.z,sx,sy,sz,c,yaw,0,0,em);};
  const bodyPoint=(x,y,z)=>f(x,z).addScaledVector(up,y);
  local(0,.19,0,.64,.19,1.52,col);
  local(0,.145,.766,.59,.086,.055,'#5c6364');
  local(0,.143,-.766,.60,.07,.052,'#555c60');
  const canopyPts=[];
  const section=[[-.51,.282,.295],[-.32,.492,.247],[.17,.505,.25],[.43,.287,.297]];
  for(let j=0;j<section.length-1;j++){
    const [z0,y0,w0]=section[j],[z1,y1,w1]=section[j+1];
    const rect=[bodyPoint(-w0,y0,z0),bodyPoint(w0,y0,z0),bodyPoint(w1,y1,z1),bodyPoint(-w0,y0,z0),bodyPoint(w1,y1,z1),bodyPoint(-w1,y1,z1)];
    kit.raw(rect.flatMap(v=>v.toArray()),j===1?col:'#546675');
    for(const side of [-1,1]){
      const rect=[bodyPoint(side*.30,.281,z0),bodyPoint(side*w0,y0,z0),bodyPoint(side*w1,y1,z1),bodyPoint(side*.30,.281,z0),bodyPoint(side*w1,y1,z1),bodyPoint(side*.30,.281,z1)];
      kit.raw(rect.flatMap(v=>v.toArray()),'#485b67');
    }
  }
  for(const side of [-1,1]){
    for(const dz of [-.47,.47]){
      kit.rod(bodyPoint(side*.273,.127,dz),bodyPoint(side*.344,.127,dz),.128,'#252b2d');
      kit.rod(bodyPoint(side*.344,.127,dz),bodyPoint(side*.348,.127,dz),.069,'#909494');
    }
    kit.rod(bodyPoint(side*.30,.283,-.10),bodyPoint(side*.253,.495,-.10),.016,'#414748');
    local(side*.32,.336,.22,.083,.045,.069,col);
    local(side*.218,.225,.764,.158,.061,.022,'#ffdfa5',2.6);
    local(side*.222,.222,-.767,.138,.058,.024,'#bd3930',1.45);
  }
  local(0,.216,.768,.20,.049,.019,'#373f44');

}
export function settlement(scene,lights){
  const kit=staticKit(),rand=randomSource(209118),cars=[],figures=[];
  const hw=[];
  for(let x=-101;x<=101;x+=.58)hw.push(o=>highwayPoint(x,o));
  stripSurface(kit,hw,-1.73,1.73,0,'#9ca7a8');
  stripSurface(kit,hw,-1.26,1.26,.021,'#434b52');
  for(const lane of [-.61,.61])for(const tire of [-.25,.25])
    stripSurface(kit,hw,lane+tire-.072,lane+tire+.072,.030,'#363f47');
  for(const s of [-1,1])stripSurface(kit,hw,s*1.13-.023,s*1.13+.023,.035,'#c0c5c2');
  for(let x=-96;x<96;x+=2.55)stripSurface(kit,[o=>highwayPoint(x,o),o=>highwayPoint(x+1.1,o)],-.027,.027,.035,'#e1b970');
  for(let x=-94;x<94;x+=2.65){
    if(Math.sin(x*.079+.7)<-.38)continue;
    for(const s of [-1,1]){
      const a=highwayPoint(x,s*1.46),b=highwayPoint(x+2.65,s*1.46);
      kit.rod(a,a.clone().addScaledVector(up,.43),.036,'#7d8889');
      a.y+=.35;b.y+=.35;kit.rod(a,b,.037,'#a3aaaa');
      if(Math.floor(x)%3===0)kit.ball(a.x,a.y+.07,a.z,.047,.048,.04,'#f1ba6a',.60);
    }
  }
  // Concrete seat abutments and twin weathered steel girders span each creek crossing.
  for(const x0 of [-64.5,-41.3]){
    const start=x0-4.4,end=x0+4.4,dir=highwayPoint(x0+.1).sub(highwayPoint(x0-.1)).normalize();
    const yaw=Math.atan2(dir.x,dir.z),center=highwayPoint(x0);
    for(let xx=start;xx<end-.01;xx+=.55){
      const far=Math.min(xx+.55,end);
      for(const side of [-1,1]){
        const a=highwayPoint(xx,side*1.48),b=highwayPoint(far,side*1.48);
        a.y-=.058;b.y-=.058;const c=b.clone();c.y-=.22;const d=a.clone();d.y-=.22;
        kit.raw([a,b,c,a,c,d].flatMap(pt=>pt.toArray()),'#71777a');
      }
    }
    for(const side of [-1,1]){
      const a=highwayPoint(start,side*1.12),b=highwayPoint(end,side*1.12),mid=a.clone().lerp(b,.5);
      kit.box(mid.x,mid.y-.54,mid.z,.105,.32,a.distanceTo(b),'#795f53',yaw);
      kit.box(mid.x,mid.y-.71,mid.z,.234,.046,a.distanceTo(b),'#726051',yaw);
      for(let n=0;n<9;n++){const pt=a.clone().lerp(b,n/8);kit.box(pt.x,pt.y-.54,pt.z,.15,.31,.045,'#8b7665',yaw);}
    }
    for(const endX of [start,end]){
      const a=highwayPoint(endX);kit.box(a.x,a.y-.85,a.z,3.35,1.40,.42,'#87877f',yaw);
      for(const side of [-1,1]){const b=highwayPoint(endX,side*1.44);kit.box(b.x,b.y+.19,b.z,.16,.35,.44,'#b1b2aa',yaw);}
    }
  }
  portal(kit,-96.7,-1);portal(kit,96.7,1);
  const samples=lanes.map(curve=>curve.getSpacedPoints(240));
  const houses=[],chimneys=[],lamps=[],porchGlows=[],cabinLights=[];
  for(let j=0;j<2;j++){
    const curve=lanes[j],track=samples[j];
    const strips=track.map((p,i)=>{
      const t=track[Math.min(track.length-1,i+1)].clone().sub(track[Math.max(0,i-1)]).normalize();
      return o=>{const x=p.x-o*t.z,z=p.z+o*t.x;return v3(x,height(x,z),z);};
    });
    stripSurface(kit,strips,-.91,.91,.095,'#afbec6');
    stripSurface(kit,strips,-.68,.68,.11,'#626b70');
    for(const lane of [-.31,.31])for(const tread of [-.17,.17])
      stripSurface(kit,strips,lane+tread-.055,lane+tread+.055,.119,'#47535a');
    for(let i=0;i<5;i++){
      const t=.16+i*.16,p=curve.getPoint(t),dir=curve.getTangent(t);
      const x=p.x-dir.z*1.2,z=p.z+dir.x*1.2,y=height(x,z);
      kit.rod(v3(x,y-.04,z),v3(x,y+1.7,z),.043,'#605c51');
      kit.rod(v3(x,y+1.7,z),v3(x+dir.z*.38,y+1.82,z-dir.x*.38),.039,'#605c51');
      const head=v3(x+dir.z*.39,y+1.79,z-dir.x*.39);
      kit.box(head.x,head.y,head.z,.22,.10,.26,'#545650');
      head.y-=.064;kit.ball(head.x,head.y,head.z,.086,.039,.104,'#ffd398',2.0);
      lamps.push(head);porchGlows.push(v3(p.x,height(p.x,p.z)+.13,p.z));
    }
    for(let h=0;h<8;h++){
      const t=.31+.081*h+(rand()-.5)*.02,p=curve.getPoint(t),tan=curve.getTangent(t),sgn=h%3===1?-1:1;
      const setBack=3.2+rand()*1.5,dx=-tan.z*sgn,dz=tan.x*sgn,x=p.x+dx*setBack,z=p.z+dz*setBack;
      if(eastRoadReserved(x,z)||Math.abs(x)<46||facilityGrade(x,z)<.95||Math.hypot(x+67,z-16)<6.5)continue;
      const yaw=Math.atan2(-dx,-dz),w=1.7+rand()*1.17,d=2+.95*rand(),hh=1+rand()*.36;
      cabinLights.push({x,z,w,d,h:hh,yaw,i:h+j*11});houses.push([x,z,Math.max(w,d)*.75+.7]);const chimney=cabin(kit,x,z,w,d,hh,yaw,h+j*11,['#7c6652','#8e7560','#695a47','#8b776a']);
      if(h%3===0)chimneys.push(chimney);
      const porch=v3(x-dx*.55*w,.0,z-dz*.55*w);
      porch.y=height(porch.x,porch.z)+.11;porchGlows.push(porch);
      const ax=p.x+dx*.68,az=p.z+dz*.68;
      const a=v3(ax,height(ax,az)+.14,az);
      const b=v3(x-dx*w*.56,height(x-dx*w*.56,z-dz*w*.56)+.12,z-dz*w*.56);
      const tside=v3(tan.x*.47,0,tan.z*.47);
      const segments=[];
      for(let step=0;step<=6;step++){
        const center=a.clone().lerp(b,step/6);
        segments.push(o=>{
          const side=center.clone().addScaledVector(tside,o);
          side.y=height(side.x,side.z);return side;
        });
      }
      stripSurface(kit,segments,-1,1,.145,'#879495');
      if(h%2===0&&a.distanceTo(b)>1.55){
        const c=a.clone().lerp(b,.49);
        c.y=height(c.x,c.z)+.15;
        if(!lamps.some(l=>Math.hypot(c.x-l.x,c.z-l.z)<1.02))parkedCar(kit,c,yaw,'#7b868c');
      }
    }
    // Utility poles follow the developed section of the frontage road. Insulated
    // conductors sag between crossarms and descend toward a pole transformer.
    let previousPole=null;
    for(let n=0;n<6;n++){
      const u=.35+n*.095,center=curve.getPoint(u),direction=curve.getTangent(u);
      const offset=[1.36,-1.37,1.84,-1.84].find(o=>{
        const px=center.x-direction.z*o,pz=center.z+direction.x*o;
        return houses.every(([hx,hz,r])=>Math.hypot(px-hx,pz-hz)>r+.38)&&lamps.every(p=>Math.hypot(px-p.x,pz-p.z)>.44);
      });
      if(offset===undefined)continue;
      const poleX=center.x-direction.z*offset,poleZ=center.z+direction.x*offset,y=height(poleX,poleZ);
      if(facilityGrade(poleX,poleZ)<.9||Math.abs(poleX)<46)continue;
      const pole=v3(poleX,y+3.15,poleZ);kit.rod(v3(poleX,y-.08,poleZ),pole,.057,'#776958');
      kit.box(poleX,pole.y-.13,poleZ,.96,.085,.092,'#766657');
      if(n===2)kit.rod(v3(poleX+.14,pole.y-.75,poleZ),v3(poleX+.14,pole.y-.39,poleZ),.11,'#84918e');
      for(const off of [-.36,.01,.36]){
        kit.rod(v3(poleX+off,pole.y-.096,poleZ),v3(poleX+off,pole.y+.07,poleZ),.039,'#91a29f');
        const clearsHomes=previousPole&&houses.every(([hx,hz,r])=>{
          const vx=pole.x-previousPole.x,vz=pole.z-previousPole.z;
          const along=clamp(((hx-previousPole.x)*vx+(hz-previousPole.z)*vz)/(vx*vx+vz*vz),0,1);
          return Math.hypot(previousPole.x+along*vx-hx,previousPole.z+along*vz-hz)>r*.78;
        });
        if(clearsHomes){let last=previousPole.clone();last.x+=off;last.y+=.08;
          for(let k=1;k<=7;k++){const q=previousPole.clone().lerp(pole,k/7);q.x+=off;q.y+=.08-.32*4*(k/7)*(1-k/7);kit.rod(last,q,.0058,'#484b48');last=q;}
        }
      }
      previousPole=pole;
    }
  }
  // Photographer turnout with an open timber deck, railings and tripod-mounted long lenses.
  const deckX=-67,deckZ=16,deckY=height(deckX,deckZ)+1.18;
  const wood='#695343',top='#9b8a73';
  kit.box(deckX,deckY,deckZ,5.2,.29,2.65,wood);
  for(let i=0;i<22;i++)kit.box(deckX-2.48+i*.236,deckY+.17,deckZ,.226,.075,2.62,top);
  for(const x of [-2.42,0,2.42])for(const z of [-1.18,1.18]){
    const xx=deckX+x,zz=deckZ+z,base=height(xx,zz);
    kit.box(xx,(base+deckY+.74)*.5,zz,.11,deckY+.74-base,.12,wood);
  }
  for(const z of [-1.18,1.18])kit.box(deckX,deckY+.68,deckZ+z,5.04,.075,.093,top);
  for(const x of [-2.44,2.44])kit.box(deckX+x,deckY+.69,deckZ,.09,.08,2.43,top);
  for(let k=0;k<6;k++){
    const zz=deckZ+1.42+k*.22;
    kit.box(deckX+.45,deckY+.16-k*.185,zz,.98,.14,.27,top);
  }
  for(let i=0;i<3;i++){
    const x=deckX-.95+.89*i,z=deckZ-.67+.13*(i%2),y=deckY+.20;
    const person=staticKit();
    const coat=['#bb7847','#606c76','#515749'][i];
    person.rod(v3(-.08,.06,.12),v3(-.06,.35,0),.052,'#393d40');
    person.rod(v3(.11,.05,.09),v3(.06,.35,0),.052,'#393d40');
    person.ball(0,.46,.012,.115,.17,.083,coat);
    person.ball(0,.694,-.005,.065,.083,.064,'#aa8f79');
    person.ball(0,.746,.001,.073,.044,.071,'#5a6670');
    for(const sign of [-1,1]){
      person.rod(v3(sign*.09,.54,.013),v3(sign*.138,.43,-.076),.035,coat);
      person.rod(v3(sign*.138,.43,-.076),v3(sign*.036,.63,-.134),.031,coat);
    }
    person.box(.015,.639,-.15,.16,.11,.09,'#262c30');
    person.rod(v3(.025,.641,-.18),v3(.025,.65,-.40),.049,'#b7b7ae');
    person.rod(v3(.025,.65,-.39),v3(.025,.65,-.425),.051,'#353f43');
    for(let j=0;j<3;j++){
      const a=j/3*2*Math.PI;
      person.rod(v3(.022,.61,-.207),v3(.022+.19*Math.cos(a),.022,-.207+.19*Math.sin(a)),.014,'#535959');
    }
    const group=new THREE.Group();person.finish(group,'Aircraft observer',false);group.position.set(x,y,z);scene.add(group);figures.push(group);
  }
  // Timber bench and a modest orientation panel on the viewing platform.
  for(const side of [-1,1]){
    kit.box(deckX-1.82+side*.37,deckY+.32,deckZ+.71,.07,.3,.105,wood);
  }
  kit.box(deckX-1.82,deckY+.49,deckZ+.71,.98,.07,.28,top);
  kit.box(deckX-1.82,deckY+.69,deckZ+.826,.98,.18,.046,top);
  const panelX=deckX+1.84;
  kit.box(panelX,deckY+.42,deckZ-.43,.08,.56,.08,wood);
  kit.box(panelX,deckY+.72,deckZ-.45,.64,.036,.39,'#4d5c5e',0,.2);
  kit.box(panelX,deckY+.743,deckZ-.46,.56,.012,.30,'#aeb7a8',0,.2);
  kit.finish(scene,'Mountain roads and timber lodges');
  const highwayTrack=[];
  for(let i=0;i<=720;i++){
    const x=-101.7+203.4*i/720,p=highwayPoint(x);
    const last=highwayTrack.at(-1);highwayTrack.push({x,p,length:last?last.length+p.distanceTo(last.p):0});
  }
  const roadLength=highwayTrack.at(-1).length;
  function xAtDistance(d){
    let lo=0,hi=highwayTrack.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(highwayTrack[mid].length<d)lo=mid;else hi=mid;}
    const a=highwayTrack[lo],b=highwayTrack[hi];return mix(a.x,b.x,(d-a.length)/(b.length-a.length));
  }
  const carCols=['#79736c','#9aa9af','#866960','#68787d','#505a67','#b0b4b4','#927d63','#656d76'];
  for(let k=0;k<8;k++){
    const group=new THREE.Group(),carKit=staticKit();parkedCar(carKit,v3(0,0,0),0,carCols[k]);
    if(k===1){
      carKit.box(0,.39,-.42,.68,.27,.69,'#9b743f');carKit.box(0,.56,-.40,.60,.065,.6,'#605749');
      carKit.box(0,.20,1.00,1.03,.31,.067,'#bf874c',-.32,-.22);
      carKit.box(0,.081,1.02,1.06,.066,.083,'#676c68',-.32,-.22);
      for(const side of [-1,1])carKit.rod(v3(side*.18,.17,.67),v3(side*.24,.16,.96),.032,'#565b56');
      carKit.box(0,.55,.045,.36,.056,.11,'#ffd28c',0,0,0,1.1);
    }
    if(k===4||k===7){
      // A short-wheelbase delivery van and an estate car share the mountain road.
      carKit.box(0,k===4?.48:.38,-.31,k===4?.63:.60,k===4?.39:.24,.85,carCols[k]);
      carKit.box(0,k===4?.69:.52,-.31,.63,.047,.87,k===4?'#b7b8b2':'#87918f');
      for(const side of [-1,1])carKit.box(side*.317,k===4?.51:.42,-.29,.012,k===4?.14:.11,.54,k===4?'#8a9491':'#4a5e68');
      carKit.box(0,k===4?.50:.39,-.756,.42,.14,.016,'#536671');
    }
    carKit.box(0,.187,-.80,.169,.072,.013,'#c4c4b5');
    carKit.finish(group,'Highway vehicle',false);
    lights.vehicle(group);
    let beacon;
    if(k===1){
      beacon=new THREE.Mesh(new THREE.SphereGeometry(.047,6,5),new THREE.MeshBasicMaterial({color:'#ffb442',transparent:true,opacity:.72}));
      beacon.position.set(0,.607,.045);group.add(beacon);
    }
    scene.add(group);cars.push({group,beacon,offset:[.027,.31,.55,.78,.125,.37,.64,.83][k],dir:k<4?1:-1,speed:k<4?5.15:5.70});
  }
  for(const l of lamps)lights.lens(l.x,l.y,l.z,'#ffae54',1.55,1.8);
  for(const p of porchGlows){
    lights.spill(p.x,p.y+.05,p.z,3.85,3.3,'#ffac52',.51);
  }
  for(const {x,z,h,d,yaw} of cabinLights){
    const front=d*.50+.095;
    lights.lens(x+Math.sin(yaw)*front,height(x,z)+h*.63,z+Math.cos(yaw)*front,'#ffab4d',3.4,1.5);
  }
  const vapourGeom=new THREE.BufferGeometry(),centres=[],seeds=[];
  for(const source of chimneys)for(let k=0;k<12;k++){
    centres.push(source.x,source.y,source.z);seeds.push(rand(),rand(),rand());
  }
  vapourGeom.setAttribute('position',new THREE.Float32BufferAttribute(centres,3));
  vapourGeom.setAttribute('seed',new THREE.Float32BufferAttribute(seeds,3));
  const vapourMat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{uTime:{value:0},uViewport:{value:850}},
    vertexShader:`attribute vec3 seed;
    uniform float uTime; uniform float uViewport; varying float fade; varying float spin;
    void main(){
      float age=fract(uTime*(.15+.036*seed.y)+seed.x);
      vec3 p=position+vec3(age*age*(1.6+seed.z)+.18*age*sin(age*6.+seed.y*8.),age*(1.8+seed.y),age*age*.54);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(uViewport*projectionMatrix[1][1]*(.11+.49*age)/max(1.,-mv.z),.8,76.);
      fade=sin(age*3.14159)*.16*(1.-smoothstep(190.,480.,-mv.z)); spin=seed.z*8.+age;
    }`,
    fragmentShader:`varying float fade; varying float spin;
    void main(){
      vec2 uv=(gl_PointCoord-.5)*2.;float r=dot(uv,uv);
      float a=max(0.,1.-r); a*=a;
      float puff=.7+.30*sin(uv.x*4.+spin)*cos(uv.y*3.-spin);
      gl_FragColor=vec4(.57,.62,.67,a*fade*puff);
      #include <colorspace_fragment>
    }`
  });
  const vapour=new THREE.Points(vapourGeom,vapourMat);vapour.name='Woodsmoke from occupied cabins';scene.add(vapour);
  villageWindowSpill(scene,cabinLights);
  const eastTraffic=addEastHighway(scene,{staticKit,parkedCar,lights});
  const transit=createTransit(scene,{staticKit,stripSurface,lights});
  const occupied=(x,z)=>{
    if(villageClearance(x,z)||facilityGrade(x,z)<.94||transit.occupied(x,z))return true;
    if(Math.hypot(x-deckX,z-deckZ)<4.1)return true;
    if(houses.some(([a,b,r])=>(x-a)**2+(z-b)**2<r*r))return true;
    return z>7&&samples.some(sample=>sample.some((v,i)=>i%3===0&&(x-v.x)**2+(z-v.z)**2<2.1**2));
  };
  let previousTime;
  return {occupied,update(t,flightData){
    const elapsed=previousTime===undefined?1:Math.min(2,Math.max(0,t-previousTime));previousTime=t;
    transit.update(t);eastTraffic(t);
    vapourMat.uniforms.uTime.value=t;vapourMat.uniforms.uViewport.value=window.innerHeight;

    for(const car of cars){
      // Opposing lanes are only re-entered behind the mountain tunnel portals.
      const phase=(t*car.speed/roadLength+car.offset+.009*Math.sin(t*.043+car.offset*5.1))%1;
      const distance=(car.dir>0?phase:1-phase)*roadLength,x=xAtDistance(distance);
      if(car.beacon)car.beacon.material.opacity=.22+.78*Math.max(0,Math.cos(t*7.35))**5;
      const p=highwayPoint(x,car.dir*.59);
      const ahead=highwayPoint(x+car.dir*.08,car.dir*.59);
      car.group.position.copy(p);car.group.position.y+=.038;
      car.group.lookAt(ahead.x,ahead.y+.038,ahead.z);car.group.visible=Math.abs(x)<99.7;
    }
    const flights=Array.isArray(flightData)?flightData:flightData?.flights;
    const target=flights?.find(a=>a.phase==='Touchdown'||a.phase==='Final approach')||flights?.find(a=>a.airborne);
    if(target?.position){
      figures.forEach((g,i)=>{
        const a=Math.atan2(g.position.x-target.position.x,g.position.z-target.position.z)+.055*Math.sin(t*.34+i);
        const diff=Math.atan2(Math.sin(a-g.rotation.y),Math.cos(a-g.rotation.y));g.rotation.y+=diff*(1-Math.exp(-elapsed*3.4));
      });
    }
  }};
}
