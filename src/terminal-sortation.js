import * as THREE from 'three';
import {jamX,collectorZ,collectorSpeed,queuePitch,zoneClock,progress} from './crew-incidents.js';
import { canvasTexture } from './terminal-kit.js';

// World-space belt centers. Each case follows these same segments from check-in to its shared apron manifest event.
export const checkLanes=[2,4,6].map(i=>-28.8+i*2.42+.96);
export const feeder=lane=>[[lane,.375,38.73],[lane,.375,37.88],[lane,.18,37.10],[lane,-1.01,35.43],[lane+.44,-1.63,34.48],[lane+1.08,-1.82,34.42],[lane+1.37,-1.85,35.13],[lane+1.37,-1.85,42.56]];
// Each lane has nine independently driven accumulation zones. A loaded zone can stop while neighboring belts advance.
export const slotX=(lane,gate,i)=>lane-2.16+(gate*3+Math.floor(i/3))*.54;
export const bufferNode=(x)=>[x,-2.18,41.72];
export const collector=[[8.7,-2.54,40.78],[12.5,-2.54,37.1],[23.1,-2.54,37.1],[29.5,-1.16,34],[29.5,-1.16,32.9],[27.8,-1.16,31.82],[23.65,-1.16,31.82],[22.2,-1.16,30.86],[22.2,.55,27.55],[22.2,.566,25.82]];
export const reclaimFeed=[[24.5,.566,25.82],[24.5,.55,27.52],[24.5,-1.82,31.08],[25.36,-1.82,32.22],[28.9,-1.82,32.22],[30.72,-1.82,33.50],[30.72,-1.82,37.20],[29.0,-1.78,38.35],[27.55,.19,39.63],[26.84,.48,39.75]];
export const bagBase=node=>new THREE.Vector3(node[0],node[1]+.104,node[2]);

