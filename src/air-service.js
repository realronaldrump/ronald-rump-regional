import * as T from 'three';
import {installTankGauge,tankReading} from './deicing-history.js';
import {Parts, ruggedMat, personMat, wheel} from './air-mesh.js';
import {vehicleDetails} from './air-detail.js';
import {rampWork,fleetBeacons,rampContacts} from './air-ramp.js';
import {makeTugExchange} from './crew-exchange.js';
import {ease,gateRadius,taxiLaneZ} from './flight-plan.js';

const steel='#818c90',charcoal='#303e46',cream='#e0dbc9',vest='#e3aa3a',glass='#355266';
const mix=T.MathUtils.lerp;
function truckBase(p,length,width,r=.22){
  p.box(charcoal,0,r+.08,0,length*.90,.22,width*.70);
  for(const s of [-1,1])for(const xx of [-length*.31,length*.31])wheel(p,xx,r,s*width*.45,r,.14);
  p.box('#424f52',length*.49,.32,0,.10,.16,width*.95);
  for(const zz of [-1,1])p.box('#fce5a2',length*.548,.49,zz*width*.34,.041,.085,.12);
}
function cab(p,x,y,w,c){
  p.box(c,x,y+.19,0,.82,.45,w);
  for(const side of [-1,1]){
    const z=side*w*.49;
    p.poly(glass,[[x+.44,y+.42,z],[x+.33,y+.86,z*.94],[x-.27,y+.88,z*.94],[x-.38,y+.43,z]]);
    p.rod(c,[x-.02,y+.42,z],[x-.02,y+.86,z*.95],.021);
    p.box('#69787a',x-.22,y+.36,z*1.025,.15,.026,.024);
    p.rod('#aeb4a7',[x-.28,y+.87,z*.96],[x-.365,y+.43,z],.026);
    p.rod('#c1c4ae',[x+.34,y+.86,z*.94],[x+.43,y+.425,z],.025);
    p.box('#56656b',x,y+.32,z*1.018,.65,.037,.018);
    p.rod('#45535b',[x+.14,y+.55,z],[x+.23,y+.64,z+side*.17],.019);
    p.box('#343f45',x+.23,y+.69,z+side*.17,.09,.13,.047);
  }
  p.poly('#304b5b',[[x+.45,y+.40,-w*.49],[x+.45,y+.40,w*.49],[x+.33,y+.86,w*.46],[x+.33,y+.86,-w*.46]]);
  p.poly('#587180',[[x-.38,y+.42,-w*.48],[x-.27,y+.86,-w*.46],[x-.27,y+.86,w*.46],[x-.38,y+.42,w*.48]]);
  for(const side of [-1,1]){
    p.rod('#394549',[x+.438,y+.445,side*w*.405],[x+.410,y+.53,side*w*.13],.009);
    p.rod('#526a79',[x+.403,y+.56,side*w*.33],[x+.383,y+.645,side*w*.37],.008);
  }
  p.box(c,x+.008,y+.90,0,.70,.073,w*.98);p.ball('#f7af30',x-.18,y+.995,0,.077,.072,.077);
}
function fuelTruck(){
  const p=new Parts();truckBase(p,3.40,1.09,.242);
  cab(p,1.09,.43,1.03,cream);
  p.box('#686f72',-.39,.50,0,2.37,.17,.96);
  p.ball('#c6cdca',-.41,.92,0,1.30,.51,.54);
  for(const zz of [-1,1]){
    p.box('#a56640',-.42,.94,zz*.525,1.84,.078,.035);
    p.box('#edf0e4',-.20,1.11,zz*.49,.63,.19,.042);
    p.box('#535657',-.97,.50,zz*.48,.61,.26,.15);
    for(let j=0;j<5;j++)p.tire('#283237',-.98,.51,zz*(.44+j*.035),.161,.031);
  }
  p.box('#909d9b',-.38,1.433,0,1.87,.055,.32);
  for(const side of [-1,1]){
    for(const x of [-1.17,-.38,.38])p.rod('#839490',[x,1.41,side*.17],[x,1.57,side*.19],.017);
    p.rod('#c2c9bf',[-1.24,1.57,side*.19],[.41,1.57,side*.19],.019);
    for(const x of [-1.04,.10]){
      for(let j=0;j<16;j++){
        const a=(j/16)*Math.PI,b=((j+1)/16)*Math.PI;
        if(side>0)p.rod('#aeb7b3',[x,.923+.507*Math.sin(a),.542*Math.cos(a)],[x,.923+.507*Math.sin(b),.542*Math.cos(b)],.011);
      }
    }
  }
  for(const x of [-1.08,-.50,.1])p.tire('#87969b',x,1.434,0,.12,.23);
  return p.finish(ruggedMat);
}
function mobileStairs(){
  // Local walkway points towards +X and meets the forward passenger door.
  const p=new Parts(),len=3.27;truckBase(p,2.79,.94,.18);
  for(const side of [-1,1]){
    p.rod('#6d7f86',[-1.63,.164,side*.37],[1.64,1.354,side*.37],.056);
    p.rod('#829097',[-1.60,.133,side*.405],[1.65,1.305,side*.405],.030);
    p.rod('#7f8d8d',[-.88,.35,side*.33],[.85,.99,side*.33],.043);
    p.rod('#bdc8c0',[.72,.38,side*.35],[-.22,.70,side*.35],.044);
  }
  p.box('#b3b4a8',.77,.69,0,.63,.45,.77);
  for(let q=0;q<7;q++)p.box('#77817d',.55+q*.065,.68,.395,.024,.25,.019);
  for(let j=0;j<10;j++){
    const u=(j+.5)/10,x=-len*.5+len*u,h=.21+1.17*u;
    p.box('#a5aca7',x,h-.029,0,.34,.057,.86);
    p.box('#76858a',x+.137,h-.079,0,.034,.118,.84);
    p.box('#cbad6f',x-.145,h+.003,0,.036,.012,.853);
    for(const dz of [-.25,-.08,.08,.25])p.box('#909995',x,h+.008,dz,.22,.006,.012);
    if(j%2===1){
      for(const ss of [-1,1])p.box('#e5cea1',x-.095,h-.061,ss*.427,.073,.025,.013);
    }
  }
  p.box('#acb5b4',1.63,1.37,0,.39,.075,.86);
  for(const side of [-1,1]){
    p.rod(cream,[-1.69,.63,side*.48],[1.42,1.86,side*.48],.032);
    p.rod(cream,[1.42,1.86,side*.48],[1.80,1.86,side*.48],.032);
    for(const u of [0,.26,.54,.80,1]){
      const x=(u-.5)*3.14,y=.20+1.18*u;
      p.rod(steel,[x,y,side*.484],[x,y+.49,side*.484],.021);
    }
  }
  return p.finish(ruggedMat);
}
function beltloader(){
  const p=new Parts();truckBase(p,2.92,.92,.20);
  const a=[-1.53,.44,0],b=[1.72,1.33,0];
  for(const s of [-1,1]){
    p.rod('#a6b2b6',[a[0],a[1],s*.44],[b[0],b[1],s*.44],.067);
    for(const x of [-.67,.19,.76])p.rod('#b5c2bf',[x,.42,s*.38],[.2+x,.85+.27*x,s*.38],.037);
  }
  p.box('#39464a',.098,.876,0,3.38,.085,.77,0,0,.267);
  for(let j=0;j<15;j++){const u=j/14;p.box('#617073',mix(a[0],b[0],u),mix(a[1],b[1],u)+.046,0,.041,.024,.735,0,0,.267);}
  p.box('#e8bb64',-1.06,.58,.38,.52,.30,.14);
  return p.finish(ruggedMat);
}
export function tug(){
  const p=new Parts();truckBase(p,1.83,.90,.21);
  p.box('#d4c8a0',-.08,.50,0,1.79,.47,.86);
  p.box('#d5ae68',.57,.714,0,.61,.096,.85);
  p.box('#354951',-.23,.78,0,.36,.14,.54);
  p.box(charcoal,-.42,.94,0,.10,.37,.55);
  for(const zz of [-.40,.40]){
    p.rod(steel,[.095,.78,zz],[.022,1.17,zz],.021);
    p.rod(steel,[-.68,.70,zz],[-.68,1.17,zz],.021);
  }
  p.box('#bdc0b4',-.30,1.19,0,.81,.052,.93);
  p.box('#394e5b',-.03,.755,0,.13,.11,.42,0,0,-.22);
  p.rod('#aab4ad',[-.36,.81,.29],[-.36,1.12,.29],.018);
  p.rod('#525d5d',[-.04,.84,0],[.047,.94,0],.025);
  p.tire('#424c4b',.049,.95,.003,.075,.019);
  for(const side of [-1,1]){
    for(const x of [-.57,.58])p.box('#b6b8a7',x,.53,side*.415,.44,.067,.083);
    p.box('#a1a594',-.05,.36,side*.438,.39,.049,.10);
    p.box('#515f64',.29,.60,side*.440,.36,.12,.016);
    for(let j=0;j<6;j++)p.box('#adad99',.14+j*.059,.60,side*.453,.018,.095,.011);
    p.box('#9d5c48',-.896,.48,side*.274,.022,.065,.119);
  }
  p.ball('#c3a38d',-.22,.999,.02,.076,.085,.07);
  p.box(vest,-.24,.871,0,.20,.20,.26);
  for(const zz of [-.45,.45])p.box('#d38d3a',.41,.51,zz,.50,.083,.034);
  return p.finish(ruggedMat);
}
function pushTractor(openStation=false){
  const p=new Parts();truckBase(p,1.90,1.05,.209);
  // Low-profile cradle: the center stays below the radome as the locking
  // arms surround the nosewheel. The cab and observer station sit outboard.
  for(const side of [-1,1]){
    p.box('#d6caa4',-.08,.43,side*.332,1.77,.35,.31);
    p.box('#b3b299',-.63,.624,side*.352,.58,.09,.34);
    p.box('#d0af6e',.54,.58,side*.34,.46,.10,.32);
    p.box('#ad8553',-.82,.31,side*.22,.26,.19,.15);
    p.box('#c5ab68',-.92,.28,side*.13,.18,.085,.22);
    p.box('#7b827b',.73,.43,side*.491,.35,.12,.018);
    for(let i=0;i<5;i++)p.box('#c0c2b0',.59+i*.059,.44,side*.505,.017,.079,.013);
  }
  p.box('#636d69',.25,.36,0,.70,.21,.73);
  p.box('#c1b69a',.45,.54,0,.72,.15,.93);
  if(openStation){
    p.box('#39474c',-.14,.565,.32,.30,.055,.23);
    p.box('#39474c',-.289,.652,.32,.054,.190,.23);
    p.box('#42565b',.136,.674,.32,.075,.15,.23,0,0,-.25);
    p.box('#a1aa9e',-.13,1.033,.32,.59,.042,.48);
    for(const z of [.13,.51])p.rod('#889b9c',[-.37,.56,z],[-.37,1.017,z],.016);
  }else{
    p.box('#3d535d',-.13,.679,.33,.48,.20,.40);
    p.box('#adb8b6',-.13,.795,.33,.55,.044,.43);
  }
  for(const x of [-.37,.10])p.rod('#9aa59d',[x,.56,.52],[x,.78,.52],.024);
  p.box('#c55e45',-.90,.44,-.34,.02,.049,.12);
  return p.finish(ruggedMat);
}
function deicer(){
  const p=new Parts();truckBase(p,2.88,1.04,.235);
  cab(p,.91,.40,.96,'#dca758');
  p.box('#c08948',-.49,.69,0,1.74,.77,.94);
  p.box('#d1d6c6',-.55,1.1,0,1.58,.095,.83);
  for(const s of [-1,1])p.box('#d8d2ae',-.44,.78,.48*s,1.16,.13,.024);
  const base=p.finish(ruggedMat),arm=new Parts();
  arm.rod('#d9ac60',[0,0,-.18],[-1.08,.39,-.15],.105);
  arm.rod('#9b7452',[-1.08,.39,-.15],[.65,1.34,-.25],.084);
  arm.rod(steel,[-.79,.46,-.15],[.48,1.14,-.24],.044);
  const boom=arm.finish(ruggedMat);boom.position.set(-.64,1.13,0);base.add(boom);base.userData.boom=boom;
  const basket=new Parts();
  basket.box('#c99549',0,0,0,.55,.16,.50);
  for(const side of [-1,1]){
    for(const x of [-.235,.235])basket.rod(steel,[x,.075,side*.224],[x,.41,side*.224],.018);
    basket.rod(steel,[-.236,.41,side*.224],[.236,.41,side*.224],.020);
    basket.rod(steel,[-.236,.24,side*.224],[.236,.24,side*.224],.013);
  }
  basket.ball('#e7a645',-.075,.30,.00,.122,.134,.104);
  basket.ball('#b78c73',-.06,.476,0,.079,.084,.068);
  basket.ball('#dca558',-.072,.525,0,.086,.044,.076);
  basket.rod('#475558',[-.03,.35,.062],[.135,.32,-.03],.033);
  const bucket=basket.finish(ruggedMat);base.add(bucket);base.userData.bucket=bucket;
  const pipeKit=new Parts();pipeKit.rod('#58646a',[0,0,0],[0,.43,0],.031,.021);
  const pipe=pipeKit.finish(ruggedMat);pipe.position.set(.13,.33,-.035);bucket.add(pipe);base.userData.pipe=pipe;
  base.userData.updateTank=installTankGauge(base);return base;
}
export function baggageTrailer(){
  const p=new Parts();
  p.box('#667378',0,.32,0,1.42,.11,.78);
  for(const s of [-1,1]){
    for(const xx of [-.48,.48])wheel(p,xx,.15,s*.34,.149,.094);
    p.box('#879291',0,.412,s*.363,1.42,.115,.040);
    for(const x of [-.67,.65])p.rod(steel,[x,.39,s*.35],[x,.91,s*.35],.026);
    p.rod(steel,[-.67,.89,s*.35],[.65,.89,s*.35],.023);
    p.box('#bda56d',0,.423,s*.389,.39,.046,.015);
    for(let i=0;i<12;i++)p.rod('#9d9b94',[-.62+i*.11,.39,s*.37],[-.62+i*.11,.51,s*.37],.006);
  }
  p.box('#afb5ab',0,.92,0,1.44,.052,.82);
  // Three folded slats at each end keep cases on the dollies during turns.
  for(const x of [-.692,.692])for(const h of [.49,.60,.71])
    p.box('#819095',x,h,0,.026,.051,.73);
  return p.finish(ruggedMat);
}
function body(style,crew){
  const p=new Parts(),coat=crew?'#e9a335':style,skin=crew?'#b88c6f':'#cba488';
  p.ball('#29373c',0,.322,0,.108,.092,.100);
  p.ball(coat,0,.433,0,.125,.157,.095);
  p.rod('#4d4f51',[0,.536,0],[0,.595,0],.039);
  p.ball(skin,.007,.624,0,.073,.096,.069);
  const hair=crew?'#d6bf80':style==='#813f3f'?'#5c4130':style==='#aba99e'?'#625846':'#382e29';
  p.ball(hair,-.012,.685,0,.075,.046,.071);
  p.rod('#534c49',[.055,.638,-.031],[.055,.638,.032],.005);
  if(!crew){
    p.rod('#786f61',[.104,.405,0],[.110,.525,0],.008);
    p.rod('#434b50',[.007,.559,-.065],[.065,.528,0],.012);
    p.rod('#434b50',[.007,.559,.065],[.065,.528,0],.012);
  }else{
    for(const side of [-1,1]){
      p.ball('#3e4849',-.003,.648,side*.069,.034,.045,.019);
      p.rod('#ded6a8',[.080,.532,side*.074],[.112,.438,side*.063],.012);
    }
  }
  p.ball(skin,.077,.627,0,.023,.021,.021);
  p.ball(skin,-.007,.631,-.066,.020,.026,.013);p.ball(skin,-.007,.631,.066,.020,.026,.013);
  for(const s of [-1,1])p.ball('#42382f',.065,.652,.031*s,.009,.006,.006);
  p.ball(hair,-.056,.656,0,.027,.054,.064);
  if(crew){p.box('#c6ad70',.063,.681,0,.10,.013,.145);}
  else if(style==='#813f3f'){
    p.ball(hair,-.070,.627,0,.055,.060,.051);
    p.ball('#9f7f62',.003,.525,0,.094,.035,.082);
  }
  if(crew){
    p.box('#dfddbc',0,.458,0,.236,.025,.172);
    p.box('#d4d6bd',0,.399,0,.223,.025,.171);
  }else if(style==='#846251'){
    p.ball('#594f4e',-.096,.44,0,.052,.115,.083);
  }
  return p.finish(personMat);
}
function makeLimb(arm){
  const p=new Parts();
  if(arm){p.rod('#475257',[0,-.01,0],[.01,-.117,0],.036,.031);p.rod('#49545b',[.01,-.117,0],[.034,-.218,0],.030,.026);p.ball('#c4a084',.037,-.227,0,.028,.031,.026);}
  else{p.rod('#37434e',[0,0,0],[.012,-.136,0],.045,.036);p.rod('#3c4650',[.012,-.136,0],[-.006,-.25,0],.038,.031);p.ball('#283136',.019,-.264,0,.062,.031,.040);}
  return p.finish(personMat);
}
function suitcase(){
  const p=new Parts();
  p.box('#eeeeeb',0,.108,0,.237,.18,.119);
  p.box('#929698',0,.112,.065,.228,.032,.014);
  p.rod('#454e53',[-.058,.194,0],[-.058,.227,0],.012);
  p.rod('#454e53',[.058,.194,0],[.058,.227,0],.012);
  p.rod('#454e53',[-.058,.227,0],[.058,.227,0],.012);
  for(const s of [-1,1])p.tire('#303a42',s*.087,.017,0,.021,.121);
  return p.finish(personMat);
}
function batch(scene,model,cap){
  const mesh=new T.InstancedMesh(model.geometry,model.material,cap);mesh.count=0;
  mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
  return mesh;
}
export function servicePopulation(scene){
  const bodies=['#87624f','#3d5a66','#813f3f','#aba99e'].map(c=>batch(scene,body(c,false),48));
  const crew=batch(scene,body('',true),30),arm=batch(scene,makeLimb(true),150),leg=batch(scene,makeLimb(false),150),bags=batch(scene,suitcase(),190);
  const wandParts=new Parts();wandParts.rod('#3e4c52',[.028,-.21,0],[.035,-.286,0],.022);
  wandParts.rod('#ff9862',[.035,-.284,0],[.041,-.48,0],.018);
  const wandModel=wandParts.finish(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})),wands=batch(scene,wandModel,16);
  const batches=[...bodies,crew,arm,leg,bags,wands],pose=new T.Object3D(),limb=new T.Object3D(),matrix=new T.Matrix4(),color=new T.Color();
  const bagColors=['#426579','#b9905e','#a35445','#403c40','#728483','#52634f'];
  function write(mesh,m){if(mesh.count<mesh.instanceMatrix.count)mesh.setMatrixAt(mesh.count++,m);}
  function bag(x,y,z,yaw,which,scale=1){
    pose.position.set(x,y,z);pose.rotation.set(0,yaw,0);pose.scale.setScalar(scale);pose.updateMatrix();
    const idx=bags.count;write(bags,pose.matrix);if(idx<bags.count)bags.setColorAt(idx,color.set(typeof which==='string'?which:bagColors[which%6]));
  }
  return {
    begin(){batches.forEach(m=>{m.count=0;});},
    person(x,y,z,yaw,gait,walk,id,worker=false,gesture=0,marshal=false){
      if(worker&&y<.24)this.traceWalker?.(x,z,yaw,gait,walk,id);
      const scale=.96+(id%5)*.025;
      pose.position.set(x,y+(walk?.012*Math.abs(Math.sin(gait)):0),z);
      pose.rotation.set(0,yaw,0);pose.scale.setScalar(scale);pose.updateMatrix();
      write(worker?crew:bodies[id%4],pose.matrix);
      for(const s of [-1,1]){
        const swing=walk*Math.sin(gait)*s;
        limb.position.set(0,.29,.061*s);limb.rotation.set(0,0,swing*.52);limb.updateMatrix();write(leg,matrix.multiplyMatrices(pose.matrix,limb.matrix));
        limb.position.set(0,.515,.112*s);limb.rotation.set(gesture*s*.3,0,-swing*.45+gesture);limb.updateMatrix();write(arm,matrix.multiplyMatrices(pose.matrix,limb.matrix));if(marshal)write(wands,matrix);
      }
    },
    bag,
    end(){for(const b of batches){b.instanceMatrix.needsUpdate=true;if(b.instanceColor)b.instanceColor.needsUpdate=true;}}
  };
}
const movement=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
function setPose(mesh,x,z,yaw){mesh.position.set(x,.087,z);mesh.rotation.y=yaw;}
function pathPoint(points,u){
  const lens=points.slice(1).map((p,i)=>Math.hypot(...p.map((n,k)=>n-points[i][k])));
  let d=T.MathUtils.clamp(u,0,1)*lens.reduce((a,b)=>a+b,0),i=0;
  while(i<lens.length-1&&d>lens[i]){d-=lens[i];i++;}
  const a=points[i],b=points[i+1],f=d/lens[i];
  return [mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f),-Math.atan2(b[2]-a[2],b[0]-a[0])];
}
export function makeStand(scene,gx,idx){
  const fuel=fuelTruck(),stairs=mobileStairs(),belt=beltloader(),ice=deicer(),tow=pushTractor(idx===1);
  for(const [m,kind,w,d] of [[fuel,'fuel truck',3.48,1.11],[stairs,'boarding stairs',3.49,.95],[belt,'belt loader',3.30,.94],[ice,'deicer',2.92,1.03],[tow,'pushback tug',1.85,.89]]){
    m.name='A'+(idx+1)+' '+kind;m.userData.footprint=[w,d];scene.add(m);
  }
  const exchange=idx===1?makeTugExchange(scene,tow,()=>pushTractor(true)):null;
  const fillKit=new Parts();fillKit.box('#5c6a6c',gx+10.47,.46,11.66,.57,.70,.44);
  fillKit.box('#c7a263',gx+10.47,.81,11.66,.64,.08,.49);fillKit.tire('#44555a',gx+10.47,.52,11.91,.18,.11);
  scene.add(fillKit.finish(ruggedMat));
  const pipePath=new T.CatmullRomCurve3([[gx+10.47,.52,11.96],[gx+10.46,.12,12.08],[gx+10.05,.10,12.5],[gx+10.31,.55,13.02]].map(v=>new T.Vector3(...v)));
  const refillHose=new T.Mesh(new T.TubeGeometry(pipePath,20,.038,7,false),new T.MeshStandardMaterial({color:0x343e43,roughness:.78}));
  refillHose.name='Fluid service lead';scene.add(refillHose);
  const workRamp=rampWork(scene,gx,idx);
  const shadows=rampContacts(scene,[[fuel,4.25,1.7],[ice,3.8,1.65],[tow,2.7,1.36],...(exchange?[[exchange.reserve,2.7,1.36]]:[]),[belt,4.5,1.36],[stairs,4.4,1.47]]);
  const beacons=fleetBeacons([[fuel,.91,1.425,0],[ice,.73,1.395,0],[tow,-.15,idx===1?1.09:.865,.325],...(exchange?[[exchange.reserve,-.15,1.09,.325]]:[])]);
  const showDetail=vehicleDetails([[fuel,'fuel'],[ice,'ice'],[belt,'belt']]);
  // The hose stays wound in the pump locker until the truck reaches the aircraft.
  const hose=new Parts();
  const hosePts=[[-6.81,.63,17.2],[-6.39,.24,17.13],[-5.77,.13,17.03],[-4.7,.14,17.2],[-4.1,.11,17.6],[-3.7,.11,17.9],[-3.1,.12,17.7],[-2.8,.24,17.3],[-2.74,1.25,17.25]];
  hosePts.slice(1).forEach((p,i)=>hose.rod('#303c3d',hosePts[i],p,.032));
  const h=hose.finish(ruggedMat);h.position.x=gx;scene.add(h);
  const aim=new T.Vector3(),up=new T.Vector3(0,1,0);
  return function update(f,pop,time,camera){
    const cp=camera?.position;showDetail(cp&&Math.hypot(cp.x-gx,cp.y,cp.z-18)<65);
    const t=f.t,st=movement(t,118,128,216,225),fu=movement(t,148,156,182,189),be=movement(t,116,124,228,235),de=movement(t,211,217,225,229);
    const workingTug=exchange?exchange.working(time,t):tow;
    const pushing=t>=228&&t<274;
    workRamp(f,pop,time);beacons(time,[fu>.02&&fu<.995,de>.02,pushing&&workingTug===tow,pushing&&workingTug!==tow]);
    const stretch=f.type.includes('190')?1.035*1.12:f.model.hull.scale.x;
    const sz=18+4.16*stretch, foot=[gx+4.16,.11,sz-1.13],door=[gx+.59,1.50,sz+.04];
    const stairYaw=-Math.atan2(door[2]-foot[2],door[0]-foot[0]);
    setPose(stairs,(door[0]+foot[0])*.5+5.8*(1-st),(sz-.50)-1.7*(1-st),stairYaw);
    const fuelEase=1-(1-fu)*(1-fu);
    setPose(fuel,gx-9.35+2.05*fuelEase,15.18+2.47*fu*fu,-Math.atan2(4.94*fu,4.10*(1-fu)+.025));
    const holdZ=18-3.98*stretch;
    const beltRange=holdZ-.29-12.5;
    setPose(belt,gx-8.3+5.82*be,12.5+beltRange*be*(1.7-.7*be),-Math.atan2(beltRange*(1.7-1.4*be),5.82));
    setPose(ice,gx+9.85-3.65*de*de,13.74+3.86*de*(2-de),-Math.atan2(7.72*(1-de),-7.30*de-.01));
    ice.userData.boom.rotation.set(-.12*de,-de*(.65+.16*Math.sin(time*.84)),.48*de);
    const tank=tankReading(time,idx);ice.userData.updateTank?.(tank.gallons);ice.userData.gallons=tank.gallons;
    refillHose.visible=tank.filling;f.deiceGallons=tank.gallons;f.deiceFilling=tank.filling;
    const {boom,bucket,pipe}=ice.userData;
    bucket.position.set(.76,1.36,-.25).applyQuaternion(boom.quaternion).add(boom.position);
    bucket.rotation.y=boom.rotation.y;
    ice.updateMatrixWorld(true);
    f.deiceNozzle??=new T.Vector3();f.deiceTarget??=new T.Vector3();
    const sweep=T.MathUtils.clamp((t-217.5)/7.5,0,1),span=5.40-4.45*sweep;
    f.deiceTarget.set(gx+span,1.27+.105*span,17.39-.33*span+.30*Math.sin(t*3.1));
    aim.copy(f.deiceTarget);bucket.worldToLocal(aim);aim.sub(pipe.position).normalize();
    pipe.quaternion.setFromUnitVectors(up,aim);pipe.updateMatrixWorld(true);
    f.deiceNozzle.set(0,.43,0).applyMatrix4(pipe.matrixWorld);
    h.visible=fu>.985;
    const hook=movement(t,228,237,255,260);
    if(t>=237&&t<255){
      const d=4.16*stretch+.92;
      setPose(workingTug,f.position.x+d*Math.cos(f.heading),f.position.z-d*Math.sin(f.heading),f.heading);
    }else if(t>=255&&t<274){
      const startX=gx-gateRadius+4.16*stretch+.92;
      const release=[startX+2.20,0,9.02];
      const duringExit=t<258.5;
      const trail=duringExit?[[startX,0,taxiLaneZ(startX)],[startX+1.84,0,5.0],release]:
        [release,[gx+.30,0,12.6],[gx+6.8,0,15.8],[gx+10.74,0,16.8],[gx+10.74,0,17.2]];
      const u=duringExit?(t-255)/3.5:1-Math.pow(1-(t-258.5)/15.5,1.68);
      const [x,,z,yaw]=pathPoint(trail,u);
      setPose(workingTug,x,z,yaw);
    }else{
      const forward=ease(hook/.52),turn=ease((hook-.49)/.51);
      const noseZ=18+4.16*stretch+.92;
      setPose(workingTug,gx+10.74*(1-turn),17.2+(noseZ-17.2)*forward,-Math.PI*.5-Math.sin(turn*Math.PI)*1.42);

    }
    exchange?.update(f,pop,time);
    shadows();
    for(let n=0;n<2;n++){
      const working=(n===0?fu:be),x=gx+(n?-7.3:-8.0)+(n?3.55:3.13)*working;
      const z=n?14.8+1.73*working:18.3-.68*working;
      const walking=working>.01&&working<.99?1:0;
      pop.person(x,.118,z,n?-.5:.1,time*(n?7.5:6.5),walking,idx*3+n,true,working*(.31+.11*Math.sin(time*.9+n)));
    }
    const arriving=t>=129&&t<=152,boarding=t>=185&&t<=216;
    if(arriving||boarding){
      for(let n=0;n<15;n++){
        const u=(t-(arriving?129:185)-n*(arriving?1.00:1.53))/(arriving?8.5:9.1);
        if(u<0||u>1)continue;
        const pts=[[gx+4.0,.12,26.32],[gx+4.22+.22*Math.sin(n*1.6),.12,24.64],foot,door,[gx+.22,1.49,sz+.05]];
        const [x,y,z,yaw]=pathPoint(pts,arriving?1-u:u);
        const rot=yaw+(arriving?Math.PI:0),speed=arriving?7.6:7.1;
        pop.person(x,y,z,rot,time*speed+n,1,n+idx);
        if(n%3!==1){pop.bag(x+.151*Math.sin(rot)-.07*Math.cos(rot),y+.105,z+.151*Math.cos(rot)+.07*Math.sin(rot),rot,n);}
      }
    }
  };
}
