import * as THREE from 'three';
import { Kit, signFactory, random, TAU } from './terminal-kit.js';

function fitOut(root,m) {
  const k=new Kit(root),labels=signFactory(k),rnd=random(61323);
  const box=(...a)=>k.box(...a),line=(a,b,d,c)=>k.beam(a,b,d,d,c,k.metal,true);
  const bright='#dfc7a2',dark='#354247',strip='#bfab7b',metal='#909c99';
  // Counter devices include an angled LCD, boarding-pass printer, scale display, keyboard and work surface.
  for(let i=0;i<8;i++){
    const x=-28.8+i*2.42;
    const box=(x,y,z,w,h,d,...rest)=>k.box(x,.17+(y-.17)*.64,z,w,h*.64,d,...rest);
    box(x-.42,.988,38.15,.26,.12,.19,'#374449',k.metal);
    box(x-.43,1.055,38.17,.15,.015,.10,'#e0dfc9');
    box(x+.15,.987,38.45,.39,.019,.155,dark,k.metal);
    for(let row=0;row<3;row++)for(let key=0;key<10;key++)box(x-.005+key*.035,.999,38.394+row*.041,.026,.005,.027,'#a0aaa4');
    box(x+.61,.982,38.42,.035,.12,.048,metal,k.metal);
    box(x+.61,1.06,38.42,.21,.09,.047,dark,k.metal);
    labels.add((36+i%4)+' lb',x+.61,.740,38.447,.175,.046,{bg:'#283d38',fg:'#b4e0b8'});
    labels.add('CHECK IN',x,.832,38.190,.284,.060,{bg:'#284047',fg:'#b5d3cd'});
    for(let r=0;r<3;r++)box(x-.01,1.153-r*.025,38.193,.21-r*.038,.005,.003,'#a5c2bf',k.lit);
    for(let j=0;j<4;j++)box(x+.69+j*.18,.553,38.71,.091,.024,.036,j%2?'#cba866':'#4a5050',k.metal);
  }
  // Scanner service panels carry access screws, heat vents, labels and a protected emergency stop.
  for(const z of [37.95,40.25]){
    const bz=z-.53;
    for(let i=0;i<4;i++){
      const y=.586+i*.020;
      box(-5.07,y,bz,.45,.015,.38,'#99a8a3');
      for(const side of [-1,1])box(-5.07+side*.217,y+.017,bz,.017,.032,.38,'#8c9998');
      box(-5.07,y+.015,bz+.179,.43,.032,.019,'#8d9b97');
    }
    box(-3.64,.642,bz-.54,.82,.065,.32,'#737d7b',k.metal);
    box(-3.65,.75,bz-.55,.046,.20,.062,metal,k.metal);
    box(-3.65,.88,bz-.52,.38,.24,.047,dark,k.metal);
    labels.add('SCAN   028',-3.65,.952,bz-.490,.33,.067,{bg:'#18343f',fg:'#9dc6c4'});
    for(let i=0;i<7;i++)box(-3.785+i*.044,.859+Math.sin(i*1.3)*.036,bz-.490,.035,.033,.007,i%3?'#dea664':'#759fa8',k.lit);
    box(-3.60,.751,bz+.350,1.015,.244,.017,'#9aa9a8',k.metal);
    for(let j=0;j<8;j++)box(-3.93,.674+j*.018,bz+.362,.163,.007,.007,'#4c6161',k.metal);
    for(const x of [-4.074,-3.134])for(const y of [.657,.844])
      k.ball(x,y,bz+.364,.017,.017,.009,'#d4dad3',k.metal);
    labels.add('X R A Y   /   0 2',-3.60,.809,bz+.365,.368,.070,{bg:'#4e6565',fg:'#e8eaDE'});
    labels.add('INSPECTION',-3.60,.721,bz+.365,.359,.049,{bg:'#a2a797',fg:'#384448'});
    box(-3.23,.755,bz+.371,.060,.069,.020,'#ddbd68',k.metal);k.ball(-3.23,.757,bz+.389,.038,.038,.030,'#a64e38',k.metal);
    for(let j=0;j<5;j++)box(-2.47,.38+j*.08,z+.209,.046,.015,.014,'#617575',k.metal);
    box(-2.50,.94,z+.819,.106,.099,.013,'#526463',k.metal);
    box(-2.50,.952,z+.828,.056,.025,.008,'#a6c89c',k.lit);
  }
  // Plate joints, fixture fastenings, polished nosings, tactile studs and painted queue marks.
  for(const [y,z] of [[.17,42.39],[2.76,37.46],[-3.28,45.95]]){
    for(let x=-32.1;x<32.6;x+=1.04){
      k.cyl(x,y+.007,z-.10,.021,.015,'#717d7a');
      if(Math.round(x)%4===0)box(x,y+.011,z-.27,.026,.017,.48,'#8b887d');
    }
  }
  for(const x of [-21,4,29]){
    for(let i=0;i<9;i++)for(let j=0;j<3;j++)k.cyl(x-.52+i*.13,.196,26.40+.13*j,.025,.021,'#bdab7d');
    for(const side of [-1,1]){
      box(x+side*.86,1.88,26.34,.17,.26,.076,dark,k.metal);
      box(x+side*.86,1.92,26.385,.113,.075,.019,'#a3c5b1',k.lit);
    }
  }
  for(const [x,z] of [[-27.2,41.24],[-22.35,41.24],[-17.60,41.24],[-5.47,38.47],[-5.47,40.76],[7.1,38.05]]) {
    box(x,.189,z,.82,.011,.049,strip);
    for(const sign of [-1,1])box(x+sign*.11,.189,z+.15,.25,.012,.055,strip,k.matte,[0,sign*.55,0]);
  }
  // Mezzanine retail and operational furnishing.
  for(const [x,z] of [[-29.7,30.86],[-7.3,30.63],[11.55,30.81],[29.3,31.4]]) {
    box(x,3.04,z,.97,.54,.40,'#886749',m.wood);
    for(const h of [2.88,3.09,3.29])box(x,h,z+.209,.88,.025,.07,'#b1a38c',k.metal);
    for(let j=0;j<7;j++)for(let row=0;row<2;row++)
      box(x-.36+j*.115,2.975+row*.20,z+.201,.077,.152,.04,['#555f64','#9c785f','#aba48c','#6a7b70'][(j+row)%4],k.matte,[0,0,(j%3-1)*.11]);
  }
  // Foundation form-ties and aggregate, including exposed strands and a row of anchor bolts.
  for(const [y,z] of [[2.59,37.516],[.007,42.416],[-3.40,45.997],[-4.59,45.967]]){
    for(let x=-32.5;x<32.6;x+=.24+rnd()*.37){
      const s=.014+rnd()*.027;
      k.box(x,y+(rnd()-.5)*.13,z,s*1.4,s*.77,s*.43,rnd()<.48?'#858b88':'#b7b7a9',k.matte,[0,0,rnd()*2]);
    }
  }
  for(let x=-30;x<31.5;x+=3.77){
    line([x,-3.40,45.93],[x+.017,-3.395,46.06],.031,'#8f7964');
    line([x+.16,-3.41,45.93],[x+.15,-3.40,46.05],.026,'#8a7560');
    k.cyl(x,-3.256,45.70,.033,.045,metal);
  }
  for(let x=-27.2;x<27;x+=8.54){
    box(x,-.68,36.295,.77,.37,.064,dark,k.metal);
    for(let j=0;j<6;j++)box(x,-.805+j*.055,36.335,.7,.017,.025,metal,k.metal);
    box(x-.38,-.76,36.34,.025,.035,.01,'#bec3b9');
  }
  for(const [x,z,label] of [[-19.2,40.78,'BAG 01'],[-4.3,40.78,'BAG 02'],[14.3,37.1,'TRANSFER']]){
    box(x,-2.71,z+.53,.64,.24,.07,'#616960',k.metal);
    labels.add(label,x,-2.705,z+.573,.59,.14,{bg:'#5a5745',fg:'#e9d495'});
  }
  for(const [x,z,label] of [[-21.63,47.15,'MAIN  A'],[2.8,48.1,'PUMP  B'],[19.3,47.44,'FEED  C']]){
    labels.add(label,x,-3.65,z+.283,.67,.15,{bg:'#45514d',fg:'#cfceb3'});
    for(let k1=0;k1<5;k1++)box(x-.30+k1*.15,-3.88,z+.284,.066,.066,.012,k1<3?'#9fb08c':'#b69368',k.metal);
  }
  // Directional wayfinding mounted on real posts within the room.
  for(const [x,y,z,label,w] of [[-25.64,2.13,36.585,'01–04   BAG DROP',2.6],[20.31,1.94,36.57,'BAGGAGE CLAIM   →',2.58],[7.98,2.12,38.18,'GATES   A1–A3   ↑',1.72]]) {
    box(x,y,z,w,.37,.094,dark,k.metal);
    labels.add(label,x,y,z+.055,w-.07,.29,{bg:'#314041',fg:'#f0d5a1'});
    if(x===7.98)box(x-.78,1.18,z,.075,1.87,.075,metal,k.metal);
  }
  labels.draw();k.draw();return root;
}
export function closeInspection(terminal,materials){
  let close=null;const lanterns=[];
  return {update(camera,distance) {
    if(distance<53&&!close){
      close=new THREE.Group();close.name='Terminal close inspection';
      fitOut(close,materials);
      for(let i=0;i<2;i++){const light=new THREE.PointLight('#ffd29b',9,10,2);lanterns.push(light);close.add(light);}
      terminal.add(close);
    }
    if(close) {
      close.visible=distance<59;
      if(close.visible&&camera){
        const aim=new THREE.Vector3();camera.getWorldDirection(aim);
        const reach=Math.max(0,Math.min(30,(39-camera.position.z)/(aim.z||1)));
        const projected=Math.max(-30,Math.min(30,camera.position.x+aim.x*reach));
        const bay=Math.floor((projected+30)/6),alpha=(projected+30)/6-bay;
        const level=camera.position.y<.0?-.39:camera.position.y>5.5?4.73:2.46;
        lanterns.forEach((l,i)=>{
          l.position.set(-30+(bay+i)*6,level,level<0?41.5:level>4?34.6:38.88);
          l.intensity=14*Math.pow(i?alpha:1-alpha,.72)*THREE.MathUtils.clamp((59-distance)/12,0,1);
        });
      }
    }
  }};
}
