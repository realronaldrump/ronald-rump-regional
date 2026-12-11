import * as THREE from 'three';
import { random, TAU, canvasTexture } from './terminal-kit.js';

// Layered walls catch warm interior light while keeping the operational aisles visible in section.
function panelMaterial(variant) {
  const rng=random(812+variant.length);
  const tex=canvasTexture(768,384,(c,w,h)=>{
    const gradient=c.createLinearGradient(0,0,0,h);
    if(variant==='plant'){
      gradient.addColorStop(0,'#838176');gradient.addColorStop(.27,'#a89c78');gradient.addColorStop(.70,'#797d75');gradient.addColorStop(1,'#454e50');
    }else{
      gradient.addColorStop(0,'#5e4939');gradient.addColorStop(.15,'#af713a');gradient.addColorStop(.52,'#dc9f62');gradient.addColorStop(.82,'#9b724f');gradient.addColorStop(1,'#52493e');
    }
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
    for(let i=0;i<2;i++) {
      const x=145+i*420,y=56,r=151;
      const g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,'rgba(255,227,159,.64)');g.addColorStop(1,'rgba(255,192,128,0)');
      c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
    }
    for(let i=0;i<7000;i++){c.fillStyle=rng()<.55?'rgba(23,28,29,.065)':'rgba(241,222,189,.052)';c.fillRect(rng()*w,rng()*h,rng()*8+.5,.95);}
    if(variant==='millwork'){
      for(let x=0;x<w;x+=11){c.fillStyle='rgba(38,33,28,.41)';c.fillRect(x,0,2,h);c.fillStyle='rgba(255,229,180,.19)';c.fillRect(x+4,0,1.3,h);}
    }else{
      for(let x=0;x<w;x+=96){c.fillStyle='rgba(41,44,40,.32)';c.fillRect(x,0,2,h);}
      for(let y=95;y<h;y+=96){c.fillStyle='rgba(43,40,36,.24)';c.fillRect(0,y,w,2);}
    }
    c.fillStyle='rgba(35,36,35,.5)';c.fillRect(0,h*.91,w,h*.09);
  });
  return new THREE.MeshStandardMaterial({map:tex,roughness:.76,emissiveMap:tex,emissive:'#ffdcad',emissiveIntensity:variant==='plant'?.50:.93});
}
export function addRooms(k,signs,m){
  const {steel,sill,bronze,wood,concrete,stone,glass}=m;
  const timber=panelMaterial('millwork'),amber=panelMaterial('plaster'),plant=panelMaterial('plant');
  const box=(...a)=>k.box(...a),beam=(...a)=>k.beam(...a);
  const line=(a,b,d,c)=>beam(a,b,d,d,c,k.metal,true);
  const painted='#9b9a8d',lamp='#ffd397';
  // A warm backing to each public room and its circulation doors.
  for(const [x,w,mat] of [[-28,7.9,timber],[-20.5,6.8,amber],[-13,5.7,timber],[-5.05,6.45,amber],[2.13,5.50,timber],[18.63,5.50,amber],[26.35,7.45,timber]]) {
    box(x,1.35,36.46,w,2.36,.16,'white',mat);
    box(x,.37,36.59,w,.35,.13,'#5a5952',wood);
    box(x,2.54,36.64,w+.10,.18,.58,'#655747',wood);
    box(x,2.45,36.83,w*.72,.039,.055,lamp,k.lit);
    for(const s of [-1,1])box(x+s*(w/2-.05),1.37,36.60,.098,2.49,.35,bronze,k.metal);
  }
  // Protected end stair enclosure, enclosed offices with transoms, shafts and stone spines.
  for(const [x,z,w,d] of [[-31.59,34.47,1.54,4.2],[-9.61,34.93,.55,3.4],[14.02,34.31,.56,2.03],[31.39,34.95,1.49,3.78]]){
    box(x,1.37,z,w,2.38,d,'#bdb8aa',stone);
    box(x,2.59,z,w+.18,.10,d+.16,sill,k.metal);
  }
  // Glazed returns make the circulation corridors legible along the cross-section.
  for(const [x,z,d] of [[-8.95,36.96,2.0],[2.64,36.89,1.45],[17.05,36.84,1.52],[30.97,38.38,3.44]]){
    box(x,1.30,z,.052,2.18,d,'#c8c8b3',glass);
    for(const d1 of [-d/2,d/2])box(x,1.37,z+d1,.077,2.36,.069,steel,k.metal);
    box(x,2.51,z,.095,.102,d,steel,k.metal);
    box(x,.51,z,.080,.055,d,sill,k.metal);
  }
  for(const [x,w] of [[-29.44,4.73],[-22.28,5.40],[-14.96,6.23],[-4.18,5.75],[6.49,3.78],[17.62,4.77],[26.54,6.11]]){
    const front=Math.max(29,m.shellPlan.apronEdge(x-w*.5)+.46,m.shellPlan.apronEdge(x)+.46,m.shellPlan.apronEdge(x+w*.5)+.46);
    box(x,3.69,front,w,1.80,.16,'white',x>0?amber:timber);
    box(x,3.02,front+.13,w,.40,.09,'#756451',wood);
    box(x,4.52,front+.12,w+.08,.12,.27,'#705a43',wood);
    box(x,4.44,front+.22,w*.66,.031,.042,lamp,k.lit);
    for(const sign of [-1,1]){
      box(x+sign*(w/2+.05),3.68,front+.31,.15,1.74,.67,'#a0a39a',stone);
      box(x+sign*(w/2+.05),2.99,front+.70,.24,.33,.28,'#8d8575',concrete);
    }
  }
  // Small returns separate the lounge bays inside the staggered pod line.
  for(const x of [-16.6,25.0]){
    const z=m.shellPlan.apronEdge(x)+1.61;
    box(x,3.65,z,.20,1.73,2.65,'#b8afa0',stone);
    box(x,4.53,z,.27,.08,2.69,'#7d7264',k.metal);
    box(x+.39,3.67,z+1.26,.63,1.54,.04,'#b3baba',glass);
    box(x+.70,3.66,z+1.26,.064,1.60,.08,steel,k.metal);
  }
  // Arrivals back wall and check-in flight information displays above the counters.
  for(const [x,caption] of [[-28.9,'BAG DROP'],[-21.1,'TICKETING'],[-15.0,'CUSTOMER SERVICE']]) {
    box(x,1.70,36.66,2.81,.72,.103,'#1e282d',k.metal);
    signs.add(caption,x,1.86,36.718,2.58,.27,{bg:'#223134',fg:'#e9e3c8'});
    for(let j=0;j<3;j++)box(x-.41,1.66-.087*j,36.723,1.44,.024,.013,'#a7bec1',k.lit);
    box(x+1.02,1.59,36.725,.38,.066,.015,'#efba74',k.lit);
  }
  // Support structure, crosscut partitions, commercial ceiling services and selected lights.
  for(const [x,z] of [[-31.73,39.54],[-10.2,37.5],[5.84,36.62],[16.16,38.1],[31.56,39.17]]) {
    box(x,1.43,z,.31,2.43,.41,'#a29277',wood);
    box(x,.35,z,.43,.31,.52,'#929993',concrete);
    beam([x,.41,z],[x,2.36,z],.045,.045,'#a9a396',k.metal,true);
  }
  for(const [x,w] of [[-24.2,16.14],[-3.76,6.71],[24.1,9.24]]) {
    box(x,2.44,37.70,w,.13,.47,'#625340',wood);
    box(x,2.36,37.84,w-.25,.035,.048,'#f7c381',k.lit);
    for(const dx of [-w*.47,w*.47])box(x+dx,2.55,37.67,.075,.22,.072,steel,k.metal);
  }
  for(const [x,y,z] of [[-21,2.02,37.61],[-3.56,2.1,37.62],[25,1.94,37.63]]){
    for(const d of [-1,1])line([x+d*.88,y+.20,z-.05],[x+d*.88,2.52,z-.05],.032,steel);
  }
  // Roller doors and dispatch cages define the baggage workcells. Keep the central route clear.
  for(const [x,w] of [[-26.2,8.7],[-15.25,8.4],[-3.5,6.8],[7.2,6.22],[25.7,8.81]]){
    box(x,-1.50,36.08,w,3.24,.22,'white',plant);
    box(x,-1.98,36.24,2.06,2.48,.14,'#6e7979',k.metal);
    for(let j=0;j<20;j++)box(x,-3.06+j*.116,36.32,2.0,.031,.022,'#88938d',k.metal);
    box(x,-.72,36.26,2.22,.17,.23,'#5a6466',k.metal);
    box(x+1.35,-1.56,36.23,.18,.38,.10,'#c18d51',k.metal);
    for(const dx of [-w/2+.10,w/2-.10])box(x+dx,-1.53,36.32,.19,3.24,.69,'#969990',concrete);
    box(x+w*.31,-.32,36.18,1.27,.052,.23,'#ffd194',k.lit);
  }
  for(const x of [-31.15,-11.47,5.21,16.8,31.89]) {
    box(x,-1.58,38.2,.26,3.33,3.76,'#a3a49a',concrete);
    for(const y of [-1.11,-1.42,-1.73])box(x,-1.5+y*.04,39.85,.292,.058,.19,'#535d5c',k.metal);
  }
  // Tubular freight cages: mesh panels, rubber wheels and stacked dispatched bags.
  const colors=['#40585c','#8e6752','#45475b','#65726a','#907963'];
  for(const [x,z] of [[-28.4,43.41],[-25.8,43.08],[-11.8,43.30],[-9.4,43.55],[6.4,43.71],[9.2,43.56]]) {
    box(x,-3.02,z,1.89,.10,1.05,'#69787b',k.metal);
    for(const xx of [-.72,.73])for(const zz of [-.39,.39]){
      k.ball(x+xx,-3.16,z+zz,.20,.23,.14,'#3b4243');
      line([x+xx,-2.99,z+zz],[x+xx,-1.73,z+zz],.043,'#89958e');
    }
    for(const zz of [-.40,.40]) {
      line([x-.75,-1.73,z+zz],[x+.75,-1.73,z+zz],.052,'#949a92');
      for(let h=0;h<4;h++)line([x-.72,-2.88+h*.24,z+zz],[x+.73,-2.88+h*.24,z+zz],.017,'#888e89');
    }
    for(let i=0;i<6;i++){
      const xx=x-.51+(i%3)*.52,yy=-2.75+Math.floor(i/3)*.43;
      box(xx,yy,z,.43,.36,.43,colors[(Math.round(Math.abs(x))+i)%5],k.matte,[0,.11*(i-2),.04*(i%2)]);
      box(xx,yy+.19,z,.14,.037,.047,'#353e3e',k.metal);
    }
  }
  for(const x of [-18.2,-2.5,13.5]){
    for(const z of [42.48,43.37])line([x,-3.24,z],[x,-2.72,z],.069,'#c4a157');
    line([x,-2.72,42.48],[x,-2.72,43.37],.069,'#c4a157');
  }
}
export function serviceGallery(k,signs,concrete,stone,snow) {
  const b=(...args)=>k.box(...args),line=(a,b,d,c)=>k.beam(a,b,d,d,c,k.metal,true),rng=random(1915);
  const steel='#687771',bronze='#9f7756',dark='#38464a',bulk='#a5a198',zmin=46.10,zmax=62.75;
  // Raised earth and snow on the shoulder fade into the descending gallery, framing the sectional void.
  for(const [x,w,z,d,h] of [[-30.12,5.39,54.30,16.4,3.31],[-25.38,4.03,56.61,12.06,1.78],[30.47,4.88,54.24,16.28,2.75],[26.80,2.03,56.64,11.87,1.23]]) {
    const top=-4.65+h;
    b(x,top-h*.5,z,w,h,d,bulk,concrete);
    b(x,top+.055,z,w+.06,.115,d+.06,'#c4ced0',snow);
    for(let j=0;j<16;j++)k.ball(x+(rng()-.5)*w,top+.08,z+(rng()-.5)*d,.51+rng()*1.22,.11+rng()*.12,.52+rng()*.71,'#d2dce0',snow);
  }
  // The main service gallery runs across the section on plinths and turns back into the plant room.
  const paths=[
    {z:50.08,y:-3.60,diam:.69,color:'#805745',endX:23.7},
    {z:51.36,y:-3.65,diam:.51,color:'#83908d',endX:21.7},
    {z:52.39,y:-3.73,diam:.40,color:'#586f7c',endX:19.65}
  ];
  function pipe(points,d,c) {
    for(let i=0;i<points.length-1;i++){
      const a=new THREE.Vector3(...points[i]),b=new THREE.Vector3(...points[i+1]),length=a.distanceTo(b),n=Math.max(0,Math.floor(length/3.02));
      line(a.toArray(),b.toArray(),d,c);
      for(let j=1;j<=n;j++){
        const p=a.clone().lerp(b,j/(n+1)),e=b.clone().sub(a).normalize().multiplyScalar(.068);
        line(p.clone().sub(e).toArray(),p.clone().add(e).toArray(),d*1.18,'#6a736f');
      }
      if(i>0)k.ball(a.x,a.y,a.z,d*1.105,d*1.105,d*1.105,c,k.metal);
    }
  }
  for(const {z,y,diam,color,endX} of paths) {
    pipe([[-32,y,z],[endX-.64,y,z],[endX-.19,y,z-.18],[endX,y,z-.61],[endX,y,46.1],[endX,y+.45,45.64],[endX,-2.13,45.64],[endX,-1.82,45.34],[endX,-1.82,43.55]],diam,color);
    for(let x=-24;x<endX-1;x+=5.8){
      b(x,-4.48,z,.92,.34,diam+.45,'#9d9b8f',concrete);
      b(x,-4.14,z,.31,.43,diam+.13,steel,k.metal);
      b(x,-3.91,z,.44,.09,diam+.24,steel,k.metal);
    }
  }
  // Bypasses, handwheels, flanges, stems and check valves.
  const torus=new THREE.TorusGeometry(1,.12,6,17);
  for(const [x,z,d] of [[-16.8,50.08,.69],[-3.8,51.36,.51],[11.2,50.08,.69],[6.51,52.39,.40]]){
    const y=-3.57;
    line([x-.37,y,z],[x+.37,y,z],d*1.39,bronze);
    for(const xx of [x-.42,x+.42]){
      line([xx-.05,y,z],[xx+.05,y,z],d*1.65,steel);
      for(let i=0;i<8;i++){
        const a=i*TAU/8;line([xx-.076,y+Math.cos(a)*d*.71,z+Math.sin(a)*d*.71],[xx+.076,y+Math.cos(a)*d*.71,z+Math.sin(a)*d*.71],.065,dark);
      }
    }
    k.cyl(x,y+.45,z,.074,.61,steel);
    k.emit(torus,k.metal,x,y+.81,z,.33,.33,.33,'#a7644b',[Math.PI*.5,0,0]);
    for(let a=0;a<TAU;a+=TAU/3)line([x,y+.81,z],[x+.31*Math.cos(a),y+.81,z+.31*Math.sin(a)],.038,'#9e6952');
  }
  // Cast cable trough and four continuous armored feeders seen entering the island's cross-section.
  for(const s of [0,1]){
    const z=55.20+s*.91;
    b(0,-4.35,z,47,.52,.19,'#a19f93',concrete);
  }
  for(let i=0;i<4;i++)pipe([[-24.28,-4.31,55.42+i*.141],[14.66+i*.20,-4.31,55.42+i*.141],[15.33+i*.20,-4.31,56.06+i*.141],[15.33+i*.20,-4.31,62.64]],.10,i===0?'#9f775b':'#4e5859');
  for(let x=-22;x<22;x+=4.4){
    b(x,-4.04,55.66,1.02,.095,1.26,'#89918b',k.metal);
    for(let j=0;j<7;j++)b(x-.42+j*.14,-3.982,55.65,.045,.016,1.04,'#4d5c5e',k.metal);
  }
  // A sectional concrete pump chamber occupies the east bay; exposed motors are coupled to the mains.
  b(10.04,-4.50,59.14,8.71,.27,5.33,'#a2a298',concrete);
  b(10.08,-3.62,56.74,8.73,1.85,.29,'#959b95',concrete);
  b(14.26,-3.64,59.06,.30,1.86,4.80,'#989d95',concrete);
  for(const [x,hue] of [[7.36,'#6a7d72'],[10.57,'#747d86']]){
    b(x,-4.24,59.09,1.61,.38,2.45,bulk,concrete);
    line([x,-3.66,58.59],[x,-3.66,60.13],.72,hue);
    for(let i=0;i<8;i++)line([x,-3.66,58.63+i*.175],[x,-3.66,58.68+i*.175],.79,steel);
    k.ball(x,-3.63,58.11,.82,.92,.77,'#83988e',k.metal);
    pipe([[x,-3.62,58.06],[x,-3.62,57.55],[x,-3.28,57.19],[x,-2.95,57.19],[x,-2.95,56.6]],.24,'#9c8065');
    b(x+.42,-3.57,59.21,.36,.33,.41,hue,k.metal);
  }
  for(const [x,z] of [[-15.4,59.43],[-5.22,57.97],[1.74,60.15],[22.28,59.61]]){
    k.cyl(x,-4.531,z,1.05,.22,'#91958b',concrete);k.cyl(x,-4.403,z,.84,.038,'#4a5757',k.metal);
    k.cyl(x,-4.377,z,.72,.027,'#667069',k.metal);
    for(let j=-3;j<=3;j++){
      const zz=j*.17,w=2*Math.sqrt(.63*.63-zz*zz);b(x,-4.357,z+zz,w,.018,.035,'#414c4c',k.metal);
    }
  }
  // Reinforced saddles, steel guide rails and manifold junction chamber at the trench edge.
  for(let x=-20;x<22;x+=6.6) {
    b(x,-4.43,57.61,.67,.39,4.30,'#9b9c94',concrete);
    b(x,-4.49,61.3,.62,.27,2.81,'#91928c',concrete);
    for(const z of [56.02,59.14])k.cyl(x,-4.1,z,.060,.36,steel);
  }
  for(const [x,z,r] of [[-21.02,59.0,.28],[-19.98,59.0,.19],[-19.14,59.0,.13]]){
    pipe([[x,-4.10,53.34],[x,-4.10,62.64]],r*2,steel);
    line([x,-4.10,62.64],[x,-4.10,62.69],r*1.60,'#303a3b');
  }
  // Maintenance lamps, their protective cages and galvanized escape ladders.
  for(const x of [-26.97,26.07]){
    for(const z of [47.22,50.30,53.40,56.5,59.58,62.34]){
      b(x,-2.82,z,.055,1.03,.06,steel,k.metal);
      b(x,-2.27,z,.31,.15,.20,'#525c5c',k.metal);
      b(x,-2.36,z,.25,.065,.16,'#ffce91',k.lit);
    }
    line([x,-2.33,47.23],[x,-2.33,62.3],.057,'#959e9b');
  }
  for(const x of [-27.12,-26.57])line([x,-4.52,48.56],[x,-.94,48.56],.071,steel);
  for(let y=-4.31;y<-.93;y+=.37)line([-27.12,y,48.56],[-26.57,y,48.56],.052,steel);
  for(const [x,z] of [[-21.63,47.15],[2.8,48.1],[19.3,47.44]]) {
    b(x,-3.68,z,1.18,1.63,.54,'#737e79',k.metal);
    b(x,-3.30,z+.28,.75,.38,.035,'#4e5b5d',k.metal);
    b(x,-3.30,z+.30,.52,.14,.018,'#9ab8ad',k.lit);
    k.cyl(x,-4.47,z,.64,.17,'#a0a49a',concrete);
  }
}