export function sortationPlant(k,signs,belt){
  for(const lane of checkLanes){
    const points=feeder(lane);
    for(let i=1;i<points.length;i++)belt(points[i-1],points[i],.66);
  }
  const zones=[];
  for(const lane of checkLanes){
    belt([lane-2.43,-1.85,42.56],[lane+2.45,-1.85,42.56],.50);
    for(let i=0;i<9;i++){
      const x=lane-2.16+i*.54,path=[[x,-1.85,42.56],bufferNode(x),[x,-2.54,40.78]];
      zones.push(path);for(let j=1;j<path.length;j++)belt(path[j-1],path[j],.46);
      k.box(x,-2.44,41.53,.39,.08,.052,'#899884',k.metal);
      k.box(x+.244,-2.18,41.65,.079,.110,.12,'#49605d',k.metal);
      k.ball(x+.245,-2.115,41.65,.042,.023,.056,'#a4c799',k.lit);
    }
    signs.add('EBS 0'+(checkLanes.indexOf(lane)+1),lane,-2.34,42.86,.91,.21,{bg:'#53625a',fg:'#ead8a4'});
  }
  const systems=[[[-28,-2.54,40.78],...collector],reclaimFeed];
  for(const path of systems)for(let i=1;i<path.length;i++)belt(path[i-1],path[i],.72);
  const pos=[],uv=[],ind=[],sections=[];
  function top(a,b,w,zone=0) {
    const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),lx=-dz/len*w/2,lz=dx/len*w/2,n=pos.length/3;
    pos.push(a[0]+lx,a[1]+.09,a[2]+lz,b[0]+lx,b[1]+.09,b[2]+lz,b[0]-lx,b[1]+.09,b[2]-lz,a[0]-lx,a[1]+.09,a[2]-lz);
    sections.push(zone,zone,zone,zone);
    const repeat=Math.hypot(dx,dz,b[1]-a[1])/.62;uv.push(0,0,repeat,0,repeat,1,0,1);ind.push(n,n+1,n+2,n,n+2,n+3);
  }
  for(const path of [...systems,...checkLanes.map(feeder),...zones])for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    if(path===systems[0]&&i===1){
      // The diverter and its six upstream photocell zones coast down
      // separately as cases cover the sensors.
      let start=a;
      for(let slot=6;slot>=0;slot--){
        const x=jamX-(slot+.5)*queuePitch,l=[x,a[1],collectorZ],r=[x+queuePitch,a[1],collectorZ];
        if(slot===6)top(start,l,.63,0);
        top(l,r,.63,slot+1);start=r;
      }
      top(start,b,.63);
    }else top(a,b,zones.includes(path)?.40:path===reclaimFeed?.65:.63);
  }
  const tex=canvasTexture(128,64,(c,w,h)=>{c.fillStyle='#404a4b';c.fillRect(0,0,w,h);
    for(let j=0;j<32;j++){c.fillStyle=j%3?'#424d4d':'#333e3f';c.fillRect(j*4,0,1.1,h);}
    c.strokeStyle='#73796d';c.lineWidth=1.55;c.beginPath();for(let j=0;j<8;j++){c.moveTo(16+(j%2)*5,j*8);c.lineTo(20+(j%2)*5,j*8+8);}c.stroke();});
  tex.wrapS=THREE.RepeatWrapping;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('motorZone',new THREE.Float32BufferAttribute(sections,1));g.setIndex(ind);g.computeVertexNormals();
  const mats=new THREE.MeshStandardMaterial({map:tex,roughness:.65,metalness:.19,side:THREE.DoubleSide}),ticks=new Float32Array(8);
  mats.onBeforeCompile=shader=>{
    shader.uniforms.zoneTicks={value:ticks};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float zoneTicks[8]; attribute float motorZone;')
      .replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv.x-=zoneTicks[int(motorZone)];');
  };
  k.parent.add(new THREE.Mesh(g,mats));
  // Optical sort reader and shrouded photocells; their indicator follows actual bags.
  for(const x of [-12.15,-1.22,6.66]) {
    for(const side of [-1,1]){
      k.box(x,-1.94,40.78+side*.52,.18,1.23,.13,'#788785',k.metal);
      k.box(x,-2.04,40.78+side*.434,.20,.22,.075,'#354749');
    }
    k.box(x,-1.35,40.78,.52,.18,1.13,'#b3b7a7',k.metal);k.box(x,-1.458,40.78,.19,.027,.73,'#b0c9b6',k.lit);
  }
  for(const [x,lab] of [[22.2,'BAG MAKEUP'],[24.5,'BAG RECLAIM']]){
    for(const side of [-1,1]){
      k.box(x+side*.49,1.03,26.14,.12,1.69,.47,'#667a7b',k.metal);
      k.box(x+side*.44,.19,25.92,.18,.11,.32,'#83918f',k.metal);
    }
    k.box(x,1.75,26.14,1.06,.21,.47,'#718282',k.metal);
    k.box(x,1.73,25.88,1.02,.22,.075,'#37474a');signs.add(lab,x,1.74,25.837,.95,.159,{reverse:true});
    for(let i=0;i<10;i++)k.box(x-.38+i*.084,1.48,26.34,.069,.38,.035,'#495b5b');
    k.box(x,.476,26.82,.78,.20,1.95,'#697c7a',k.metal);
    for(const s of [-1,1])k.box(x+s*.44,.71,26.81,.074,.24,2.02,'#acada3',k.metal);
  }
  const scanner=new THREE.Mesh(new THREE.BoxGeometry(.36,.075,.05),new THREE.MeshBasicMaterial({color:'#91a88a'}));scanner.position.set(-1.22,-1.29,41.29);k.parent.add(scanner);
  // A reversible reject spur and guide pivot sit directly below the reader.
  const y=-2.54;
  belt([jamX+.12,y,collectorZ-.08],[jamX+.77,y,39.87],.49);
  k.box(jamX+.89,y+.015,39.59,.76,.12,.62,'#798583',k.metal);
  for(let n=0;n<6;n++)k.box(jamX+.60+n*.105,y+.096,39.59,.045,.036,.53,'#b2b9ac',k.metal);
  const guide=new THREE.Group();guide.position.set(jamX-.23,-2.36,collectorZ-.323);k.parent.add(guide);
  const paddle=new THREE.Mesh(new THREE.BoxGeometry(.46,.125,.052),new THREE.MeshStandardMaterial({color:'#cca65e',metalness:.36,roughness:.48}));
  paddle.position.set(.214,.022,0);guide.add(paddle);
  k.cyl(jamX-.23,-2.395,collectorZ-.323,.067,.14,'#777e74',k.metal);
  k.box(.25,-3.060,41.48,2.62,.130,.55,'#a3a69a',k.metal);
  for(let n=0;n<25;n++)k.box(-1.015+n*.105,-2.992,41.48,.026,.009,.48,'#687474',k.metal);
  for(const x of [-.89,1.39])k.box(x,-3.162,41.52,.11,.21,.27,'#787e73',k.metal);
  k.box(.04,-2.66,41.12,.092,.59,.095,'#6a7776',k.metal);
  k.box(.04,-2.371,41.13,.245,.24,.12,'#596967',k.metal);
  k.ball(-.012,-2.348,41.198,.068,.064,.030,'#b84336',k.matte);
  k.ball(.105,-2.348,41.198,.040,.044,.025,'#a2c492',k.lit);
  const pilot=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.091,10),new THREE.MeshBasicMaterial({color:'#85b59a'}));
  pilot.position.set(.04,-2.17,41.12);k.parent.add(pilot);
  const screen=document.createElement('canvas');screen.width=256;screen.height=54;
  const ctx=screen.getContext('2d'),screenTexture=new THREE.CanvasTexture(screen);
  screenTexture.colorSpace=THREE.SRGBColorSpace;
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.02,.22),new THREE.MeshBasicMaterial({map:screenTexture}));
  sign.position.set(-.83,-1.42,41.38);k.parent.add(sign);let last='';
  return (time,{reader,incident})=>{
    const {status,phase,blockPhase}=incident;
    for(let i=0;i<8;i++){
      const delay=i===0?0:phase-zoneClock(phase,i-1,blockPhase);
      ticks[i]=(time-delay)*collectorSpeed/.62%1024;
    }
    scanner.material.color.set(reader?'#f7d688':'#91a88a');
    guide.rotation.y=-.91*progress(incident.t,-.5,.19)*(1-progress(incident.t,5.86,7.88));
    pilot.material.color.set(incident.alarm?(Math.sin(time*8.1)>.05?'#ff8836':'#9e5f32'):status==='RESTART'?'#e9bc62':'#99bd9c');
    if(last!==status){
      last=status;ctx.fillStyle='#1c292a';ctx.fillRect(0,0,256,54);
      ctx.fillStyle=status==='JAM'?'#ffc684':status==='RESTART'?'#e9cf88':'#bed9c1';
      ctx.font='bold 25px monospace';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText('D04  '+status,11,28);screenTexture.needsUpdate=true;
    }
  };
}
