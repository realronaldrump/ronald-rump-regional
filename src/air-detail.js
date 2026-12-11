import * as T from 'three';
import {Parts,paintMat,ruggedMat,sheet} from './air-mesh.js';
import {phaseOffset,period,flightTimeAt} from './flight-plan.js';

const TAU=Math.PI*2;
function nacelleKit(p,s){
  const y=.87,z=2.16*s,point=(x,r,a)=>[x,y+r*Math.sin(a),z+r*Math.cos(a)];
  for(let i=0;i<32;i++){
    const a=i*TAU/32,b=(i+1)*TAU/32;
    p.poly(i%4===0?'#b3bbbc':'#a7b4ba',[point(.686,.445,a),point(.699,.443,a),point(.699,.443,b),point(.686,.445,b)]);
    p.poly('#728089',[point(-.32,.421,a),point(-.308,.423,a),point(-.308,.423,b),point(-.32,.421,b)]);
    p.poly('#c3c9c9',[point(.346,.472,a),point(.356,.472,a),point(.356,.472,b),point(.346,.472,b)]);
  }
  for(let i=0;i<8;i++){
    const a=.2+i*.74,r=.467;
    p.rod('#8e685d',point(.06,r,a),point(.17,r,a+.033),.014);
    p.rod('#56646c',point(.07,r,a+.037),point(.17,r,a+.066),.009);
  }
  // The thrust-reverser seams, fan-cowl latches and polished anti-ice lip.
  for(const a of [0.76,2.38,3.88,5.63]){
    p.rod('#79878c',point(-.50,.390,a),point(.06,.466,a),.008);
    p.rod('#b2babb',point(-.04,.462,a),point(.00,.471,a+.11),.014);
  }
}
function noseInstruments(p,s,skin){
  const at=(x,a,off=.018)=>skin(x,a*s,off);
  // A swept mast and a forward-facing pitot tube below each cockpit side window.
  for(const [x,a] of [[4.93,1.72],[5.19,1.94]]){
    const base=at(x,a),tip=[base[0]+.105,base[1]-.045,base[2]+s*.055];
    p.rod('#abb4b5',base,tip,.022,.012);
    p.rod('#d4c3a5',tip,[tip[0]+.125,tip[1],tip[2]+s*.008],.012,.008);
  }
  const w1=at(5.16,.87),w2=at(5.42,.64),w3=at(5.57,.45);
  p.rod('#2a383f',w1,w2,.011);p.rod('#39444b',w2,w3,.015);
  for(const [x,a] of [[4.65,1.76],[4.59,1.83],[4.78,1.86]]){
    const a1=at(x,a,.015);p.ball('#8b7e71',...a1,.016,.013,.012);
  }
  for(const x of [-4.47,4.15]){
    p.rod('#b7ad99',at(x-.11,1.96),at(x+.11,1.96),.013);
    p.rod('#a49785',at(x-.05,1.56),at(x+.08,1.56),.015);
    p.rod('#cad2d1',at(x+.07,1.50),at(x+.07,1.58),.008);
    for(const a of [1.31,1.72])p.rod('#919a9a',at(x-.097,a),at(x-.097,a+.055),.011);
  }
}
function wings(p,s){
  const sample=(x,y,z)=>[x,y,z*s];
  // Inspection hatches and the stepped flap hinge line follow the wing camber.
  for(const [z,y,front,back] of [[1.4,1.33,.49,-2.0],[2,1.367,.33,-2.10],[2.7,1.40,-.01,-2.16],[3.4,1.45,-.39,-2.26],[4.1,1.51,-.78,-2.36],[4.8,1.60,-1.2,-2.50]]){
    p.rod('#74858d',sample(front,y-.013,z),sample(back,y-.027,z),.004);
    for(const k of [.12,.42,.73])p.ball('#9ba5a8',...sample(T.MathUtils.lerp(front,back,k),y,z+.038),.013,.004,.013);
  }
  for(const [x,z,y] of [[-1.68,1.65,1.27],[-2.02,2.87,1.38],[-2.24,3.87,1.47]]){
    p.box('#aeb9bd',x,y,z*s,.24,.034,.062);
    p.rod('#879499',sample(x-.08,y+.02,z),sample(x+.08,y+.02,z),.009);
  }
  const tip=sample(-2.70,2.33,6.016);
  p.rod('#6c7475',tip,[tip[0]-.17,tip[1]+.006,tip[2]],.006);
  for(const z of [4.04,4.65,5.30])p.rod('#69747c',sample(-2.71,1.49+(z-4)*.14,z),sample(-2.99,1.48+(z-4)*.14,z),.006);
}
function gearDetail(leg){
  const p=new Parts();
  for(const s of (leg.front?[-1,1]:[leg.side])){
    for(const axle of [leg.front?[4.18,.21,.193,.079]:[-1.22,.272,1.155,.105]]){
      const [x,y,z,r]=axle;
      for(let n=0;n<8;n++){
        const a=n*TAU/8,xx=x+r*Math.sin(a),yy=y+r*Math.cos(a);
        p.tire('#d2ceba',xx,yy,z*s,.019,.018);
        p.tire('#59636a',xx,yy,(z+.010)*s,.0085,.01);
      }
    }
    if(leg.front)continue;
    const z=.93*s;
    p.rod('#cad2cf',[-1.155,.57,z],[-1.219,.35,z],.047);
    p.rod('#4d5960',[-1.11,.86,z],[-1.273,.60,z+.035*s],.016);
    p.rod('#536068',[-1.273,.60,z+.035*s],[-1.20,.34,z+.085*s],.017);
    p.rod('#9da7a9',[-1.13,.73,z],[-1.33,.57,z],.031);
    p.rod('#849295',[-1.33,.57,z],[-1.20,.41,z],.031);
  }
  const m=p.finish(ruggedMat);m.castShadow=false;return m;
}
function fan(){
  const p=new Parts(),pt=(r,a,x)=>[x,r*Math.cos(a),r*Math.sin(a)];
  for(let j=0;j<20;j++){
    const a=j*TAU/20;
    p.poly(j%3===0?'#7d8b92':'#607078',[pt(.077,a-.033,.06),pt(.18,a,.055),pt(.336,a+.17,.020),pt(.345,a+.29,.0),pt(.19,a+.16,.023),pt(.091,a+.08,.043)]);
    p.poly('#adb7b9',[pt(.14,a-.006,.055),pt(.337,a+.17,.024),pt(.342,a+.19,.022),pt(.143,a+.013,.055)]);
  }
  p.rod('#46535a',[.035,0,0],[.173,0,0],.108,.015);
  for(let k=0;k<25;k++){
    const a=k*.19,b=(k+1)*.19,u=k/25,v=(k+1)/25;
    p.poly('#d0cfc4',[pt(.111-.095*u,a,.038+u*.13),pt(.111-.095*v,b,.038+v*.13),pt(.111-.095*v,b+.14,.038+v*.13),pt(.111-.095*u,a+.14,.038+u*.13)]);
  }
  const mesh=p.finish(paintMat);mesh.castShadow=false;return mesh;
}
export function aircraftDetail(model,skin){
  const p=new Parts();
  for(const side of [-1,1]){nacelleKit(p,side);noseInstruments(p,side,skin);wings(p,side);}
  const hard=p.finish(paintMat);hard.castShadow=false;hard.name='Airframe service fittings, panel hardware and instruments';model.hull.add(hard);
  const wheels=model.gear.userData.legs.map(leg=>{
    const detail=gearDetail(leg);
    const attach=leg.front?leg.caster:leg.pivot;
    const origin=leg.front?leg.axle:leg.hinge;
    detail.geometry.translate(-origin[0],-origin[1],-origin[2]);attach.add(detail);return detail;
  });
  const fans=[fan(),fan()];
  for(let i=0;i<2;i++){fans[i].position.set(.545,.87,(i?1:-1)*2.16);model.hull.add(fans[i]);}
  return function update(f,t,cam){
    const dist=cam?cam.position.distanceTo(f.position):Infinity;
    model.body.userData.updateCabin(dist);
    hard.visible=dist<60;for(const wheel of wheels)wheel.visible=dist<42;
    // Simulated shaft rate drops once the aircraft is parked and chocked.
    const rotor=phase=>{
      const integral=(a,b)=>{
        if(phase<=a)return 0;
        if(phase>=b)return phase-(a+b)*.5;
        const u=(phase-a)/(b-a);return (b-a)*(u*u*u-.5*u*u*u*u);
      };
      return phase*10.16-9.96*(integral(118,132)-integral(232,247))+8.3*(integral(294,300)-integral(331,343));
    };
    const angle=rotor(f.t)+Math.floor((flightTimeAt(t,f.gateIndex)+phaseOffset+144*f.gateIndex)/period)*rotor(period);
    for(let i=0;i<2;i++){fans[i].visible=dist<78;if(fans[i].visible)fans[i].rotation.x=angle+i*.31;}
  };
}
function decalAtlas(){
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const g=c.getContext('2d'),items=[['JET A-1','AVIATION FUEL','#f4e9cf','#454b47'],['RAMP 03','GROUND HANDLING','#ece6cd','#40535a'],['DE-ICE','TYPE I / IV','#e5b562','#614d3a'],['CAUTION','MOVING BELT','#eac772','#443d38']];
  for(let i=0;i<4;i++){
    const x=i%2*256,y=Math.floor(i/2)*128,[a,b,bg,fg]=items[i];
    g.fillStyle=bg;g.fillRect(x,y,256,128);g.fillStyle=fg;g.fillRect(x+10,y+9,236,4);g.fillRect(x+10,y+112,236,3);
    g.textAlign='left';g.font='bold 34px Arial';g.fillText(a,x+14,y+60);g.font='bold 15px Arial';g.fillText(b,x+15,y+89);
    g.fillStyle=fg;g.beginPath();g.moveTo(x+231,y+29);g.lineTo(x+239,y+43);g.lineTo(x+223,y+43);g.closePath();g.fill();
  }
  return new T.MeshBasicMaterial({map:sheet(c),side:T.DoubleSide,color:0xdce3e2});
}
let decalMat;
function sticker(index,x,y,z,w,h,s){
  decalMat??=decalAtlas();
  const geom=new T.PlaneGeometry(w,h),uv=geom.getAttribute('uv');
  const u0=index%2*.5,v0=(1-Math.floor(index/2))*.5;
  for(let j=0;j<uv.count;j++)uv.setXY(j,u0+uv.getX(j)*.5,v0+uv.getY(j)*.5);
  const m=new T.Mesh(geom,decalMat);m.position.set(x,y,z*s);if(s<0)m.rotation.y=Math.PI;return m;
}
export function vehicleDetails(vehicles){
  const all=[];
  for(const [vehicle,kind] of vehicles){
    const group=new T.Group(),p=new Parts();
    if(kind==='fuel'){
      for(const s of [-1,1]){
        group.add(sticker(0,-.28,1.082,.53,.79,.29,s));
        p.box('#b1b8b6',-.96,.53,.553*s,.53,.38,.039);
        p.box('#465a62',-.97,.55,.578*s,.41,.26,.016);
        for(const n of [-1,0,1])p.tire('#d4c8a4',-.97+n*.106,.592,.592*s,.033,.010);
        p.tire('#ad6551',-.90,.48,.595*s,.037,.012);
      }
      for(let i=0;i<6;i++)p.rod('#b6bebc',[-1.60,.42+i*.163,-.26],[-1.60,.42+i*.163,.26],.024);
      for(const s of [-1,1])p.rod('#a3acad',[-1.63,.35,.25*s],[-1.59,1.34,.25*s],.027);
    }else if(kind==='ice'){
      for(const s of [-1,1]){
        group.add(sticker(2,-.62,.785,.492,.85,.30,s));
        for(let i=0;i<7;i++)p.box('#635d51',.085,.65+i*.040,.481*s,.31,.015,.014);
      }
    }else if(kind==='belt'){
      for(const s of [-1,1]){
        group.add(sticker(3,-.70,.60,.475,.36,.14,s));
        for(let j=0;j<4;j++)p.tire('#9eabaf',-1.22+j*.84,.51+j*.22,.46*s,.050,.028);
      }
    }else if(kind==='tug'){
      for(const s of [-1,1])group.add(sticker(1,.39,.551,.455,.54,.21,s));
      p.rod('#3c4548',[.02,.76,0],[.14,.92,0],.024);
      p.tire('#343d43',.14,.94,0,.101,.025);
      // Ballast blocks and tow-pin eyes.
      for(const s of [-1,1])p.box('#758489',-.88,.47,s*.24,.171,.125,.14);
    }
    if(p.geometries.length){const mesh=p.finish(ruggedMat);mesh.castShadow=false;group.add(mesh);}
    group.name='Service vehicle markings and fittings';vehicle.add(group);all.push(group);
  }
  return function show(near){for(const g of all)g.visible=near;};
}
