import * as THREE from 'three';
import {towerWorldPoint,towerDraftPoint,cabFloorY,cabFinishDepth} from './miniature-tower-frame.js';
import {consoleMarkings,cabSurfaces} from './terminal-instruments.js';
import {Kit, TAU, canvasTexture} from './terminal-kit.js';

const X=39.2, Z=24.46;
const dot='#263d41',lamp='#f5ddab';
function radarFace(root,x,y,z,size,yaw,texture) {
  const material=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
  const obj=new THREE.Mesh(new THREE.PlaneGeometry(size*.68,size*.68),material);
  obj.position.set(x,y,z);obj.rotation.y=yaw;root.add(obj);
}
export function fitCab(terminalKit,liveRadar,liveClock=false){
  const interior=new THREE.Group();interior.name='Control cab instruments';terminalKit.parent.add(interior);const k=new Kit(interior);
  const group=new THREE.Group();group.name='Control cab team';k.parent.add(group);
  const fascia='#54646c',blue='#384853';
  const board=canvasTexture(384,256,c=>{c.fillStyle='#183934';c.fillRect(0,0,384,256)});

  for(let i=0;i<6;i++) {
    const angle=-2.18+i*.85,cs=Math.cos(angle),sn=Math.sin(angle);
    const local=(r,offset=0,y=12.58)=>[X+r*sn+offset*cs,y,Z+r*cs-offset*sn];
    const cub=(r,y,offset,w,h,d,col,mat=k.metal)=>k.box(...local(r,offset,y),w,h,d,col,mat,[0,angle,0]);
    if(i<2)continue;
    cub(1.49,12.75,0,.96,.39,.46,'#62716c');cub(1.45,12.98,0,1.11,.085,.61,'#a99d87');
    if(i>1){
      cub(1.51,13.075,0,.062,.14,.08,fascia);cub(1.53,13.185,0,.62,.36,.07,'#28373c');
      const [mx,my,mz]=local(1.488,0,13.185);
      radarFace(group,mx,my,mz,.545,angle+Math.PI,liveRadar||board);
    }
    cub(1.23,13.034,.03,.39,.014,.147,dot);
    for(let row=0;row<3;row++)for(let key=0;key<10;key++)cub(1.187+row*.035,13.046,key*.034-.113,.023,.009,.019,'#82938a');
    cub(1.23,13.048,-.36,.11,.027,.15,'#b6b6a7');
    // A console chair: foot star, pedestal, padded back, seat.
    if(i<2)continue;
    const [cx,,cz]=local(.86);k.cyl(cx,12.70,cz,.05,.21,fascia);
    cub(.86,12.80,0,.31,.073,.31,blue);cub(.70,12.95,0,.31,.29,.065,blue);
    for(let j=0;j<5;j++){
      const a=j*TAU/5;k.beam([cx,12.61,cz],[cx+.20*Math.sin(a),12.59,cz+.20*Math.cos(a)],.025,.025,fascia,k.metal,true);
    }
    for(const h of [-.47,.47]){cub(1.43,12.66,h,.045,.22,.24,fascia);}
  }
  // The recessed local-control display is angled towards the standing observer in the center of the cab.
  const screenPos=new THREE.Vector3(38.08,12.99,23.03);
  const displayMount=new THREE.Group();displayMount.position.copy(screenPos);
  const eye=new THREE.Vector3(38.78,13.42,24.32);
  displayMount.lookAt(eye);displayMount.scale.setScalar(.84);group.add(displayMount);
  const rack=new Kit(displayMount);
  rack.box(0,0,-.038,.92,.62,.076,'#29363c',rack.metal);
  rack.box(0,-.318,-.050,.63,.080,.113,'#404c51',rack.metal);
  rack.box(-.35,-.255,.004,.099,.017,.014,'#627374',rack.metal);
  for(let j=0;j<5;j++)rack.ball(.24+j*.028,-.26,.004,.012,.010,.009,j===4?'#9ac78e':'#68787a',rack.lit);
  rack.draw();
  const radar=new THREE.Mesh(new THREE.PlaneGeometry(.525,.525),new THREE.MeshBasicMaterial({map:liveRadar||board,toneMapped:false}));
  radar.name='Local control live radar';radar.position.set(-.158,.020,.004);displayMount.add(radar);
  const stripMap=canvasTexture(256,448,c=>{c.fillStyle='#142a2e';c.fillRect(0,0,256,448);});
  const strips=new THREE.Mesh(new THREE.PlaneGeometry(.294,.525),new THREE.MeshBasicMaterial({map:stripMap,toneMapped:false}));
  strips.position.set(.265,.020,.004);displayMount.add(strips);
  const sc=stripMap.image.getContext('2d');let stripKey=null;
  function refreshStrips(flights){
    const shown=flights.slice(0,3),key=shown.map(f=>[f.id,f.callsign,f.phase,f.gate].join('/')).join('|');if(stripKey===key)return;stripKey=key;
    sc.fillStyle='#122a2d';sc.fillRect(0,0,256,448);sc.fillStyle='#5d8179';sc.fillRect(0,0,4,448);
    sc.textBaseline='middle';sc.fillStyle='#bcceba';sc.font='bold 24px monospace';sc.fillText('LOCAL',15,28);
    for(let i=0;i<shown.length;i++){
      const f=shown[i],y=81+i*96;
      sc.fillStyle='#294448';sc.fillRect(9,y-23,238,81);
      sc.fillStyle='#dfddbf';sc.font='bold 23px monospace';sc.fillText((f.callsign||f.id)+'  '+(f.gate||''),17,y);
      sc.fillStyle='#a1c7bc';sc.font='18px sans-serif';sc.fillText(String(f.phase||(f.ground?'Surface':'Airborne')).toUpperCase(),17,y+33,220);
    }
    sc.font='20px monospace';sc.fillStyle='#abc5b4';sc.fillText('TWR  118.85',17,393);sc.fillText('GND  121.90',17,423);
    stripMap.needsUpdate=true;
  }
  const instrumentDesk=new THREE.Group();
  instrumentDesk.position.set(38.15,12.63,23.21);instrumentDesk.rotation.y=Math.atan2(eye.x-38.15,eye.z-23.21);group.add(instrumentDesk);
  const desk=new Kit(instrumentDesk);
  desk.box(.10,0,.04,1.78,.35,.55,'#63706b',desk.metal);
  desk.box(.10,.186,.045,1.86,.059,.61,'#9a9787',desk.matte);
  desk.box(.10,.170,.355,1.84,.037,.033,'#485954',desk.metal);
  desk.box(-.03,.230,.236,.52,.025,.16,'#36454a',desk.metal);
  for(let row=0;row<3;row++)for(let key=0;key<13;key++)desk.box(-.265+key*.039,.248,.180+row*.043,.031,.015,.029,key===12?'#a59d7b':'#8c9c98',desk.metal);
  for(let row=0;row<4;row++){
    const yy=.230+row*.006,xx=-.65+row*.086;
    desk.box(xx,yy,.02,.079,.011,.244,['#ccc5af','#c2ad8a','#c6bba0','#a6b7ac'][row]);
    for(let j=0;j<4;j++)desk.box(xx,yy+.007,-.055+j*.034,.059,.004,.004,'#536560');
  }
  desk.draw();
  // Radio panel and flight-strip bay share the desk. Coiled cords and goosenecks remain visible in first person.
  const station=new THREE.Group();station.position.set(.44,.201,.01);station.scale.setScalar(.70);instrumentDesk.add(station);
  const sk=new Kit(station);
  sk.box(.19,0,0,.89,.09,.51,'#687777',sk.metal);
  sk.box(.19,.063,.002,.83,.05,.45,'#34464b',sk.metal);
  for(let j=0;j<3;j++)for(let l=0;l<7;l++){const xx=-.16+l*.10,zz=-.14+j*.12;
    sk.box(xx,.093,zz,.073,.017,.073,['#5e7375','#9fa899','#627e7c','#ad9166'][(j+l)%4],sk.metal);
  }
  sk.cyl(-.32,.055,-.041,.045,.052,'#7f8c89');
  sk.beam([-.32,.083,-.041],[-.32,.34,-.074],.018,.018,'#56646a',sk.metal,true);
  sk.beam([-.32,.34,-.074],[-.27,.40,.041],.022,.022,'#56646a',sk.metal,true);
  sk.ball(-.258,.41,.061,.062,.057,.077,'#39454b',sk.matte);
  for(let j=0;j<23;j++){
    const a=j*.91,bb=(j+1)*.91;
    sk.beam([-.32+j*.012,.065+.018*Math.sin(a),.08+.021*Math.cos(a)],[-.32+(j+1)*.012,.065+.018*Math.sin(bb),.08+.021*Math.cos(bb)],.009,.009,'#384750',sk.metal,true);
  }
  sk.draw();consoleMarkings(instrumentDesk,station);
  // Soft ceiling pool and practical task lamps remain visible from across the apron.
  const {carpet,soffit}=cabSurfaces();
  const floor=new THREE.Mesh(new THREE.CylinderGeometry(2.02,2.02,cabFinishDepth,8,1,false,Math.PI/8),carpet);
  floor.name='Tower cab carpet';floor.position.set(X,cabFloorY-cabFinishDepth/2,Z);group.add(floor);
  const ceiling=new THREE.Mesh(new THREE.CylinderGeometry(2.30,2.30,.06,8,1,false,Math.PI/8),soffit);ceiling.position.set(X,14.12,Z);group.add(ceiling);
  for(let i=0;i<8;i++){
    const a=i*TAU/8,r=1.83;
    k.box(X+r*Math.sin(a),14.069,Z+r*Math.cos(a),.78,.032,.098,lamp,k.lit,[0,a,0]);
    for(const side of [-1,1])k.box(X+r*Math.sin(a)+side*.27*Math.cos(a),14.067,Z+r*Math.cos(a)-side*.27*Math.sin(a),.036,.051,.12,fascia,k.metal,[0,a,0]);
  }
  const cabLight=new THREE.PointLight('#ffe3ab',4.4,5,2);cabLight.position.set(X,13.67,Z);group.add(cabLight);
  // Handsets, flight strips and a duty clock beside the central instrument well.
  k.box(X+1.10,12.87,Z+.83,.48,.58,.41,'#66706b');k.box(X+1.10,13.18,Z+.83,.58,.067,.49,'#a99a84');
  for(let j=0;j<4;j++)k.box(X+.93+j*.10,13.222,Z+.87,.075,.009,.275,j%2?'#c7c7b4':'#c1a98c',k.matte);
  const clock=canvasTexture(160,160,(c,w,h)=>{c.fillStyle='#36434a';c.fillRect(0,0,w,h);c.fillStyle='#d1cbb2';c.beginPath();c.arc(80,80,68,0,TAU);c.fill();c.strokeStyle='#3a4144';c.lineWidth=4;
    for(let j=0;j<12;j++){const a=TAU*j/12;c.beginPath();c.moveTo(80+59*Math.sin(a),80-59*Math.cos(a));c.lineTo(80+64*Math.sin(a),80-64*Math.cos(a));c.stroke();}
  });
  const clockBase=document.createElement('canvas');clockBase.width=clockBase.height=160;
  clockBase.getContext('2d').drawImage(clock.image,0,0);
  let clockMinute=-1;
  const clockPlane=new THREE.Mesh(new THREE.PlaneGeometry(.31,.31),new THREE.MeshBasicMaterial({map:clock}));clockPlane.position.set(X+1.11,13.43,Z+.945);group.add(clockPlane);k.box(X+1.11,13.42,Z+.87,.34,.35,.13,fascia,k.metal);
  const operators=[];
  for(let i=0;i<3;i++){
    const a=[-.48,1.22,2.06][i],r=.88,cx=X+r*Math.sin(a),cz=Z+r*Math.cos(a);
    const body=new THREE.Group();body.position.set(cx,12.79,cz);body.rotation.y=a;k.parent.add(body);
    const person=new Kit(body);const skin=['#bb8b6d','#d1a586','#a67d68'][i],coat=['#779498','#65737e','#7a7868'][i];
    person.ball(0,.18,0,.232,.36,.164,coat);person.cyl(0,.373,.012,.040,.058,skin);
    for(const side of [-1,1]){
      person.beam([side*.062,.04,0],[side*.064,.015,.135],.08,.074,'#3d4d58',person.matte,true);
      person.beam([side*.064,.015,.135],[side*.065,-.166,.145],.062,.06,'#45515b',person.matte,true);
      person.ball(side*.065,-.173,.166,.067,.057,.11,'#3f4140');
      person.beam([side*.10,.30,.005],[side*.13,.173,.095],.055,.062,coat,person.matte,true);
      person.beam([side*.13,.173,.095],[side*.115,.186,.23],.041,.049,skin,person.matte,true);
      person.ball(side*.113,.184,.24,.046,.034,.057,skin);
    }
    person.draw();const head=new THREE.Group();head.position.set(0,.403,0);body.add(head);
    const face=new Kit(head);face.ball(0,.03,0,.149,.173,.142,skin);face.ball(0,.075,-.017,.148,.090,.132,['#514538','#453b39','#67533d'][i]);
    face.ball(0,.027,.065,.032,.038,.039,skin);
    for(const side of [-1,1]){face.ball(side*.068,.035,0,.040,.062,.053,'#354349');face.ball(side*.032,.048,.062,.012,.009,.01,'#463a34');}
    face.beam([-.075,.012,.015],[-.06,-.002,.095],.011,.011,'#3b464b',face.metal,true);face.draw();
    operators.push({head,body,angle:a,x:cx,z:cz});
  }
  // Weather instrumentation: rotating wind cups and caged obstruction lights on the roof.
  const wind=new THREE.Group();wind.position.set(X-.6,16.04,Z-.29);k.parent.add(wind);
  const wk=new Kit(wind);for(let i=0;i<3;i++){const a=i*TAU/3;wk.beam([0,0,0],[.25*Math.cos(a),0,.25*Math.sin(a)],.014,.014,'#aab4ab',wk.metal,true);wk.ball(.24*Math.cos(a),.014,.24*Math.sin(a),.125,.090,.108,'#718185',wk.metal);}wk.draw();
  k.cyl(X-.60,15.79,Z-.29,.022,.5,'#bbc2bb');
  k.draw();
  const far=new THREE.Mesh(new THREE.CylinderGeometry(1.46,1.56,.32,8),new THREE.MeshStandardMaterial({color:'#748183',roughness:.53,emissive:'#e4b578',emissiveIntensity:.69}));far.position.set(X,12.83,Z);terminalKit.parent.add(far);
  const tar=board.image.getContext('2d');let prev=-10;
  const floorWorld=towerWorldPoint(floor.position.x,floor.position.y,floor.position.z),trackLocal=new THREE.Vector3();
  const clockFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Denver',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  let rawMinute=-1,localMinute=0;
  return (t,flights,camera)=>{
    const distance=camera?.position.distanceTo(floorWorld)??40,near=distance<75;
    interior.visible=distance<87;far.visible=!interior.visible;
    if(!interior.visible)return;
    if(liveClock&&Math.floor(Date.now()/60000)!==rawMinute){
      rawMinute=Math.floor(Date.now()/60000);const [h,m]=clockFormat.format(new Date()).split(':').map(Number);localMinute=h*60+m;
    }
    const currentMinute=liveClock?localMinute:17*60+8+Math.floor(t/60);
    if(clockMinute!==currentMinute){
      const c=clock.image.getContext('2d');clockMinute=currentMinute;c.drawImage(clockBase,0,0);
      c.strokeStyle='#394347';c.lineCap='round';
      for(const [angle,length,width] of [[(currentMinute%720)*TAU/720,33,6],[(currentMinute%60)*TAU/60,52,4]]){
        c.lineWidth=width;c.beginPath();c.moveTo(80,80);c.lineTo(80+length*Math.sin(angle),80-length*Math.cos(angle));c.stroke();
      }
      clock.needsUpdate=true;
    }
    refreshStrips(flights);cabLight.visible=distance<43;wind.rotation.y=t*1.7+.25*Math.sin(.64*t);
    operators.forEach(({head,body,angle,x,z},i)=>{
      const f=flights[i%Math.max(1,flights.length)];if(f?.position)towerDraftPoint(trackLocal,f.position);
      const heading=f?.position?Math.atan2(trackLocal.x-x,trackLocal.z-z):angle;
      const delta=Math.atan2(Math.sin(heading-angle),Math.cos(heading-angle));const glance=.5+.5*Math.sin(t*.23+i*1.8);
      head.rotation.y=Math.max(-.85,Math.min(.85,delta))*glance+.13*Math.sin(t*.7+i);
      head.rotation.x=.12*(1-glance)+.05*Math.sin(t*.81+i);body.rotation.x=.035*Math.sin(t*.46+i);
    });
    if(liveRadar||!near||Math.abs(t-prev)<.35)return;prev=t;
    tar.fillStyle='#112d2b';tar.fillRect(0,0,384,256);tar.strokeStyle='#38605a';tar.lineWidth=1.6;
    for(let j=1;j<=4;j++){tar.beginPath();tar.arc(188,123,j*30,0,TAU);tar.stroke();}
    tar.strokeStyle='#527970';tar.beginPath();tar.moveTo(8,124);tar.lineTo(360,124);tar.moveTo(189,8);tar.lineTo(189,243);tar.stroke();
    const a=t*.71;tar.strokeStyle='#829b74';tar.beginPath();tar.moveTo(189,123);tar.lineTo(189+125*Math.cos(a),123+125*Math.sin(a));tar.stroke();
    tar.fillStyle='#a9c9aa';tar.font='14px monospace';tar.fillText('ASE  /  LOCAL',10,20);
    for(const [i,f] of flights.entries()){const x=190+f.position.x*.62,z=120+f.position.z*.56;tar.fillRect(x-2,z-2,5,5);tar.fillText(String(f.callsign||f.id),x+6,z-4);}
    tar.fillStyle='#b0bfa2';tar.fillText('15  —  33',12,240);board.needsUpdate=true;
  };
}
