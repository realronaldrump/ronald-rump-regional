import * as THREE from 'three';
import {mountMiniatureTower,miniatureTowerSite,cabDeckTop,cabDeckBase} from './miniature-tower-frame.js';
import {createTerminalShell,terminalShellPlan} from './terminal-shell.js';
import {aspenPorticos} from './terminal-aspen-frontage.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Kit, TAU, textureMat, floorMaterial, signFactory, random } from './terminal-kit.js';
import { createTravelers } from './terminal-people.js';
import { addRooms, serviceGallery, addBaggageClaim } from './terminal-section.js';
import {fitCab} from './terminal-cab.js';
import {buildArchitecture,terminalSystems} from './terminal-architecture.js';
import {checkLanes,sortationPlant} from './terminal-sortation.js';
import { closeInspection } from './terminal-detail.js';

export function createTerminal(scene,{radarTexture,liveClock=false,terminalFootprint,lights}={}) {
  const terminal = new THREE.Group();
  terminal.name='Aspen/Pitkin County Airport passenger terminal';
  scene.add(terminal);
  const shellPlan=terminalShellPlan(terminalFootprint);
  const k = new Kit(terminal), signs=signFactory(k), rng=random(175461);
  const wood=textureMat('wood'), stone=textureMat('stone'), concrete=textureMat('concrete'), snow=textureMat('snow');
  const steel='#42505a',sill='#b1aaa0',beam='#af885d',bronze='#7d6657',trim='#273138',amber='#ffda94';
  const glass = new THREE.MeshStandardMaterial({color:'#859fa3',metalness:.31,roughness:.19,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide});
  const golden=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.75,emissive:'#dc8d44',emissiveIntensity:.31});
  const glassWarm=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.28,metalness:.17,emissive:'#f2a45c',emissiveIntensity:.52});
  const blueFloor=floorMaterial(66,20,true),mainFloor=floorMaterial(66,17);
  const box=(...a)=>k.box(...a);
  const line=(a,b,d,c,m=k.metal)=>k.beam(a,b,d,d,c,m,true);
  const slabSides=k.cube.clone();
  // The slab sides and terrazzo share a true edge. Omit the concrete top face to preserve distant depth precision.
  const sourceIndex=slabSides.index.array;
  slabSides.setIndex(Array.from(sourceIndex).filter((_,i)=>i<12||i>=18));slabSides.clearGroups();
  function slab(x,z,w,d,y,mat,slots=[]){
    const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2;
    const apertures=slots.length?[...slots.map(v=>[v-.48,v+.48,35.48,37.92]),[21.78,22.62,27.54,30.31],[24.08,24.92,27.47,30.5],[26.41,28.15,38.9,40.05]]:[];
    const xs=[...new Set([x0,...apertures.flatMap(a=>a.slice(0,2)),x1])].sort((a,b)=>a-b);
    const zs=[...new Set([z0,...apertures.flatMap(a=>a.slice(2)),z1])].sort((a,b)=>a-b);
    const positions=[],uv=[],indices=[];
    for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
      const a=xs[i-1],b=xs[i],c=zs[j-1],e=zs[j],cx=(a+b)/2,cz=(c+e)/2;
      if(apertures.some(([l,r,n,s])=>cx>l&&cx<r&&cz>n&&cz<s))continue;
      k.emit(slabSides,concrete,cx,y-.13,cz,b-a,.26,e-c,'#afb4b2');
      const n=positions.length/3;
      positions.push(a,y,c,a,y,e,b,y,e,b,y,c);
      uv.push((a-x0)/w,1-(c-z0)/d,(a-x0)/w,1-(e-z0)/d,(b-x0)/w,1-(e-z0)/d,(b-x0)/w,1-(c-z0)/d);
      indices.push(n,n+1,n+2,n,n+2,n+3);
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
    const o=new THREE.Mesh(g,mat);o.receiveShadow=true;terminal.add(o);
  }
  function rail(x1,x2,z,y) {
    line([x1,y+.48,z],[x2,y+.48,z],.044,sill);
    line([x1,y+.25,z],[x2,y+.25,z],.021,steel);
    for(let x=x1;x<x2+.02;x+=1.22) k.cyl(x,y+.24,z,.029,.48,steel);
  }
  function lamp(x,y,z,length=1.45,front=false) {
    box(x,y+.023,z,length+.05,.072,.12,trim,k.metal);
    box(x,y-.016,z+(front?.05:0),length,.035,.10,'#ffe1aa',k.lit);
  }
  // The slabs recede into the building in section, leaving a lit interior strip on each floor.
  slab(0,36,65.85,19.93,-4.48,blueFloor);
  slab(0,36,65.88,19.95,-3.28,blueFloor);
  slab(0,34.22,65.84,16.38,.17,mainFloor,checkLanes);
  // The apron side of the lounge gallery steps with the solar pods. Along
  // the opened landside section the floor carries the continuous lounge aisle.
  const galleryPos=[],galleryUV=[],galleryIndex=[];
  const stations=[-32.90,...shellPlan.outline.map(p=>p[0]).filter(x=>x>-32.90&&x<32.90),32.90].sort((a,b)=>a-b);
  for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i];if(b-a<.001)continue;
    const za=Math.min(37.10,shellPlan.apronEdge(a+.00001)),zb=Math.min(37.10,shellPlan.apronEdge(b-.00001)),end=37.51;
    const n=galleryPos.length/3;
    for(const [x,z] of [[a,za],[a,end],[b,end],[b,zb]]){
      galleryPos.push(x,2.76,z);galleryUV.push((x+33)/66,1-(z-26.025)/11.49);
    }
    galleryIndex.push(n,n+1,n+2,n,n+2,n+3);
    k.beam([a,2.665,za],[b,2.665,zb],.14,.19,'#aba99d',concrete);
    box((a+b)/2,2.665,end,b-a,.19,.12,'#aba99d',concrete);
  }
  const gallery=new THREE.BufferGeometry();gallery.setAttribute('position',new THREE.Float32BufferAttribute(galleryPos,3));
  gallery.setAttribute('uv',new THREE.Float32BufferAttribute(galleryUV,2));gallery.setIndex(galleryIndex);gallery.computeVertexNormals();
  const galleryFloor=new THREE.Mesh(gallery,mainFloor);galleryFloor.receiveShadow=true;terminal.add(galleryFloor);
  for(const x of [-32.72,32.72]) {
    box(x,-2.18,36,.45,4.58,19.95,'#ced1cb',concrete);
    box(x,-1.64,42.5,.46,3.08,6.8,'#c6c4b4',concrete);
  }
  // Under-slab services, battered concrete piers and exposed conduit racks.
  for(let x=-30;x<32;x+=6.5) {
    box(x,-3.95,45.55,.55,1.15,.65,'#afb0a9',concrete);
    box(x,-4.38,45.53,1.16,.21,1.06,'#c6c4ba',concrete);
    box(x,-3.91,43.22,.1,.55,1.52,steel,k.metal);
    box(x,-4.17,43.2,.14,.1,1.62,sill,k.metal);
  }
  for(const [z,r,hue] of [[42.55,.21,'#87523f'],[43.25,.14,'#8a9b9b'],[43.83,.095,'#505f70'],[44.12,.07,'#c1a58b'],[44.48,.055,'#485359']]) {
    line([-32.48,-3.96,z],[32.47,-3.96,z],r*2,hue);
    for(let x=-30.7;x<33;x+=5.25)line([x,-3.96,z],[x+.12,-3.96,z],r*2.38,'#686d6c');
  }
  for(const [lo,hi] of [[-32.74,29.02],[29.98,30.19],[31.20,32.74]])box((lo+hi)/2,-1.57,33.68,hi-lo,3.23,.26,'#a8a59a',concrete);
  for(let x=-31.6;x<32;x+=3.16) {
    box(x,-1.75,33.87,.16,3.1,.12,'#747b77',k.metal);
    if(rng()<.46)box(x+.6,-1.77,33.90,.85,2.03,.13,'#536265',k.metal);
    lamp(x+.7,-.33,34.05,1.38,true);
  }
  // Narrow amber recesses light the floor plates without adding a light per fixture.
  for(let x=-32;x<31;x+=4.6) {
    box(x+1.76,.016,42.37,3.50,.043,.05,'#daa56d',k.lit);
    box(x+1.76,2.61,37.49,3.0,.042,.052,'#e7b575',k.lit);
  }
  for(const x of [-31.9,-22,-10.7,.3,11.4,22.5,31.9]){
    for(const z of [shellPlan.apronEdge(x)+.20,34.5]){
      if(z<shellPlan.apronEdge(x)||z>37.2)continue;
      box(x,2.43,z,.24,4.52,.28,beam,wood);
      box(x,.29,z,.35,.35,.39,'#7c817f',k.metal);
    }
    box(x,-1.55,37.2,.45,3.20,.48,'#c1c1b8',concrete);
    box(x,-3.12,37.2,.72,.3,.74,'#b8b9ae',concrete);
  }
  // The gallery, public hall, sortation belt and service trench each have
  // distinct work lighting. Recess the fixtures just inside the open section.
  for(let x=-30;x<=30;x+=5){
    const warm=x<15?'#ffc371':'#c2e5ff';
    box(x,-.255,41.7,2.32,.09,.26,steel,k.metal);
    box(x,-.315,41.7,2.18,.045,.19,warm,k.lit);
    for(const d of [-.97,.97])k.cyl(x+d,-.138,41.7,.022,.24,sill);
    lights.lens(x,-.36,41.7,warm,1.82,.6);
    lights.spill(x,-3.248,41.93,6.95,7.21,warm,.23);
    lights.lens(x,2.53,37.57,'#ffbd68',2.2,.84);
    lights.spill(x,.181,39.69,7.61,5.16,'#ffb852',.28);
    lights.spill(x,2.78,35.09,6.9,4.75,'#ffd083',.26);
    if(Math.abs(x-4)>1.9){
      box(x,2.27,25.68,1.22,.056,.14,'#ffdc91',k.lit);
      lights.lens(x,2.23,25.55,'#ffbb66',1.53,.98);
      lights.spill(x,.117,24.84,7.22,5.9,'#ffc275',.29);
    }
  }
  for(const x of [-26.97,26.07])for(const z of [47.22,50.30,53.40,56.5,59.58,62.34]){
    lights.lens(x,-2.39,z,'#ffad58',1.75,.71);
    lights.spill(x,-4.58,z,4.91,5.14,'#ffaf62',.21);
  }
  // Glazed boarding leaves stay on the operational paths below the verandas.
  const gateDoors=new THREE.InstancedMesh(new THREE.BoxGeometry(.71,2.06,.055),glass,6),doorPose=new THREE.Object3D();
  gateDoors.name='Automatic airside boarding doors';gateDoors.frustumCulled=false;terminal.add(gateDoors);
  for(const [gate,x] of [['A1',-21],['A2',4],['A3',29]]) {
    for(const side of [-1,1])box(x+side*.76,1.34,26.16,.083,2.35,.20,trim,k.metal);
    box(x,2.36,26.16,1.56,.15,.20,trim,k.metal);
    box(x,2.43,26.05,1.57,.33,.17,trim);
    signs.add(gate,x,2.43,25.954,1.44,.27,{reverse:true});

    box(x,.10,25.73,2.10,.16,.59,'#b9bbb4',concrete);
  }
  createTerminalShell(k,shellPlan,{wood,stone},signs);
  function chair(x,y,z,reverse=false,shade='#554e48') {
    const face=reverse?-1:1;
    box(x,y+.22,z,.41,.084,.42,shade,k.matte);
    box(x,y+.42,z-face*.17,.41,.38,.077,shade,k.matte,[-.08*face,0,0]);
    box(x,y+.095,z,.065,.18,.25,sill,k.metal);
    for(const side of [-1,1]){
      box(x+side*.205,y+.32,z,.035,.045,.27,steel,k.metal);
      box(x+side*.20,y+.263,z-.04,.035,.10,.046,steel,k.metal);
    }
  }
  const seated=[];
  for(const [start,end] of [[-30,-18],[-10.1,1.3],[10.3,26.6]]){
    for(let x=start;x<end;x+=3.36){
      const nearest=Math.max(31.98,...[-.62,.65,2.15].map(dx=>shellPlan.apronEdge(x+dx)+1.24));
      for(const [z,rev] of [[nearest+.72,false],[nearest,true]]){
        box(x+.66,2.89,z,2.66,.075,.13,sill,k.metal);
        for(let i=0;i<5;i++){
          chair(x+i*.51-.36,2.76,z,rev,i===4?'#615e54':'#384952');
          if(rng()<.26)seated.push({x:x+i*.51-.36,z,y:2.97,r:rev?Math.PI:0});
        }
      }
    }
  }
  // Retail kiosk, lounge desks, glazed balcony barriers and departures boards.
  for(const [gate,x] of [['A1',-21],['A2',4],['A3',29]]){
    const front=shellPlan.apronEdge(x)+.69;
    box(x,3.12,front,1.91,.70,1.03,'#a37d58',wood);
    box(x,3.51,front-.03,2.06,.11,1.12,'#a4a6a0');
    box(x+.46,3.69,front-.08,.43,.31,.047,trim);
    box(x,4.05,front-.53,1.16,.58,.17,trim,k.metal);
    signs.add(gate,x,4.06,front-.437,1.03,.46);
  }
  for(const [a,b] of [[-27.1,-11.2],[-9.8,8.7],[10,12.7],[14.0,27.1]])rail(a,b,37.24,2.76);
  for(let x=-31.1;x<31;x+=3.8) {
    if(Math.abs(x-13.35)<2.44||Math.abs(x)>26.2)continue;
    box(x,2.99,37.23,3.63,.41,.027,'#d1d6d3',glass);
  }
  box(7.25,3.32,31.55,3.6,1.07,1.6,'#8f6242',wood);
  box(7.25,3.91,31.55,3.81,.12,1.77,'#bcb5a8');
  signs.add('COFFEE',7.25,3.52,32.364,1.78,.35);
  for(let i=0;i<9;i++)k.cyl(5.82+.17*i,4.05,31.38,.052,.17,'#d8d2bb');
  // The open stair and its stringers connect check-in and the balcony.
  function stairs(x0,z,dir=1) {
    const n=18,run=4.45,rise=2.59;
    for(let i=0;i<n;i++){
      const h=.17+(i+1)/n*rise;
      box(x0+(i+.5)/n*run*dir,h-.069,z,run/n+.015,.13,1.20,'#bbb5a6');
      box(x0+(i+.05)/n*run*dir,h-.021,z,.030,.054,1.21,'#cab897',k.metal);
    }
    for(const s of [-.57,.57]) {
      k.beam([x0,.05,z+s],[x0+dir*run,2.63,z+s],.118,.078,steel,k.metal);
      line([x0,.70,z+s],[x0+dir*run,3.29,z+s],.049,steel);
      for(let i=0;i<=5;i++)k.cyl(x0+dir*run*i/5,.37+rise*i/5,z+s,.023,.67,steel);
    }
    box(x0+dir*(run+.49),2.68,z,1.0,.17,1.28,'#c3bba7');
  }
  stairs(8.42,38.10);box(13.35,2.67,37.45,1.19,.18,1.8,'#bcb9ab');
  // Check-in hall: back-lit stone counter, touch screens and continuous bag belt into the sorter.
  for(let i=0;i<8;i++){
    const x=-28.8+i*2.42;
    const box=(x,y,z,w,h,d,...rest)=>k.box(x,.17+(y-.17)*.64,z,w,h*.64,d,...rest);
    box(x,.54,38.25,1.53,.74,.78,'#b79069',wood);
    box(x,.93,38.24,1.65,.085,.90,'#c9c4b6');
    box(x,.40,38.65,1.31,.09,.026,'#ffcd82',k.lit);
    box(x,.99,38.14,.07,.17,.063,steel);
    box(x,1.16,38.14,.40,.285,.061,trim,k.metal,[-.15,0,0]);
    box(x,1.17,38.175,.32,.205,.013,'#a6c9ca',k.lit,[-.15,0,0]);
    box(x+.96,.36,38.15,.63,.35,1.38,'#384344',k.metal);
    for(let j=0;j<8;j++)box(x+.96,.544,37.61+.15*j,.60,.02,.065,'#7a7770',k.metal);
    box(x,1.51,37.43,.07,.45,.075,bronze,k.metal);
    signs.add(String(i+1).padStart(2,'0'),x,1.20,37.50,.48,.22);
  }
  for(const z of [39.4,40.6]) {
    for(let i=0;i<9;i++) {
      const x=-29.1+i*1.92;
      k.cyl(x,.21,z,.103,.075,steel);k.cyl(x,.38,z,.023,.40,sill);
      if(i<8&&i%4!==3)box(x+.95,.56,z,1.88,.045,.03,'#394c52');
    }
  }
  signs.add('CHECK-IN',-21,2.02,37.61,4.1,.56);
  // Tapered housings straddle the real conveyor tunnel; the end curtains hang above rotating-length rollers.
  const casing=new RoundedBoxGeometry(1,1,1,2,.058),cabinet=textureMat('metal');
  for(const z of [37.95,40.25]) {
    const bz=z-.53;
    const rbox=(x,y,z,w,h,d,c,mat=cabinet)=>k.emit(casing,mat,x,y,z,w,h,d,c);
    box(-3.57,.46,bz,4.06,.136,.51,'#657377',k.metal);
    for(const side of [-1,1])box(-3.57,.505,bz+side*.275,4.13,.069,.033,'#9da5a0',k.metal);
    for(let j=0;j<38;j++)line([-5.52+j*.106,.522,bz-.244],[-5.52+j*.106,.522,bz+.244],.092,'#929d9e');
    for(const x of [-5.30,-4.34,-2.73,-1.79])for(const side of [-1,1]){
      box(x,.335,bz+side*.217,.051,.34,.052,'#768184',k.metal);
      k.cyl(x,.193,bz+side*.217,.047,.046,'#4a5556',k.metal);
    }
    rbox(-3.62,.383,bz,1.20,.409,.69,'#c0c8c8');
    rbox(-3.62,1.008,bz,1.19,.150,.68,'#c7cfcc');
    for(const side of [-1,1]){
      rbox(-3.62,.761,bz+side*.301,1.19,.389,.083,'#9dadaa');
      box(-3.62,.911,bz+side*.344,.99,.017,.008,'#6d797a',k.metal);
      box(-3.62,.568,bz+side*.342,1.06,.036,.009,'#4a626b',k.metal);
    }
    for(const side of [-1,1]){
      for(let n=0;n<9;n++)box(-3.62+side*.577,.839,bz-.25+n*.061,.028,.206,.055,'#343f41',k.matte,[0,0,-side*.035]);
      box(-3.62+side*.596,.931,bz,.037,.053,.56,'#697276',k.metal);
    }
    for(const side of [-1,1]){
      rbox(-2.50,.594,z+.51+side*.270,.201,.838,.060,'#aab5b0');
      box(-2.5,.20,z+.51+side*.27,.23,.045,.116,'#4d5b5d',k.metal);
    }
    rbox(-2.5,1.044,z+.51,.208,.097,.605,'#c8cebd');
    box(-2.43,1.042,z+.817,.061,.031,.012,'#a5d69f',k.lit);
  }
  signs.add('SECURITY',-3.56,2.1,37.62,3.2,.44);
  // Arrivals and landside loading area at the east end.
  for(let x=18.2;x<31.75;x+=2.21){
    chair(x,.17,38.19);chair(x+.48,.17,38.19);
    box(x+1.40,.50,38.20,.43,.67,.43,'#6e7067',k.metal);
  }
  signs.add('ARRIVALS',25,1.94,37.63,3.5,.46);
  // Basement bag system: belts with independent roller patterns and sloping transfer.
  function belt(a,b,w=.82) {
    const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),dv=vb.clone().sub(va),n=Math.max(1,Math.round(dv.length()/.40));
    const yaw=Math.atan2(dv.z,dv.x),lateral=new THREE.Vector3(-Math.sin(yaw),0,Math.cos(yaw));
    const mid=va.clone().lerp(vb,.5);
    const rot=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,-yaw,Math.atan2(dv.y,Math.hypot(dv.x,dv.z)),'YZX'));
    k.emit(k.cube,k.matte,mid.x,mid.y,mid.z,dv.length(),.15,w,'#424849',rot);
    for(const side of [-1,1]){
      const off=lateral.clone().multiplyScalar(side*w*.52);off.y=.057;
      const aa=va.clone().add(off),bb=vb.clone().add(off);
      k.beam(aa.toArray(),bb.toArray(),.075,.075,'#91968e',k.metal);
    }
    for(let j=0;j<n;j++) {
      const m=va.clone().lerp(vb,(j+.5)/n);m.y+=.083;
      k.emit(k.cube,k.metal,m.x,m.y,m.z,.026,.014,w*.94,'#66716e',rot);
      if(j%6===1&&m.y<-1)for(const s of [-1,1]){
        const p=m.clone().addScaledVector(lateral,w*.42*s),h=Math.max(.13,p.y+3.17);
        box(p.x,-3.24+h*.5,p.z,.082,h,.085,steel,k.metal);
      }
    }
  }
  const sortation=sortationPlant(k,signs,belt);
  // Cable tray, wall brackets, and staggered warning stripes by the readers.
  for(let row=0;row<3;row++){
    const y=-.61-.092*row;
    line([-30.74,y,36.69],[14.7,y,36.69],.047,['#c17d40','#bdb69e','#617478'][row]);
  }
  for(let x=-30;x<15;x+=2.56){
    box(x,-.63,36.65,.067,.73,.09,'#5d6561',k.metal);
    box(x,-.97,36.52,.074,.08,.47,sill,k.metal);
  }
  for(const x of [-12.15,-1.22,6.66]){
    for(const side of [-1,1])for(let i=0;i<5;i++){
      box(x+.014,-2.28+i*.141,40.78+side*.597,.164,.043,.022,i%2?steel:'#eeb24e',k.matte,[0,0,-.38]);
    }
    box(x,-1.432,40.78,.235,.061,.76,'#96e0d6',k.lit);
    lights.spill(x,-2.428,40.78,1.51,.70,'#61bfc2',.37);
  }
  for(const [x,label] of [[-18,'BAGGAGE SORT'],[6.5,'TRANSFER'],[24.0,'PLANT ROOM']]){
    signs.add(label,x,-.84,34.15,3.30,.41,{bg:'#333e3e',fg:'#f9dfac'});
  }
  // Plant and electrical installation: insulated risers, pumps, pressure vessels and disconnects.
  for(let i=0;i<3;i++){
    const x=18.66+i*2.44;
    k.cyl(x,-2.11,43.11,.62,2.02,i===1?'#a6abab':'#798e99',k.metal);
    k.ball(x,-1.11,43.11,1.23,.44,1.23,'#93a2a5',k.metal);
    k.ball(x,-3.08,43.11,1.22,.25,1.22,'#83929a',k.metal);
    for(const y of [-2.63,-1.66])k.cyl(x,y,43.11,.635,.076,sill);
    line([x,-.91,43.11],[x,-.48,43.11],.14,'#798b8c');
    line([x,-.48,43.11],[x,-.48,41.46],.14,'#798b8c');
    k.ball(x,-1.89,43.74,.26,.26,.075,'#ded6bd');
    box(x,-1.87,43.784,.018,.117,.016,'#453e3a',k.metal,[0,0,.62]);
    signs.add('HX  0'+(i+1),x,-1.49,43.742,.48,.18,{bg:'#223a47',fg:'#dde1d9'});
    box(x,-3.14,43.15,1.60,.18,1.61,'#a4a49b',concrete);
  }
  for(let i=0;i<6;i++){
    const x=26.24+.83*i;
    box(x,-2.09,41.97,.78,2.37,.69,'#7c8c85',k.metal);
    box(x,-1.48,42.331,.54,.47,.033,'#889a8f',k.metal);
    for(let j=0;j<6;j++)box(x,-2.61+j*.056,42.329,.48,.025,.027,trim);
    box(x+.20,-1.89,42.33,.04,.17,.032,trim);
    box(x-.17,-1.48,42.36,.065,.065,.018,i%3?'#8dbb85':'#deb57a',k.lit);
    line([x,-.92,41.96],[x,-.49,41.96],.080,'#9a9d92');
  }
  for(let i=0;i<4;i++){
    const z=35.0+i*.40;
    line([-31.85,-.53,z],[30.90,-.53,z],.11,i%2?'#7e9498':'#ac7354');
    for(let x=-28;x<32;x+=5.7)line([x,-.53,z],[x+.11,-.53,z],.145,'#969c94');
  }
  // Small service doors, yellow safety hoops and emergency cabinets.
  for(let i=0;i<7;i++){
    const x=-31.2+8.96*i;
    box(x,-1.98,34.01,.9,2.40,.10,'#636f6e',k.metal);
    box(x+.27,-2.01,34.069,.17,.036,.032,sill,k.metal);
    box(x+.72,-1.58,33.99,.23,.60,.15,'#ab4c36',k.metal);
    box(x+.72,-1.57,34.07,.10,.24,.02,'#b2a8a0',k.metal);
  }
  addBaggageClaim(k,signs);
  addRooms(k,signs,{shellPlan,steel,sill,bronze,wood,concrete,stone,glass});
  serviceGallery(k,signs,concrete,stone,snow);
  buildArchitecture(k,signs,{shellPlan,wood,glass,snow,concrete,stone});
  const curbDoors=aspenPorticos(k,{wood,stone,snow,glass});
  const systems=terminalSystems(k,signs);
  const towerKit=new Kit(mountMiniatureTower(terminal)),towerSigns=signFactory(towerKit);
  const cab=fitCab(towerKit,radarTexture,liveClock),towerLight=addTower(towerKit,towerSigns,stone,concrete,snow);
  towerSigns.draw();towerKit.draw();
  signs.draw();k.draw();
  const people=createTravelers(terminal,seated);
  const detail=closeInspection(terminal,{steel,sill,bronze,wood,concrete,stone,glass});
  const bounds=new THREE.Box3(new THREE.Vector3(-34,-4.65,25),new THREE.Vector3(34,7,61));
  return {roofOutline:shellPlan.outline,update(time,flights=[],camera,{observedOnly=false,observations=flights}={}) {
    const atDesk=camera&&Math.hypot(camera.position.x-miniatureTowerSite.x,camera.position.z-miniatureTowerSite.z)<2.7&&camera.position.y>12.5&&camera.position.y<14.25;
    // A controller is looking at distant passengers through a window, even though the cab is near the east end wall.
    const distance=atDesk?108:camera?bounds.distanceToPoint(camera.position):30;
    detail.update(camera,distance);const reading=people.update(time,flights,distance,observedOnly);
    curbDoors?.(reading.curbDoors);
    systems(time,observedOnly?observations:flights,distance,liveClock);cab(time,observations,camera);sortation(time,reading);
    for(let i=0;i<3;i++){
      const flight=observedOnly?null:flights.find(f=>f.gateIndex===i);
      const progress=flight?.boarding>=0?flight.boarding:flight?.deplaning;
      const openness=Number.isFinite(progress)&&progress>=0?Math.min(1,progress*24,(1-progress)*24):0;
      for(let j=0;j<2;j++){
        doorPose.position.set([-21,4,29][i]+(j?1:-1)*(.356+.665*openness),1.23,26.14);doorPose.updateMatrix();gateDoors.setMatrixAt(i*2+j,doorPose.matrix);
      }
    }
    gateDoors.instanceMatrix.needsUpdate=true;
    towerLight.material.opacity=.23+.77*Math.pow(Math.max(0,Math.cos(time*TAU/3.2)),12);
  }};
}