export function addBaggageClaim(k,signs) {
  const cx=25.66,cz=40.55,h=.54,y=.17,straight=2.28,r=.71;
  const pts=(radius)=>{
    const out=[];
    for(let i=0;i<=22;i++){const a=-Math.PI/2+i*Math.PI/22;out.push([cx+straight+Math.cos(a)*radius,cz+Math.sin(a)*radius]);}
    for(let i=0;i<=22;i++){const a=Math.PI/2+i*Math.PI/22;out.push([cx-straight+Math.cos(a)*radius,cz+Math.sin(a)*radius]);}
    return out;
  };
  const outside=pts(r+.23),edge=pts(r+.17),inset=pts(r-.24),pos=[],ind=[],cols=[];
  const face=(a,b,c,d,shade)=>{
    const off=pos.length/3,co=new THREE.Color(shade);
    pos.push(...a,...b,...c,...d);ind.push(off,off+1,off+2,off,off+2,off+3);
    for(let i=0;i<4;i++)cols.push(co.r,co.g,co.b);
  };
  for(let i=0;i<outside.length;i++){
    const j=(i+1)%outside.length,at=(arr,i,y)=>[arr[i][0],y,arr[i][1]];
    face(at(outside,i,y),at(outside,i,h),at(outside,j,h),at(outside,j,y),'#85918c');
    face(at(edge,i,h+.026),at(edge,j,h+.026),at(outside,j,h),at(outside,i,h),'#b4bcb5');
    face(at(inset,i,h+.086),at(inset,j,h+.086),at(edge,j,h+.025),at(edge,i,h+.025),i%2?'#434c4e':'#4b5454');
    face(at(inset,i,h+.085),[cx,h+.085,cz],at(inset,j,h+.085),at(inset,j,h+.085),'#747770');
    if(i%2===0)k.beam(at(edge,i,h+.032),at(inset,i,h+.09),.016,.018,'#727a77',k.metal,true);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));g.setIndex(ind);g.computeVertexNormals();
  k.parent.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,metalness:.42,roughness:.47,side:THREE.DoubleSide})));
  k.box(cx+1.18,1.12,cz-.41,1.85,1.08,.62,'#7f8882',k.metal);
  k.box(cx+1.18,.91,cz-.75,1.47,.32,.09,'#344044');
  for(let j=0;j<13;j++)k.box(cx+.51+j*.110,.90,cz-.808,.073,.29,.027,'#586160');
  signs.add('BAGGAGE  01',cx+1.18,1.43,cz-.086,1.39,.27,{bg:'#344142',fg:'#f2d79e'});
}
