import * as T from 'three';
import {Parts, paintMat, ruggedMat, sheet, wheel} from './air-mesh.js';
import {aircraftDetail} from './air-detail.js';
import {cabinInterior} from './air-cabin.js';
import {articulatedWing} from './air-wings.js';

const sections=[
  [-6.68,.015,.034,2.12],[-6.49,.18,.18,2.12],[-6.01,.32,.34,2.05],
  [-5.38,.48,.49,1.93],[-4.67,.605,.64,1.84],[-3.66,.708,.754,1.76],
  [-2.5,.73,.77,1.74],[2.82,.73,.77,1.74],[3.70,.72,.757,1.738],
  [4.35,.71,.742,1.719],[4.84,.68,.662,1.68],[5.34,.603,.504,1.605],
  [5.78,.476,.378,1.52],[6.04,.385,.288,1.49],[6.24,.277,.209,1.472],[6.39,.167,.129,1.468],[6.46,.087,.071,1.466],[6.48,.008,.013,1.464]
];
function cabinTexture(livery){
  const c=document.createElement('canvas');c.width=2048;c.height=640;
  const ctx=c.getContext('2d'),w=c.width,h=c.height;
  const emit=document.createElement('canvas');emit.width=w;emit.height=h;
  const mask=document.createElement('canvas');mask.width=w;mask.height=h;const cut=mask.getContext('2d');cut.fillStyle='#fff';cut.fillRect(0,0,w,h);cut.fillStyle='#000';
  const light=emit.getContext('2d');light.fillStyle='#000';light.fillRect(0,0,w,h);
  const silver=ctx.createLinearGradient(0,0,0,h);
  for(const [s,t] of [[0,'#fffdf6'],[.27,'#f0f1eb'],[.37,'#bfc8cb'],[.5,'#909fab'],[.64,'#bfc8cb'],[.74,'#f3f3ed'],[1,'#fffdf6']])silver.addColorStop(s,t);
  ctx.fillStyle=silver;ctx.fillRect(0,0,w,h);
  const x=(xx)=>(xx+6.68)/13.16*w;
  for(const side of [1,-1]){
    ctx.save();light.save();cut.save();
    if(side<0){ctx.translate(0,h);ctx.scale(1,-1);light.translate(0,h);light.scale(1,-1);cut.translate(0,h);cut.scale(1,-1);}
    ctx.fillStyle=livery.color;
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(x(-5.65),0);
    ctx.bezierCurveTo(x(-4.6),.18*h,x(-3.6),.26*h,x(1.2),.307*h);
    ctx.bezierCurveTo(x(-1.6),.313*h,x(-4.5),.312*h,0,.43*h);
    ctx.closePath();ctx.fill();
    ctx.strokeStyle=livery.accent;ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(0,.429*h);ctx.bezierCurveTo(x(-5),.312*h,x(-1.5),.314*h,x(1.1),.309*h);ctx.stroke();
    for(let i=0;i<28;i++){
      const xx=-4.03+i*.294;
      const px=x(xx),py=.209*h;
      if((xx>-2.18&&xx<-1.98)||(xx>1.49&&xx<1.7))continue;
      ctx.fillStyle='#a8b1b1';ctx.beginPath();ctx.roundRect(px-8,py-11,16,22,6);ctx.fill();
      const glass=ctx.createLinearGradient(0,py-9,0,py+9);glass.addColorStop(0,'#1a333e');glass.addColorStop(.7,i%8===3?'#ccb18a':'#4d6977');glass.addColorStop(1,'#38454c');
      ctx.fillStyle=glass;ctx.beginPath();ctx.roundRect(px-5.5,py-8.5,11,17,3.4);ctx.fill();
      const random=Math.abs(Math.sin(i*71.29+side*1.22));const shade=i%9===1?10:2.3+random*2;
      ctx.fillStyle=i%9===1?'#9dacae':'#607781';ctx.fillRect(px-4.7,py-7.5,9.4,shade);
      if(i%9!==1){
        cut.beginPath();cut.roundRect(px-5.1,py-7.4+shade,10.2,15-shade,2.6);cut.fill();
        light.fillStyle='rgba(255,'+Math.round(167+random*30)+',120,'+(0.18+.60*random)+')';
        light.beginPath();light.roundRect(px-4.3,py-7.4+shade,8.6,15-shade,2);light.fill();
      }
    }
    for(const xx of [-4.48,4.16]){
      ctx.strokeStyle='#949b9c';ctx.lineWidth=2;
      ctx.beginPath();ctx.roundRect(x(xx)-28,h*.17,56,h*.151,6);ctx.stroke();
      ctx.fillStyle='#334b59';ctx.fillRect(x(xx)-5,h*.198,10,10);
      ctx.fillStyle='#a97564';ctx.fillRect(x(xx)+16,h*.26,6,7);
    }
    // Glazing follows the compound curvature of the shrinking cockpit crown.
    const pane=(points)=>{
      const grad=ctx.createLinearGradient(0,h*.033,0,h*.215);
      grad.addColorStop(0,'#263b4b');grad.addColorStop(.49,'#476276');grad.addColorStop(.50,'#233d4d');grad.addColorStop(1,'#283d49');
      ctx.fillStyle=grad;ctx.strokeStyle='#738084';ctx.lineWidth=2.5;ctx.beginPath();
      points.forEach(([xx,phi],i)=>i?ctx.lineTo(x(xx),phi*h/(2*Math.PI)):ctx.moveTo(x(xx),phi*h/(2*Math.PI)));
      ctx.closePath();ctx.fill();ctx.stroke();
      cut.beginPath();points.forEach(([xx,phi],i)=>i?cut.lineTo(x(xx),phi*h/(2*Math.PI)):cut.moveTo(x(xx),phi*h/(2*Math.PI)));cut.closePath();cut.fill();
    };
    pane([[5.08,.095],[4.95,.68],[5.18,.86],[5.70,.145]]);
    pane([[4.89,.748],[4.63,1.04],[4.73,1.32],[5.11,.919]]);
    pane([[4.57,1.073],[4.35,1.219],[4.37,1.45],[4.679,1.357]]);
    // Artwork is painted in unobstructed spaces between doors and cabin windows.
    ctx.save();
    const tx=side===1?x(.34):x(2.40), ty=h*.149;
    ctx.translate(tx,ty);
    ctx.scale(side,1);
    ctx.font='bold 31px Arial';ctx.fillStyle=livery.color;ctx.textAlign='center';ctx.fillText(livery.title,0,0);
    ctx.restore();
    ctx.save();ctx.translate(x(-3.9),h*.10);ctx.scale(side,1);ctx.font='bold 13px monospace';
    ctx.fillStyle='#3d505b';ctx.fillText(livery.registration,0,0);ctx.restore();
    // Narrow panel seams and rivet shadow on the unpainted belly.
    ctx.strokeStyle='rgba(54,78,86,.12)';ctx.lineWidth=1.1;
    for(const xx of [-4.97,-3.42,-2.6,-1.72,-.82,.09,1.03,2.12,3.08,4.82]){
      ctx.beginPath();ctx.moveTo(x(xx),h*.326);ctx.lineTo(x(xx)+2,h*.50);ctx.stroke();
    }
    // Maintenance placards, access hatches, rain streaks and an airflow stencil.
    ctx.fillStyle='#9f5f4b';ctx.font='bold 6px Arial';ctx.fillText('RESCUE',x(4.64),h*.259);
    ctx.fillStyle='#58666a';ctx.font='5px Arial';ctx.fillText('STATIC PORT — KEEP CLEAR',x(4.50),h*.299);
    ctx.lineWidth=1.2;ctx.strokeStyle='rgba(75,92,100,.43)';
    for(const [px,py,ww,hh] of [[-2.9,.335,.7,.05],[2.3,.337,.9,.064],[3.47,.33,.35,.043],[-5.18,.316,.30,.048]]){
      ctx.beginPath();ctx.roundRect(x(px),h*py,ww*w/13.16,hh*h,4);ctx.stroke();
    }
    for(let j=0;j<140;j++){
      const xx=x(-4.0+(j*.319)%8),yy=h*(.31+.1*((j*17)%37)/37);
      ctx.fillStyle='rgba(95,112,121,.13)';ctx.fillRect(xx,yy,1.5,.85);
    }
    // Surface joints around the aft pressure bulkhead and radome.
    for (const [xx,bow] of [[-5.1,7],[3.63,3],[5.59,-8]]) {
      ctx.strokeStyle='rgba(71,86,93,.40)';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(x(xx),.001*h);ctx.bezierCurveTo(x(xx)+bow,.11*h,x(xx)+bow,.26*h,x(xx)-2,.49*h);ctx.stroke();
    }
    // Belly wash and access panels are lightly mottled where the airflow traps grime.
    for(let j=0;j<52;j++) {
      const xx=-4.2+(j*.493)%8.2, yy=(.285+((j*157)%103)*.0018)*h;
      const streak=ctx.createLinearGradient(x(xx)-31,yy,x(xx),yy);
      streak.addColorStop(0,'rgba(54,64,68,0)');streak.addColorStop(1,'rgba(57,69,74,.14)');
      ctx.fillStyle=streak;ctx.fillRect(x(xx)-31,yy,31,1.1);
    }
    ctx.restore();light.restore();cut.restore();
  }
  return {skin:sheet(c),emission:sheet(emit),apertures:sheet(mask)};
}
function surface(x,angle,lift=.01){
  let j=1;while(j<sections.length-1&&sections[j][0]<x)j++;
  const a=sections[j-1],b=sections[j],u=T.MathUtils.clamp((x-a[0])/(b[0]-a[0]),0,1);
  const radz=T.MathUtils.lerp(a[1],b[1],u)+lift,rady=T.MathUtils.lerp(a[2],b[2],u)+lift;
  return [x,T.MathUtils.lerp(a[3],b[3],u)+rady*Math.cos(angle),radz*Math.sin(angle)];
}
function fuselage(livery){
  const v=[],uv=[],ix=[],doorIndices=[],cargoIndices=[],rings=64;
  const ca=-4.37,cb=-3.59,low=2.60,high=1.72;
  const xa=3.98,xb=4.34,pa=Math.PI*2-2.035,pb=Math.PI*2-1.02;
  const xset=[...sections.map(p=>p[0]),xa,xb,ca,cb].sort((a,b)=>a-b);
  const angles=[...Array.from({length:rings+1},(_,j)=>j/rings*Math.PI*2),pa,pb,low,high].sort((a,b)=>a-b);
  xset.forEach((x,i)=>{
    angles.forEach((a,j)=>{
      v.push(...surface(x,a,0));uv.push((x+6.68)/13.16,1-a/(Math.PI*2));
      if(i<xset.length-1&&j<angles.length-1){
        const k=i*angles.length+j,b=k+angles.length;
        const set=x>=xa&&x<xb&&a>=pa&&a<pb?doorIndices:x>=ca&&x<cb&&a>=high&&a<low?cargoIndices:ix;
        set.push(k,k+1,b,b,k+1,b+1);
      }
    });
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex([...ix,...doorIndices,...cargoIndices]);g.computeVertexNormals();
  const doorGeometry=g.clone();doorGeometry.setIndex(doorIndices);const cargoGeometry=g.clone();cargoGeometry.setIndex(cargoIndices);g.setIndex(ix);
  const paint=cabinTexture(livery),mat=new T.MeshPhysicalMaterial({clearcoat:.82,clearcoatRoughness:.26,
    map:paint.skin,emissiveMap:paint.emission,emissive:0xffffff,emissiveIntensity:.75,metalness:.25,roughness:.36,side:T.DoubleSide
  });
  const mesh=new T.Mesh(g,mat);mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData.apertures={value:0};
  mat.onBeforeCompile=sh=>{
    sh.uniforms.apertureMap={value:paint.apertures};sh.uniforms.showCabin=mesh.userData.apertures;
    sh.fragmentShader='uniform sampler2D apertureMap;uniform float showCabin;\n'+sh.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\nif(showCabin>.5 && texture2D(apertureMap,vMapUv).r<.52)discard;');
  };
  let furnished;
  mesh.userData.updateCabin=range=>{
    if(range<48&&!furnished)furnished=cabinInterior(mesh,paint.apertures,livery,surface);
    if(furnished)furnished(range);
  };
  const cargoHinge=surface((ca+cb)/2,high,0),cargoPivot=new T.Group();
  cargoPivot.position.set(...cargoHinge);cargoGeometry.translate(...cargoHinge.map(v=>-v));cargoPivot.add(new T.Mesh(cargoGeometry,mat));
  mesh.add(cargoPivot);mesh.userData.holdDoor=cargoPivot;
  const pivot=new T.Group(),hinge=surface(xb,-1.57,0);pivot.position.set(...hinge);
  doorGeometry.translate(-hinge[0],-hinge[1],-hinge[2]);pivot.add(new T.Mesh(doorGeometry,mat));mesh.add(pivot);
  const jamb=new Parts(),top=surface(xa,pb,0)[1],bottom=surface(xa,pa,0)[1];
  // A real opening looks into the lit forward galley. The door swings clear of the stairs.
  jamb.box('#504b42',(xa+xb)/2,(top+bottom)/2,-.285,xb-xa+.03,top-bottom+.045,.050);
  jamb.box('#d5bb86',(xa+xb)/2,top-.073,-.317,xb-xa-.035,.078,.018);
  jamb.box('#7c807b',(xa+xb)/2,bottom-.004,-.455,xb-xa+.015,.029,.329);
  for(const x of [xa,xb]){
    jamb.poly('#9dabae',[surface(x,pa,0),surface(x,pb,0),[x,top,-.30],[x,bottom,-.30]]);
  }
  // The bulk hold has a lined floor, door seals, netting and a warm work lamp.
  const holdY=surface(ca,low,0)[1],holdTop=surface(ca,high,0)[1];
  jamb.box('#6e6d64',(ca+cb)/2,(holdY+holdTop)/2,.15,cb-ca+.03,holdTop-holdY+.04,.055);
  jamb.box('#928f80',(ca+cb)/2,holdY,.42,cb-ca+.01,.035,.52);
  jamb.box('#e5c596',(ca+cb)/2,holdTop-.06,.19,.44,.029,.049);
  for(let k=0;k<5;k++) {
    const x=ca+.02+k*.19;
    jamb.rod('#b69669',[x,holdY+.03,.199],[x+.11,holdTop-.10,.199],.008);
  }
  for(const x of [ca,cb]){
    jamb.poly('#69767a',[surface(x,low,0),surface(x,high,0),[x,holdTop,.17],[x,holdY,.17]]);
  }
  mesh.add(jamb.finish(ruggedMat));
  mesh.userData.door=pivot;mesh.userData.hingeZ=hinge[2];
  return mesh;
}
function foil(parts,sections,side,c,underside){
  const ns=sections.map(([z,front,back,y,thick])=>{
    const p=(x,dy)=>[x,y+dy,z*side];
    return [p(front,0),p(front-.11*(front-back),thick*.82),p(front-.36*(front-back),thick),p(back,.012),p(front-.4*(front-back),-.36*thick),p(front-.08*(front-back),-.32*thick)];
  });
  for(let j=1;j<ns.length;j++)for(let i=0;i<6;i++){
    const k=(i+1)%6;
    parts.poly(i===0?'#cbd1d1':i<3?c:underside,[ns[j-1][i],ns[j][i],ns[j][k],ns[j-1][k]]);
  }
  parts.poly(c,ns.at(-1));
}
function engine(parts,side,c){
  const y=.87,z=2.16*side;
  const radial=[[-.91,.262],[-.61,.369],[.02,.472],[.55,.465],[.67,.449],[.747,.432],[.792,.403],[.802,.384],[.79,.367],[.754,.351],[.57,.319],[-.13,.287]];
  const materials=['#7c8388',c,'#d9dddd','#d1d7d6','#c4d0d0','#c0cbcc','#b8c7c8','#b5c2c6','#647780','#364a58','#23313c'];
  const segments=48;
  for(let k=0;k<radial.length-1;k++){
    const v=[],n=[],ix=[];
    for(let ring=k;ring<=k+1;ring++){
      const [x,r]=radial[ring],left=radial[Math.max(0,ring-1)],right=radial[Math.min(radial.length-1,ring+1)];
      const dx=right[0]-left[0],dr=right[1]-left[1],length=Math.hypot(dx,dr);
      for(let j=0;j<=segments;j++){
        const a=j/segments*Math.PI*2,sa=Math.sin(a),ca=Math.cos(a);
        v.push(x,y+r*sa,z+r*ca);n.push(-dr/length,dx*sa/length,dx*ca/length);
        if(ring===k&&j<segments){const b=j+segments+1;ix.push(j,b,j+1,j+1,b,b+1);}
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(ix);
    parts.add(g,materials[k]);
  }
  parts.rod('#172530',[.51,y,z],[.535,y,z],.35);
  /* Low-resolution fan silhouette behind the rotating close-range blades. */
  for(let j=0;j<13;j++){
    const a=Math.PI*2*j/13;
    const f=(r,b,x)=>[x,y+r*Math.cos(a+b),z+r*Math.sin(a+b)];
    parts.poly('#75828a',[f(.075,.04,.541),f(.336,.14,.537),f(.345,.29,.535),f(.09,.18,.540)]);
  }
  parts.rod('#5c6970',[.53,y,z],[.63,y,z],.09,.02);
  parts.rod('#37434a',[-.92,y,z],[-.7,y,z],.247,.28);
  parts.rod('#606e75',[-1.04,y,z],[-.7,y,z],.09,.18);
  parts.poly('#a2adb0',[[.46,1.01,z],[-.75,1.06,z],[-1.10,1.44,z],[.11,1.40,z]]);
  for(const d of [-.11,.11])parts.poly('#b9c3c3',[[.47,1.03,z+d],[-.74,1.03,z+d],[-1.05,1.40,z+d*.5],[.12,1.42,z+d*.5]]);
}
function fin(parts,l){
  const xys=[[-5.90,2.08],[-6.23,4.13],[-6.07,4.31],[-5.63,4.29],[-3.60,2.17],[-3.21,2.09]];
  for(const s of [-1,1]){
    parts.poly(l.color,xys.map(([x,y])=>[x,y,s*(.057+.055*(4.31-y)/2.23)]));
    const mark=(x,y)=>[x,y,s*(.068+.055*(4.31-y)/2.23)];
    if(l.title==='SILVERPINE'){
      // Three generations of fir branches rise out of the foil-colored sweep.
      for(const [trunk,y,h,w] of [[-5.74,2.87,1.13,.52],[-5.36,2.90,.71,.35],[-5.96,2.86,.57,.31]]){
        for(let n=0;n<3;n++){
          const base=y+n*h*.16,span=w*(1.-n*.24);
          parts.poly(n===2?'#e9deba':l.accent,[mark(trunk-span*.50,base),mark(trunk+.025,y+h*(.67+n*.165)),mark(trunk+span*.50,base+.028)]);
        }
      }
    }else if(l.title==='NORTHCREST'){
      parts.poly('#e9b34d',[mark(-6.10,3.05),mark(-5.72,3.86),mark(-5.48,3.60),mark(-5.59,3.45),mark(-5.73,3.57),mark(-5.95,3.08)]);
      parts.poly('#faf1d9',[mark(-5.88,2.95),mark(-5.47,3.49),mark(-5.20,3.21),mark(-5.45,3.26),mark(-5.68,2.98)]);
    }else{
    parts.poly(l.accent,[mark(-6.12,3.46),mark(-5.74,3.95),mark(-5.24,3.36),mark(-5.66,3.65),mark(-5.85,3.55)]);
    parts.poly('#f7f2de',[mark(-6.12,3.21),mark(-5.71,3.51),mark(-5.43,3.32),mark(-5.71,3.41)]);
    parts.poly('#dc9383',[mark(-5.95,2.86),mark(-5.58,3.17),mark(-5.34,2.98),mark(-5.10,3.15),mark(-4.72,2.76),mark(-5.27,2.84)]);
    }
    const rudder=(x,y)=>mark(x,y);
    parts.rod('#59656b',rudder(-6.09,4.18),rudder(-5.74,2.30),.009);
  }
  for(let i=0;i<xys.length;i++){
    const [x,y]=xys[i],[xx,yy]=xys[(i+1)%xys.length];const a=.057+.055*(4.31-y)/2.23,b=.057+.055*(4.31-yy)/2.23;
    parts.poly(i===3?'#b9c9cd':l.color,[[x,y,-a],[x,y,a],[xx,yy,b],[xx,yy,-b]]);
  }
}
function makeGear(){
  const group=new T.Group(),legs=[];
  for(const side of [-1,0,1]){
    const z=.93*side,front=!side,hinge=front?[4.21,1.24,0]:[-.98,1.43,z*.79];
    const p=new Parts(),wheelKit=new Parts();
    if(front){
      p.rod('#a9b4b4',[4.22,1.29,0],[4.18,.25,0],.056);
      p.rod('#7b878b',[3.84,1.10,0],[4.19,.43,0],.031);
      for(const q of [-1,1])wheel(wheelKit,4.18,.21,.101*q,.207,.138);
    }else{
      p.rod('#869296',[-1.00,1.46,z*.78],[-1.22,.285,z],.069);
      p.rod('#c0cbc8',[-.76,1.37,z*.55],[-1.21,.36,z],.035);
      p.rod('#6f7c81',[-.68,1.37,z*.49],[-.84,.95,z*.73],.035);
      p.rod('#66737a',[-.84,.95,z*.73],[-1.19,.70,z*.89],.028);
      for(const dz of [-.117,.117])wheel(wheelKit,-1.22,.272,z+dz,.272,.158);
    }
    const pivot=new T.Group();pivot.position.set(...hinge);group.add(pivot);
    const strut=p.finish(ruggedMat);strut.geometry.translate(-hinge[0],-hinge[1],-hinge[2]);pivot.add(strut);
    const axle=front?[4.18,.21,0]:[-1.22,.272,z],caster=new T.Group();
    caster.position.set(axle[0]-hinge[0],axle[1]-hinge[1],axle[2]-hinge[2]);pivot.add(caster);
    const wheels=wheelKit.finish(ruggedMat);wheels.geometry.translate(-axle[0],-axle[1],-axle[2]);caster.add(wheels);
    const door=new Parts(),dh=front?[4.05,.992,.18]:[-1.15,1.10,side*.73];
    door.box('#a2aeb2',-.08,.0,front?.067:side*.11,front?.56:.69,.026,front?.14:.22);
    const leaf=door.finish(paintMat);leaf.position.set(...dh);group.add(leaf);
    legs.push({front,side,pivot,leaf,axle,hinge,caster,wheels});
  }
  group.userData.legs=legs;return group;
}
function beacon(tex,color,size){
  const mat=new T.SpriteMaterial({map:tex,color,transparent:true,opacity:1,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  const s=new T.Sprite(mat);s.scale.setScalar(size);return s;
}
export function makeAirframe(l,glow){
  const root=new T.Group(),hull=new T.Group();
  const body=fuselage(l);root.add(hull);hull.add(body);hull.scale.setScalar(l.scale);
  if(l.type.includes('190'))hull.scale.x*=1.12;
  const p=new Parts();fin(p,l);
  const spoilers=[];
  for(const side of [-1,1]){
    spoilers.push(articulatedWing(hull,p,side,l));
    foil(p,[[.15,-4.49,-6.25,2.03,.11],[1.09,-5.00,-6.28,2.10,.081],[2.47,-5.74,-6.31,2.26,.048]],side,'#c1c9cb','#8b9da6');
    engine(p,side,l.color);
  }
  p.ball('#e3e6e1',-2.84,2.497,0,.255,.055,.117);
  p.poly('#adb7b9',[[1.68,2.49,0],[1.58,2.74,0],[1.38,2.51,0]]);
  const staticMesh=p.finish(paintMat);hull.add(staticMesh);
  const gear=makeGear();hull.add(gear);
  const lights=[];
  for(const [x,y,z,col,size,kind] of [
    [-2.55,2.35,-6.01,'#ff3f24',.51,'nav'],[-2.55,2.35,6.01,'#4affb2',.51,'nav'],[-6.56,2.13,0,'#e9f6ff',.34,'nav'],
    [-2.68,2.33,-6.0,'#eff9ff',1.05,'strobe'],[-2.68,2.33,6.0,'#eff9ff',1.05,'strobe'],
    [.59,2.51,0,'#ff3317',1.12,'red'],[-.45,.96,0,'#ff3a11',.65,'red'],
    [.54,1.30,-1.60,'#ffefd1',.86,'landing'],[.54,1.30,1.60,'#ffefd1',.86,'landing']
  ]){
    const lamp=beacon(glow,col,size);lamp.position.set(x,y,z);hull.add(lamp);lights.push([lamp,kind]);
  }
  const model={root,hull,gear,spoilers,lights,body};
  model.detail=aircraftDetail(model,surface);
  return model;
}
export function updateAirframe(f,seconds,camera){
  const {root,hull,gear,spoilers,lights}=f.model;
  const door=f.model.body.userData.door;
  f.model.body.userData.holdDoor.rotation.x=(-1.94*T.MathUtils.smoothstep(f.t,124,132))*(1-T.MathUtils.smoothstep(f.t,222,227));
  const open=T.MathUtils.smoothstep(f.t,123,128)*(1-T.MathUtils.smoothstep(f.t,216,221));
  door.rotation.y=-2.56*open;door.position.z=f.model.body.userData.hingeZ-.086*open;
  root.position.copy(f.position);root.position.y+=Math.sin(f.pitch)*1.22*f.model.hull.scale.x;root.rotation.y=f.heading;
  hull.rotation.z=f.pitch;hull.rotation.x=f.bank;
  gear.visible=f.gear>.005;
  for(const leg of gear.userData.legs){
    const extension=T.MathUtils.smoothstep(f.gear,leg.front?.07:0,leg.front?1:.94);
    if(leg.front){leg.pivot.rotation.z=-1.48*(1-extension);leg.caster.rotation.y=f.steer;}
    else leg.pivot.rotation.x=1.49*(1-extension)*leg.side;
    leg.leaf.rotation.x=(leg.front?1:leg.side)*(extension*.72+Math.sin(extension*Math.PI)*.83);
  }
  const range=camera?camera.position.distanceTo(root.position):Infinity;
  for(const wing of spoilers)wing(f,range,seconds);
  const taxiPower=f.t<123||f.t>228,flyLights=f.t<112||f.t>248&&f.t<344;
  const bearing=camera?Math.atan2(camera.position.z-f.position.z,camera.position.x-f.position.x):0;
  const red=seconds*.80+.17*f.gateIndex+(f.heading+bearing)/(2*Math.PI), flash=(seconds*.88+.38*f.gateIndex)%1;
  for(const [s,kind] of lights){
    const op=kind==='nav'?(.75+(f.t>123&&f.t<227?-.36:0)):kind==='red'?(taxiPower?Math.pow(.5+.5*Math.cos(red*2*Math.PI),20):0):kind==='landing'?(flyLights?1:0):(f.airborne||f.t<70||f.t>284?(flash<.052||flash>.14&&flash<.18?1:0):0);
    s.visible=op>.02;s.material.opacity=op;
    const initial=s.userData.diameter??=s.scale.x;
    if(s.visible&&Number.isFinite(range))s.scale.setScalar(Math.max(initial,Math.min(2.45,range*.0065)));
  }
}
