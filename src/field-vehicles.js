import * as T from 'three';
import {winterState} from './winter-schedule.js';
import {makeBroom,makeInspector,snowDischarge,buildSnowServiceRoad} from './snow-equipment.js';
import {Parts,paintMat,ruggedMat,sheet,wheel,radialTexture} from './air-mesh.js';

function decal(text,ink,bg,w,h) {
  const cv=document.createElement('canvas');cv.width=512;cv.height=112;
  const c=cv.getContext('2d');if(bg){c.fillStyle=bg;c.fillRect(0,0,512,112);}
  c.font='bold 83px Arial';c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;c.fillText(text,256,58,500);
  return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:sheet(cv),transparent:true,depthWrite:false,side:T.DoubleSide}));
}
function airfoil(p,color,a,b,rootChord,tipChord) {
  const profile=[[.5,0],[.41,.067],[.19,.089],[-.13,.062],[-.5,.00],[-.10,-.027],[.23,-.032],[.44,-.024]];
  const pt=(center,chord,j)=>[center[0]+profile[j][0]*chord,center[1]+profile[j][1]*chord,center[2]];
  for(let i=0;i<profile.length;i++){
    const j=(i+1)%profile.length;
    p.poly(i>4?'#9da9ac':color,[pt(a,rootChord,i),pt(b,tipChord,i),pt(b,tipChord,j),pt(a,rootChord,j)]);
  }
  p.poly(color,profile.map((row,j)=>pt(b,tipChord,j)));
  p.poly(color,profile.map((row,j)=>pt(a,rootChord,j)).reverse());
}
function mechanic(root,work=false) {
  const group=new T.Group(),part=new Parts(),coat=work?'#987241':'#b9944c';
  part.ball('#c79c81',.015,.652,0,.068,.084,.066);part.ball('#484941',.007,.708,0,.073,.051,.072);
  part.ball('#4a4c47',.058,.697,0,.053,.011,.070);
  for(const side of [-1,1]){
    part.ball('#383c3c',-.002,.654,.065*side,.030,.038,.010);
    part.ball('#495452',.070,.663,side*.026,.011,.012,.019);
  }
  part.ball(coat,0,.434,.002,.102,.163,.116);part.box('#726c55',.095,.436,0,.014,.22,.012);
  part.box('#c8b476',.093,.487,.062,.017,.023,.065);
  for(const side of [-1,1]){
    const shift=side*.033;
    part.rod('#46535b',[0,.33,side*.058],[-.012+shift,.19,side*.071],.043,.038);
    part.rod('#46535b',[-.012+shift,.19,side*.071],[shift,.056,side*.079],.038,.026);
    part.ball('#343c3f',.024+shift,.035,side*.079,.064,.035,.044);
  }
  group.add(part.finish(ruggedMat));
  const arms=new T.Group(),limbs=new Parts();
  for(const side of [-1,1]){
    const ex=work?.13:.065,ey=work?-.023:-.13,wx=work?.29:.19,wy=work?.11:-.072;
    limbs.rod(coat,[0,0,side*.090],[ex,ey,side*.125],.039,.032);
    limbs.rod('#846747',[ex,ey,side*.125],[wx,wy,side*.10],.03,.022);
    limbs.ball('#ba8b6f',wx,wy,side*.10,.029,.028,.027);
  }
  if(work){
    limbs.rod('#b6b7a8',[.29,.11,.1],[.37,.155,.1],.014);
    limbs.ball('#889397',.37,.155,.1,.021,.019,.022);
  }else{
    limbs.box('#626b69',.206,-.045,0,.033,.145,.185,0,0,-.33);
    limbs.box('#d1cebb',.229,-.047,0,.008,.107,.148,0,0,-.33);
  }
  arms.add(limbs.finish(ruggedMat));arms.position.set(0,.531,0);group.add(arms);root.add(group);
  return {group,pose(time){arms.rotation.z=work?.17+.12*Math.sin(time*.88)+.021*Math.sin(time*1.95):.04*Math.sin(time*.44);}};
}
const apronY=.073;
function contactShadow(parent,x,z,w,d,y,angle=0){
  const shadow=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:radialTexture(),color:0x060c11,transparent:true,opacity:.40,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  shadow.rotation.order='YXZ';shadow.rotation.set(-Math.PI/2,angle,0);shadow.position.set(x,y+.004,z);parent.add(shadow);
  return shadow;
}
export function createSkywagon(root,k) {
  const model=new T.Group();model.name='Tied-down high-wing Skywagon';const pitch=.182,mainX=.18;model.rotation.order='YXZ';model.rotation.y=-.49;model.rotation.z=pitch;model.position.set(-54.2,apronY+.16-mainX*Math.sin(pitch)-.17*Math.cos(pitch),15.95);root.add(model);
  const p=new Parts(),ivory='#d7d9cd',red='#a14a37',dark='#333e44';
  const frames=[[-1.73,.025,.026,.95],[-1.50,.073,.093,.92],[-.79,.17,.20,.92],[-.30,.256,.291,.94],[.32,.27,.32,.95],[.66,.23,.225,.89],[.92,.232,.177,.84],[1.12,.177,.139,.85],[1.18,.073,.073,.85]];
  const profile=(row,a)=>[row[0],row[3]+row[2]*Math.sin(a),row[1]*Math.cos(a)];
  const pos=[],indices=[],colors=[],ring=49;
  for(let i=0;i<frames.length;i++)for(let j=0;j<ring;j++){
    const angle=j*Math.PI*2/(ring-1);pos.push(...profile(frames[i],angle));
    const a=Math.sin(angle),tint=new T.Color(a<-.58?'#a3aeaf':a<-.28?'#9e4639':a<-.20?'#c4a379':ivory);
    colors.push(tint.r,tint.g,tint.b);
    if(i<frames.length-1&&j<ring-1){const k=i*ring+j;indices.push(k,k+ring,k+1,k+ring,k+ring+1,k+1);}
  }
  const skin=new T.BufferGeometry();skin.setAttribute('position',new T.Float32BufferAttribute(pos,3));skin.setAttribute('color',new T.Float32BufferAttribute(colors,3));skin.setIndex(indices);skin.computeVertexNormals();
  const fuselage=new T.Mesh(skin,paintMat);fuselage.castShadow=true;fuselage.receiveShadow=true;model.add(fuselage);
  // Cabin glazing follows the loft at each station rather than cutting through the skin.
  const surface=(x,degrees,side,lift=.010)=>{
    let n=0;while(n<frames.length-2&&frames[n+1][0]<x)n++;
    const a=frames[n],b=frames[n+1],t=(x-a[0])/(b[0]-a[0]),theta=T.MathUtils.degToRad(degrees);
    const ry=T.MathUtils.lerp(a[2],b[2],t),rz=T.MathUtils.lerp(a[1],b[1],t);
    return [x,T.MathUtils.lerp(a[3],b[3],t)+(ry+lift)*Math.sin(theta),side*(rz+lift)*Math.cos(theta)];
  };
  function glazing(side,loLeft,loRight,hiLeft,hiRight,lo,hi,color){
    for(let u=0;u<5;u++)for(let v=0;v<6;v++){
      const at=(i,j)=>{const h=j/6,w=i/5;
        return surface(T.MathUtils.lerp(T.MathUtils.lerp(loLeft,loRight,w),T.MathUtils.lerp(hiLeft,hiRight,w),h),T.MathUtils.lerp(lo,hi,h),side);};
      p.poly(color,[at(u,v),at(u+1,v),at(u+1,v+1),at(u,v+1)]);
    }
  }
  for(const side of [-1,1]){
    glazing(side,-.54,-.12,-.46,-.12,10,58,'#465e68');
    glazing(side,-.088,.49,-.086,.29,11,59,'#435c66');
    glazing(side,.51,.606,.31,.393,17,86,'#56717b');
    for(const dx of [-.098,.51])p.rod('#a8a69a',surface(dx,9,side,.012),surface(dx,-40,side,.012),.007);
    for(let n=0;n<7;n++)p.ball('#a4a69c',-.69+n*.11,.87,side*(.12+n*.016),.008,.008,.006);
    airfoil(p,ivory,[.03,1.252,side*.13],[-.10,1.30,side*2.18],.76,.52);
    airfoil(p,red,[-.10,1.30,side*2.18],[-.12,1.32,side*2.31],.52,.39);
    p.rod('#8e9b9b',[-.35,1.273,side*.57],[-.34,1.307,side*1.99],.0051);
    for(let rivet=0;rivet<9;rivet++){
      const span=.55+.164*rivet;
      p.ball('#929e9f',-.283,1.291+.020*(span-.55),side*span,.0054,.0054,.0054);
    }
    p.ball(side<0?'#ba5b53':'#5e9b7d',-.02,1.326,side*2.305,.042,.025,.025);
    p.rod('#aab4b1',[.13,.72,side*.19],[.13,1.26,side*1.62],.030,.022);
    p.rod('#a5afae',[.11,.71,side*.19],[-.22,1.254,side*1.45],.021,.016);
    p.rod('#969d99',[.31,.72,side*.17],[mainX,.185,side*.50],.045,.031);
    wheel(p,mainX,.17,side*.51,.16,.112);
    airfoil(p,ivory,[-1.24,.96,side*.05],[-1.43,1.00,side*.80],.48,.32);
    p.rod(dark,[.36,.95,side*.262],[.43,.95,side*.262],.014);
    const reg=decal('N73RR','#6f342b',null,.71,.14);
    reg.position.set(-.87,.965,side*.17);if(side<0)reg.rotation.y=Math.PI;model.add(reg);
  }
  p.poly(red,[[-1.63,.94,0],[-1.55,1.59,0],[-1.34,1.55,0],[-.94,1.0,0]]);
  p.poly(ivory,[[-1.60,1.44,.005],[-1.56,1.57,.005],[-1.34,1.54,.005],[-1.26,1.42,.005]]);
  const tailX=-1.65,tailR=.084,tailY=(apronY+tailR-model.position.y-tailX*Math.sin(pitch))/Math.cos(pitch);
  p.rod('#647275',[-1.35,.827,0],[-1.52,.54,0],.035,.026);
  for(const s of [-1,1])p.rod('#8b9696',[-1.52,.54,0],[tailX,tailY,s*.045],.024,.016);
  wheel(p,tailX,tailY,0,tailR,.078);
  p.rod('#565e59',[.74,.72,.115],[.71,.61,.145],.036,.028);
  p.box('#b4ab8b',-.15,1.26,0,.29,.022,.14);
  p.rod('#797e78',[-.11,1.275,0],[-.17,1.44,0],.010,.005);
  p.ball('#c5c9bf',1.20,.85,0,.125,.085,.084);
  for(const side of [-1,1]){
    const blade=(t,trailing)=>{
      const chord=(.043+.062*Math.sin(Math.PI*t))*(t>.83?1-(t-.83)*1.95:1);
      return [1.245+trailing*chord*(.51-.32*t),.85+side*t*.57,side*(t*.13+trailing*chord)];
    };
    for(let j=0;j<8;j++){
      const lo=.11+j*.11,hi=lo+.11;
      p.poly(j===7?'#cebe8b':'#373d41',[blade(lo,-.5),blade(hi,-.5),blade(hi,.5),blade(lo,.5)]);
    }
    p.ball('#48545b',1.068,.89,side*.127,.020,.049,.058);
  }
  model.add(p.finish(paintMat));
  // Nylon tie-downs terminate in recessed apron anchors and wheel chocks.
  model.updateMatrixWorld();
  for(const side of [-1,1]){
    const a=model.localToWorld(new T.Vector3(.04,1.23,side*1.53)),b=a.clone().add(new T.Vector3(-.35,0,side*.49));b.y=.115;
    k.beam(a.toArray(),b.toArray(),.016,.016,'#9b825d',k.matte,true);k.cyl(b.x,.10,b.z,.095,.027,'#5f6566');
    for(const dx of [-.17,.17]){
      const at=model.localToWorld(new T.Vector3(mainX+dx,.07,side*.51));k.box(at.x,apronY+.043,at.z,.089,.086,.156,'#c79d50',k.matte,[0,-.49,0]);
    }
  }
  const tailEye=model.localToWorld(new T.Vector3(-1.54,.76,0)),tailAnchor=tailEye.clone().add(new T.Vector3(-.57,0,-.28));
  tailAnchor.y=apronY+.026;k.cyl(tailAnchor.x,apronY+.012,tailAnchor.z,.084,.024,'#616967');
  k.beam(tailEye.toArray(),tailAnchor.toArray(),.011,.011,'#a08b64',k.matte,true);
  contactShadow(root,model.position.x,model.position.z,4.6,3.0,apronY,-.49);
  const human=mechanic(root,true),stand=model.localToWorld(new T.Vector3(.77,0,-.61));
  k.box(stand.x,apronY+.091,stand.z,.43,.18,.47,'#a69a78',k.metal,[0,-.49,0]);
  for(let n=-2;n<=2;n++)k.box(stand.x+.06*n,apronY+.19,stand.z,.023,.014,.40,'#565e5c',k.metal,[0,-.49,0]);
  human.group.position.set(stand.x,apronY+.20,stand.z);
  const cowling=model.localToWorld(new T.Vector3(.80,.76,-.20));
  human.group.rotation.y=-Math.atan2(cowling.z-stand.z,cowling.x-stand.x);
  return time=>human.pose(time);
}
export function plowBody(){
  const group=new T.Group(),p=new Parts(),orange='#c47e39',frame='#3d4a4e';
  p.box(frame,-.14,.47,0,2.93,.21,.72);
  p.box(orange,.94,.81,0,.80,.46,.93);p.box('#455158',1.347,.76,0,.04,.31,.69);
  for(let i=0;i<9;i++)p.box('#a8aba2',1.373,.76,-.30+i*.075,.019,.28,.020);
  p.box('#9ba4a1',1.39,.48,0,.13,.11,1.05);
  p.box(orange,.26,.84,0,.84,.58,1.05);
  p.box('#465762',.27,1.30,0,.85,.45,1.01);
  p.box('#c7c8b9',.28,1.57,0,.98,.10,1.12);
  for(const side of [-1,1]){
    p.box(orange,.62,1.30,side*.50,.053,.47,.04,-.02);p.box(orange,-.115,1.30,side*.50,.048,.47,.04);
    p.box('#abb6af',.28,1.13,side*.529,.75,.028,.021);
    p.rod('#313e42',[.708,1.16,side*.43],[.707,1.35,side*.15],.009);
    p.box('#aeb8b3',.704,1.30,side*.018,.016,.44,.027);
    p.box('#c6a361',.64,.964,side*.541,.093,.052,.018);
    p.box('#6b7473',-.135,.64,side*.553,.24,.045,.15);
    p.rod('#96a19e',[-.095,.95,side*.545],[-.085,.73,side*.56],.013);
    p.box(darkSteel,.11,.96,side*.537,.12,.026,.022);
    p.rod(frame,[.49,1.30,side*.52],[.57,1.30,side*.72],.018);
    p.box('#81939b',.55,1.34,side*.75,.07,.18,.105);
    p.box('#88928f',.14,.48,side*.575,.75,.072,.21);
    p.box('#aa6c32',-.95,.74,side*.47,1.54,.27,.13);
    p.box('#dee5d7',1.353,.846,side*.40,.05,.13,.15);p.box('#bc6a3e',1.36,.85,side*.493,.04,.08,.059);
  }
  // V-hopper throat feeds the tailgate spinner.
  for(const side of [-1,1]){
    p.poly('#bfa269',[[-1.62,.76,side*.29],[-.36,.76,side*.29],[-.30,1.31,side*.58],[-1.72,1.31,side*.58]]);
    p.box('#ac9b7b',-1.00,1.33,side*.58,1.48,.047,.049);
    for(let n=0;n<3;n++)p.rod('#8a8270',[-1.47+n*.43,.77,side*.29],[-1.47+n*.43,1.30,side*.58],.024);
  }
  p.box('#aaa69a',-1.00,1.28,0,1.31,.065,1.02);
  for(let j=0;j<10;j++)p.rod('#888879',[-1.62+j*.14,1.32,-.50],[-1.62+j*.14,1.32,.50],.010);
  for(let j=-2;j<=2;j++)p.rod('#858779',[-1.63,1.32,j*.21],[-.37,1.32,j*.21],.010);
  for(const side of [-1,1]){
    p.box('#c85c43',-1.79,.61,side*.40,.052,.096,.16);
    p.box('#dde0cd',-1.82,.60,side*.24,.027,.052,.069);
    p.box('#ba955c',-.94,.61,side*.55,.82,.035,.016);
  }
  p.box('#c4c9bd',-1.795,.73,-.13,.017,.056,.139);
  p.box('#4a5556',-1.64,.69,0,.25,.38,.66);p.ball('#7b8482',-1.73,.45,0,.23,.057,.28);
  p.rod('#8b9696',[-.22,.76,.37],[-.22,1.84,.37],.05,.043);
  const wheels=[];
  for(const x of [-1.21,-.68,.86])for(const side of [-1,1]){
    const rim=new Parts();rim.tire('#333a3c',0,0,0,.285,.15);
    rim.tire('#a2a6a0',0,0,side*.077,.165,.018);
    for(let i=0;i<8;i++){const a=i*Math.PI/4;rim.tire('#5e6666',.105*Math.cos(a),.105*Math.sin(a),side*.093,.020,.014);}
    for(let j=0;j<22;j++){
      const a=j*Math.PI/11;
      rim.box('#42494a',.277*Math.cos(a),.277*Math.sin(a),0,.025,.057,.14,0,0,a);
    }
    const w=rim.finish(ruggedMat);w.position.set(x,.29,side*.50);group.add(w);wheels.push(w);
  }
  const blade=new Parts(),ribs=8;
  for(let j=0;j<ribs;j++){
    const a=j/ribs,b=(j+1)/ribs;
    function row(t,side){return [1.77+.27*Math.sin(t*Math.PI)+side*.17,.10+.46*t,side*.78];}
    blade.poly(orange,[row(a,-1),row(b,-1),row(b,1),row(a,1)]);
  }
  for(let i=-3;i<=3;i++){const side=i/3;blade.rod('#80593b',[1.8+side*.17,.11,side*.77],[1.82+side*.17,.54,side*.77],.021);}
  blade.rod('#b7b9ae',[1.6,.095,-.80],[1.94,.095,.80],.036);
  for(const side of [-1,1]){
    blade.rod(frame,[1.28,.48,side*.28],[1.78+side*.16,.28,side*.51],.054);
    blade.rod('#a4b2b1',[1.53,.39,side*.39],[1.82+side*.16,.31,side*.50],.03);
  }
  const bladeMesh=blade.finish(ruggedMat);group.add(p.finish(paintMat),bladeMesh);
  const tag=decal('FIELD 07','#c9c4b0','#566167',.42,.092);tag.position.set(.23,.96,.548);group.add(tag);
  const tag2=tag.clone();tag2.position.z=-.548;tag2.rotation.y=Math.PI;group.add(tag2);
  const lamp=new T.Mesh(new T.CylinderGeometry(.070,.087,.095,14),new T.MeshBasicMaterial({color:0xffb74d}));lamp.position.set(.22,1.67,0);group.add(lamp);
  return {group,wheels,blade:bladeMesh,lamp};
}
const darkSteel='#414c4f';
function bayDoor(root,k,x,garage) {
  const {front}=garage;
  const door=new T.Group();door.position.set(x,0,front+.14);door.name='Articulated overhead sectional door';root.add(door);
  const panel=new T.InstancedMesh(new T.BoxGeometry(4.74,.172,.083),new T.MeshStandardMaterial({color:'#8d6957',roughness:.64,metalness:.19}),13);
  const windows=new T.InstancedMesh(new T.BoxGeometry(.67,.104,.014),new T.MeshStandardMaterial({color:'#687f8b',roughness:.24,metalness:.35}),5);
  const matrix=new T.Object3D(),windowLocal=new T.Matrix4();panel.frustumCulled=false;windows.frustumCulled=false;door.add(panel,windows);
  const floorY=garage.floorY,curveStart=2.18,radius=.30,corner=Math.PI*radius*.5;
  function slat(distance){
    const bend=T.MathUtils.clamp((distance-curveStart)/radius,0,Math.PI/2);
    matrix.position.set(0,floorY+Math.min(curveStart,distance)+radius*Math.sin(bend),radius*(1-Math.cos(bend))+Math.max(0,distance-curveStart-corner));
    matrix.rotation.x=bend;matrix.updateMatrix();
  }
  for(const side of [-1,1]){
    let prev;
    for(let i=0;i<=28;i++){
      slat(i*5.32/28);const b=[x+side*2.42,matrix.position.y,front+.14+matrix.position.z];
      if(prev)k.beam(prev,b,.043,.049,'#899290',k.metal);prev=b;
    }
  }
  let lastOpen=-1;
  function sectional(open){
    if(open===lastOpen)return;lastOpen=open;
    for(let n=0;n<13;n++){
      slat(.095+n*.18+open*(curveStart+corner+.24));panel.setMatrixAt(n,matrix.matrix);
      if(n===8)for(let w=0;w<5;w++){
        windowLocal.makeTranslation((w-2)*.87,0,-.05).premultiply(matrix.matrix);windows.setMatrixAt(w,windowLocal);
      }
    }
    panel.instanceMatrix.needsUpdate=true;windows.instanceMatrix.needsUpdate=true;
  }
  return sectional;
}
export function createSnowplow(root,k,garage,activity=root) {
  buildSnowServiceRoad(root);
  const plow=plowBody(),broom=makeBroom(),inspection=makeInspector();
  plow.group.name='Field 07 runway snowplow';activity.add(plow.group,broom.group,inspection.group);
  const trucks=[plow,broom,inspection],keys=['plow','broom','inspection'];
  const decals=[null,decal('BROOM 12','#292f2d','#dfbd63',.59,.105),decal('OPS 1','#283437','#dace9d',.42,.086)];
  for(let i=1;i<trucks.length;i++){const d=decals[i];d.position.set(i===1?-.65:.04,i===1?.60:.52,i===1?.51:.425);trucks[i].group.add(d);const back=d.clone();back.position.z*=-1;back.rotation.y=Math.PI;trucks[i].group.add(back);}
  const doors=[bayDoor(root,k,54.5,garage),bayDoor(root,k,60.1,garage)];
  const shadows=trucks.map((m,i)=>contactShadow(activity,0,0,i===2?2.46:3.92,i===2?1.08:1.56,apronY));
  const discharge=[snowDischarge(plow.group,1.80,1.80,false),snowDischarge(broom.group,1.34,1.59,true)];
  const helper=mechanic(activity);helper.group.position.set(garage.bayX+2.22,garage.floorY,garage.front+.71);
  const lampColor=new T.Color();
  const lightMap=radialTexture(),headlightMaterial=new T.MeshBasicMaterial({map:lightMap,transparent:true,opacity:.42,depthWrite:false,color:'#ffdf9e',blending:T.AdditiveBlending});
  const headPools=trucks.map((truck,i)=>{
    const head=new T.Mesh(new T.PlaneGeometry(i===2?3.0:3.5,i===2?7.0:8.0),headlightMaterial);
    head.geometry.rotateX(-Math.PI/2);head.geometry.rotateY(Math.PI/2);activity.add(head);return head;
  });
  return (time,camera,enabled=true)=>{
    if(!enabled){doors.forEach(draw=>draw(0));return;}
    const state=winterState(time);
    for(let i=0;i<trucks.length;i++){
      const tr=trucks[i],p=state[keys[i]],dx=Math.cos(p.heading),dz=-Math.sin(p.heading);
      const garageRamp=z=>apronY+(garage.floorY-apronY)*T.MathUtils.clamp((z-garage.front+.75)/.75,0,1);
      const surf=(x,z)=>i<2&&Math.abs(x-(i===0?54.5:60.1))<2.45&&z>garage.front-.76?garageRamp(z):z>=8.59?apronY:.081;
      const fore=surf(p.x+dx*.86,p.z+dz*.86),aft=surf(p.x-dx*.945,p.z-dz*.945),pitch=Math.atan2(fore-aft,1.805);
      const chassisY=(fore*.945+aft*.86)/1.805,r=tr.r||.285;
      tr.group.position.set(p.x,chassisY,p.z);tr.group.rotation.set(0,p.heading,pitch,'YXZ');
      for(const w of tr.wheels){
        const x=w.position.x,z=w.position.z,cs=Math.cos(pitch),sn=Math.sin(pitch);
        let cy=r;for(let n=0;n<2;n++)cy=(surf(p.x+dx*(x*cs-cy*sn)-dz*z,p.z+dz*(x*cs-cy*sn)+dx*z)+r-chassisY-x*sn)/cs;
        w.position.y=cy;w.rotation.z=-p.wheelTravel/r;
      }
      shadows[i].position.set(p.x,surf(p.x,p.z)+.004,p.z);shadows[i].rotation.y=p.heading;
      const head=headPools[i],d=i===2?3.4:4.4;head.visible=p.beacon;
      head.position.set(p.x+dx*d,surf(p.x+dx*d,p.z+dz*d)+.021,p.z+dz*d);head.rotation.y=p.heading;
      const flash=p.beacon?Math.pow(.5+.5*Math.cos(time*5.03+i*2.49-p.heading),7):0;
      tr.lamp.material.color.copy(lampColor.setRGB(.54+4.2*flash,.26+1.45*flash,.067));
      if(i<2){doors[i](p.garageOpen);discharge[i](time,p.load);}
      if(i===0){
        const lift=.19*(1-p.load);tr.blade.scale.z=1+1.31*p.load;tr.blade.rotation.z=lift;
        tr.blade.position.set(1.28*(1-Math.cos(lift))+.48*Math.sin(lift),.48*(1-Math.cos(lift))-1.28*Math.sin(lift),0);
      }else if(i===1){
        tr.roller.rotation.z=-p.wheelTravel*4.7;
        tr.roller.position.y=.265+.145*(1-p.load);tr.hood.position.y=.145*(1-p.load);
      }
    }
    helper.group.rotation.y=Math.atan2(helper.group.position.z-state.plow.z,state.plow.x-helper.group.position.x);helper.pose(time);
  };
}