function addTower(k,signs,stone,concrete,snow){
  const X=39.2,Z=24.46,steel='#59636c',dark='#2c3742',metal='#8a9499';
  const b=(x,y,z,w,h,d,c,m=k.matte,rot)=>k.box(X+x,y,Z+z,w,h,d,c,m,rot);
  function ring(y,r,h,c,r2=r,sides=8,mat=k.metal){
    const geom=new THREE.CylinderGeometry(r2,r,h,sides,1,false,Math.PI/8);
    k.emit(geom,mat,X,y,Z,1,1,1,c);
  }
  b(0,.20,0,5.21,.42,4.88,'#c4c6be',concrete);
  b(.33,.99,.2,4.52,1.38,3.95,'#c3b9a8',stone);
  b(.42,1.71,.21,4.84,.12,4.19,'#bfcacd',snow);
  ring(6.50,1.39,10.88,'#8f9799',.99,8,concrete);
  for(let i=0;i<8;i++){
    const a=i*TAU/8,dx=Math.cos(a),dz=Math.sin(a);
    k.beam([X+dx*1.31,1.65,Z+dz*1.31],[X+dx*.997,11.87,Z+dz*.997],.092,.105,steel,k.metal);
    for(let y=2.4;y<11.3;y+=1.32){
      const r=1.32-(y-1.65)*.032;
      if(i%3===1)b(dx*(r+.01),y,dz*(r+.01),.27,.57,.041,'#ba9e71',k.metal,[0,Math.PI/2-a,0]);
    }
  }
  // Cantilevered octagonal operations cab with hot-lit desks inside smoky glazing.
  ring(11.91,1.05,.90,'#525f68',2.16);
  ring(12.36,2.63,.16,'#616e77');
  ring((cabDeckTop+cabDeckBase)/2,2.07,cabDeckTop-cabDeckBase,'#3c4854');
  const gm=new THREE.MeshPhysicalMaterial({color:'#97b2be',metalness:.16,roughness:.27,transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide,envMapIntensity:.48,clearcoat:.19,clearcoatRoughness:.33});
  const points=[],uv=[],ix=[];
  for(let i=0;i<8;i++){
    const a=i*TAU/8+Math.PI/8,bb=(i+1)*TAU/8+Math.PI/8,o=points.length/3;
    const vertex=(ang,r,y)=>[X+r*Math.sin(ang),y,Z+r*Math.cos(ang)];
    points.push(...vertex(a,2.06,12.55),...vertex(bb,2.06,12.55),...vertex(bb,2.40,14.17),...vertex(a,2.40,14.17));
    uv.push(0,0,1,0,1,1,0,1);ix.push(o,o+1,o+2,o,o+2,o+3);
    k.beam(vertex(a,2.07,12.48),vertex(a,2.43,14.23),.095,.095,dark,k.metal);
    for(const [y,r] of [[12.83,2.08],[13.99,2.37]])k.beam(vertex(a,r,y),vertex(bb,r,y),.051,.055,steel,k.metal);
    k.beam(vertex(a,2.53,12.91),vertex(bb,2.53,12.91),.048,.048,metal,k.metal,true);
    k.beam(vertex(a,2.53,12.42),vertex(a,2.53,12.92),.048,.048,steel,k.metal,true);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
  k.parent.add(new THREE.Mesh(g,gm));
  ring(14.21,2.57,.14,dark);
  ring(14.32,2.58,.11,'#d1dce0',2.40,8,snow);
  ring(14.48,2.30,.26,'#c4d1d7',1.34,8,snow);
  ring(14.66,.81,.22,'#66727b',.77);
  for(const [x,z,height] of [[.35,-.23,2.29],[-.57,-.29,1.34],[.45,.51,.84]]){
    k.cyl(X+x,14.60+height*.5,Z+z,.032,height,metal);
    k.cyl(X+x,14.70+height*.35,Z+z,.09,.17,steel);
  }
  for(const a of [0,2.1,4.20])k.beam([X+.35,16.28,Z-.23],[X+1.39*Math.sin(a),14.49,Z+1.39*Math.cos(a)],.014,.014,metal,k.metal,true);
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(.096,8,6),new THREE.MeshBasicMaterial({color:'#ff553e',toneMapped:false,transparent:true}));
  lamp.position.set(X+.35,16.89,Z-.23);k.parent.add(lamp);
  signs.add('TOWER',X+.1,1.19,Z+2.19,1.34,.31);
  return lamp;
}
