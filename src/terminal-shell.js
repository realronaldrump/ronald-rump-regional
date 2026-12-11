import * as THREE from 'three';
import {runwayFrame} from './aspen-projection.js';
import {canvasTexture,random} from './terminal-kit.js';

// Sources: OSM terminal way 40233697, USGS/USDA overhead, CCY Architects'
// 1974 terminal photograph, and the airport's existing apron photograph.
// Longitudinal station and setback are selectively compressed to the working
// boarding doors. The east edge is the section cut through the public rooms.
const referenceRing=[
  [6.25,30.16],[5.17,30.69],[-9.08,26],[-10.9,26.9],[-33,27.77],[-32.51,29.75],[-32.33,30.49],[-31.32,30.45],
  [-30.4,34.14],[-29.31,34.1],[-25.59,35.46],[-15.56,35.06],[-12.46,36.08],[-5.98,32.87],[-5.84,33.45],
  [-5.03,36.73],[10.13,36.13],[10.88,39.18],[20.03,38.82],[20.32,40],[24.16,39.85],[23.87,38.67],
  [33,38.3],[31.69,32.98],[14.2,33.67],[12.39,33.08],[13.22,32.66],[8.96,31.26],[9.22,31.13]
];
const clipLimits=[-34,-9.75,10.55,34],roofLevels=[4.98,5.17,4.83];
const roofY=(z,level)=>level-.015*(z-30);
const ridgeBanks=[
  [[-25.08,30.90],[-23.53,35.43],.85,1.02],
  [[-20.23,30.13],[-18.74,34.67],.85,1.02],
  [[-15.35,29.39],[-14.08,33.75],.86,1.02],
  [[-2.15,30.87],[-.31,37.23],.77,.75],
  [[1.78,30.34],[3.76,36.59],.77,.75],
  [[15.68,33.90],[16.91,38.20],.69,.66],
  [[18.33,33.32],[19.80,37.65],.69,.66],
  [[23.91,32.16],[25.14,36.74],.69,.66],
  [[26.52,31.91],[27.75,36.32],.69,.66]
];
function stripDuplicateVertices(ring){
  const points=[];
  for(const p of ring){
    if(points.length===0||Math.hypot(p[0]-points.at(-1)[0],p[1]-points.at(-1)[1])>.00001)points.push(p);
  }
  if(points.length>1&&Math.hypot(points[0][0]-points.at(-1)[0],points[0][1]-points.at(-1)[1])<.00001)points.pop();
  return points;
}
function clipX(ring,limit,keepRight){
  const out=[];
  for(let j=0;j<ring.length;j++){
    const a=ring[j],b=ring[(j+1)%ring.length],ai=keepRight?a[0]>=limit:a[0]<=limit,bi=keepRight?b[0]>=limit:b[0]<=limit;
    if(ai)out.push(a);
    if(ai!==bi){
      const u=(limit-a[0])/(b[0]-a[0]);
      out.push([limit,a[1]+u*(b[1]-a[1])]);
    }
  }
  return stripDuplicateVertices(out);
}
export function terminalShellPlan(footprint){
  let points=referenceRing;
  if(footprint?.length>=3){
    const survey=stripDuplicateVertices(footprint).map(([x,z])=>{const [s,r]=runwayFrame(x,z);return [s,-r];});
    const xs=survey.map(p=>p[0]),zs=survey.map(p=>p[1]),minX=Math.min(...xs),minZ=Math.min(...zs);
    const width=Math.max(...xs)-minX,depth=Math.max(...zs)-minZ;
    if(width>.01&&depth>.01)points=survey.map(([x,z])=>[(x-minX)*66/width-33,26+(z-minZ)*14/depth]);
  }
  const outline=points.map(([x,z])=>[x,25.62+1.30*(z-26-.080*(x+9))]);
  const pods=roofLevels.map((height,i)=>{
    const ring=clipX(clipX(outline,clipLimits[i],true),clipLimits[i+1],false);
    return {ring,height,triangles:THREE.ShapeUtils.triangulateShape(ring.map(p=>new THREE.Vector2(...p)),[])};
  });
  function apronEdge(x){
    let front=Infinity;const station=THREE.MathUtils.clamp(x,-32.98,32.98);
    for(let j=0;j<outline.length;j++){
      const a=outline[j],b=outline[(j+1)%outline.length];
      if(station<Math.min(a[0],b[0])||station>Math.max(a[0],b[0])||Math.abs(b[0]-a[0])<.00001)continue;
      front=Math.min(front,a[1]+(station-a[0])/(b[0]-a[0])*(b[1]-a[1]));
    }
    return Number.isFinite(front)?front:30;
  }
  return {outline,pods,apronEdge};
}

function roofMaterials(){
  const randomValue=random(54097);
  const sheet=canvasTexture(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#c5ccce';ctx.fillRect(0,0,w,h);
    const pixels=ctx.getImageData(0,0,w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const o=4*(y*w+x),grain=(randomValue()-.5)*15+2*Math.cos(2*Math.PI*(x/128+Math.sin(y*Math.PI/128)))-((y%105)<2?9:0);
      for(let c=0;c<3;c++)pixels.data[o+c]+=grain;
    }
    ctx.putImageData(pixels,0,0);
  });
  sheet.wrapS=sheet.wrapT=THREE.RepeatWrapping;
  const reflection=canvasTexture(256,128,(g,w,h)=>{
    const sky=g.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#becdd1');sky.addColorStop(.45,'#9bafb6');sky.addColorStop(.66,'#889ea5');sky.addColorStop(.90,'#596d73');sky.addColorStop(1,'#566467');
    g.fillStyle=sky;g.fillRect(0,0,w,h);
    g.fillStyle='rgba(226,231,220,.15)';g.beginPath();g.moveTo(w*.17,0);g.lineTo(w*.30,0);g.lineTo(w*.57,h);g.lineTo(w*.48,h);g.fill();
    g.fillStyle='rgba(223,223,201,.10)';g.fillRect(0,h*.88,w,h*.075);
  });
  reflection.wrapS=reflection.wrapT=THREE.RepeatWrapping;
  return {
    snow:new THREE.MeshStandardMaterial({map:sheet,roughness:.83,side:THREE.DoubleSide}),
    cedar:new THREE.MeshStandardMaterial({color:'#695047',roughness:.78,side:THREE.DoubleSide}),
    dark:new THREE.MeshStandardMaterial({color:'#454342',roughness:.52,metalness:.26,side:THREE.DoubleSide}),
    glass:new THREE.MeshStandardMaterial({map:reflection,color:'#99b1b5',roughness:.22,metalness:.28,emissive:'#646c5f',emissiveIntensity:.16,side:THREE.DoubleSide}),
    litGlass:new THREE.MeshStandardMaterial({color:'#897e6a',roughness:.27,metalness:.10,emissive:'#c09762',emissiveIntensity:.33,side:THREE.DoubleSide})
  };
}
function polygonBatch(group){
  const parts=new Map();
  function triangle(material,a,b,c){
    if(!parts.has(material))parts.set(material,{pos:[],uv:[]});
    const p=parts.get(material);for(const q of [a,b,c]){p.pos.push(...q);p.uv.push(q[0]/6.45,q[2]/6.45);}
  }
  return {triangle,quad(mat,a,b,c,d){triangle(mat,a,b,c);triangle(mat,a,c,d);},
    finish(){for(const [mat,p] of parts){
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p.pos,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(p.uv,2));g.computeVertexNormals();
      const mesh=new THREE.Mesh(g,mat);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
    }}};
}
const levelAt=x=>roofLevels[x<clipLimits[1]?0:x<clipLimits[2]?1:2];
function roofCollector(k,batch,mat,a,b,half,raise){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),nx=dz/l,nz=-dx/l,level=levelAt((a[0]+b[0])/2);
  function point(u,cross,lift){
    const x=a[0]+dx*u+cross*nx,z=a[1]+dz*u+cross*nz;return [x,roofY(z,level)+.12+lift,z];
  }
  const color='#63574a',metal='#767e7b';
  batch.quad(mat.glass,point(0,half,0),point(1,half,0),point(1,0,raise),point(0,0,raise));
  batch.quad(mat.snow,point(0,0,raise),point(1,0,raise),point(1,-half,0),point(0,-half,0));
  for(const u of [0,1]){
    batch.triangle(mat.cedar,point(u,-half,0),point(u,half,0),point(u,0,raise));
    const e=u===0?-.006:1.006;
    for(let j=1;j<=5;j++){
      const t=j/6,w=half*(1-t)*.67;k.beam(point(e,-w,t*raise*.79),point(e,w,t*raise*.79),.037,.035,'#343c3b');
    }
    for(const side of [-1,1])k.beam(point(u,side*half,.01),point(u,0,raise+.025),.085,.072,color);
  }
  k.beam(point(0,0,raise+.01),point(1,0,raise+.01),.078,.07,metal);
  k.beam(point(0,half,.03),point(1,half,.03),.058,.068,metal);
  const panes=Math.max(4,Math.round(l/.88));
  for(let i=1;i<panes;i++)k.beam(point(i/panes,half,.015),point(i/panes,0,raise+.014),.036,.039,metal);
}

function glazedSpine(k,batch,mat){
  // The diagonal monitor bridges the notch between the northern two pods.
  // Its dark two-sided cap contains four pairs of rooflights in the aerial.
  const a=[-5.1,30.82],b=[-14.16,38.12],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len;
  function p(u,side,lift=0){const x=a[0]+dx*u+nx*side,z=a[1]+dz*u+nz*side;return [x,5.18+.66*(1-Math.abs(side)/1.17)+lift,z];}
  for(const side of [-1,1]){
    batch.quad(mat.dark,p(0,0),p(1,0),p(1,side*1.17),p(0,side*1.17));
    for(let i=0;i<4;i++){
      const start=.080+i*.228,end=start+.125;
      batch.quad(mat.litGlass,p(start,side*.12,.028),p(end,side*.12,.028),p(end,side*.94,.028),p(start,side*.94,.028));
      for(const u of [start,end])k.beam(p(u,side*.105,.042),p(u,side*.955,.042),.044,.048,'#858981');
      k.beam(p(start,side*.55,.046),p(end,side*.55,.046),.032,.036,'#7a827d');
    }
    k.beam(p(0,side*1.17),p(1,side*1.17),.10,.10,'#6d665c',k.metal);
    batch.quad(mat.cedar,p(0,side*1.17,-.36),p(1,side*1.17,-.36),p(1,side*1.17),p(0,side*1.17));
    for(const u of [.055,.48,.94]){
      const [x,y,z]=p(u,side*1.05);
      k.box(x,(y+2.76)*.5,z,.112,y-2.76,.112,'#977656',k.matte);
    }
  }
  for(const u of [0,1])batch.triangle(mat.glass,p(u,-1.15),p(u,1.15),p(u,0));
  k.beam(p(0,0,.028),p(1,0,.028),.089,.077,'#83857d');
}
function terminalApronGable(k,batch,mat,signs){
  const x=4,near=25.15,far=30.4,half=1.78,eave=2.62,ridge=3.83;
  function p(side,z,lift=0){return [x+side*half,eave+(1-Math.abs(side))*(ridge-eave)+lift,z];}
  for(const s of [-1,1]){
    batch.quad(mat.dark,p(0,near),p(0,far),p(s,far),p(s,near));
    for(let j=0;j<6;j++){
      const q=(j+.5)/6*s;k.beam(p(q,near,.018),p(q,far,.018),.035,.027,'#756f68',k.metal);
    }
    k.beam(p(0,near,.02),p(s,near,.02),.17,.16,'#4b4644');
    k.beam(p(0,near+.18,-.13),p(s,near+.18,-.13),.085,.11,'#9d7653',k.matte);
    k.beam(p(s,near),p(s,far),.13,.16,'#59504b');
    k.box(x+s*1.52,1.22,near+.47,.38,2.24,.42,'#ad8d77',mat.stone);
    k.box(x+s*1.52,2.45,near+.47,.42,.13,.47,'#67574a');
  }
  batch.triangle(mat.glass,p(-.91,far,-.12),p(0,far,-.12),p(.91,far,-.12));
  k.box(x,2.44,near+.1,1.62,.042,.044,'#6f746e',k.metal);
  signs.add('Entrance',x,2.31,near+.08,1.12,.248,{bg:'#803543',fg:'#f1e7d7',reverse:true});
}
export function createTerminalShell(k,plan,{wood,stone},signs){
  const mat=roofMaterials();mat.stone=stone;
  const root=new THREE.Group();root.name='Three linked solar pods of the Aspen terminal';k.parent.add(root);
  const batch=polygonBatch(root);
  for(const pod of plan.pods){
    const pt=(i,h=0)=>{const[x,z]=pod.ring[i];return [x,roofY(z,pod.height)+h,z];};
    for(const [i,j,m] of pod.triangles){
      batch.triangle(mat.snow,pt(m,.10),pt(j,.10),pt(i,.10));
      batch.triangle(mat.cedar,pt(i,-.095),pt(j,-.095),pt(m,-.095));
    }
    for(let i=0;i<pod.ring.length;i++){
      const j=(i+1)%pod.ring.length;
      batch.quad(mat.cedar,pt(i,-.20),pt(i,.10),pt(j,.10),pt(j,-.20));
      k.beam(pt(i,.094),pt(j,.094),.052,.080,'#776b5f',k.metal);
    }
  }
  // Continuous dark-stained fascia, band windows and red-rock piers on the
  // apron elevation. Open east-facing bays are the cut for the working interior.
  const ring=plan.outline;
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
    if(length<.11)continue;
    const midX=(a[0]+b[0])/2,midZ=(a[1]+b[1])/2,h=roofY(midZ,levelAt(midX));
    const apronSide=midZ<plan.apronEdge(midX)+.52;
    const exterior=apronSide||Math.abs(midX)>30.7;
    const az=-Math.atan2(dz,dx);
    const wall=(x,y,z,w,ht,d,col,m)=>k.box(x,y,z,w,ht,d,col,m,[0,az,0]);
    wall(midX,h-.35,midZ,length,.38,.16,'#a07d67',wood);
    wall(midX,h-.57,midZ,length,.092,.17,'#6e584b',k.metal);
    if(!exterior)continue;
    const count=Math.max(1,Math.ceil(length/1.44)),bay=length/count;
    const footGlass=mat.litGlass;
    for(let j=0;j<count;j++){
      const u=(j+.5)/count,x=a[0]+u*dx,z=a[1]+u*dz;
      const protectedOpening=[-21,4,22.2,24.5,29].some(v=>Math.abs(v-x)<1.06);
      if(!protectedOpening){
        wall(x,.42,z,bay-.028,.51,.21,'#9c7f71',stone);
        wall(x,1.40,z,bay-.105,1.40,.042,j%5===2?'#abc0bc':'#b6a58a',footGlass);
        wall(x,1.91,z,bay,.055,.12,'#575653',k.metal);
        wall(x+.22*dx/count,1.37,z+.22*dz/count,.047,1.41,.10,'#575653',k.metal);
        wall(x-dx/(count*2),1.35,z-dz/(count*2),.067,1.47,.11,'#61574c',k.metal);
        wall(x,2.48,z,bay,.72,.18,'#a58470',wood);
      }
      wall(x,3.34,z,bay-.025,1.04,.13,'#a68a78',wood);
      wall(x,h-.89,z,bay-.07,.54,.043,j%7===3?'#d6b37a':'#7a8c87',j%7===3?footGlass:mat.glass);
      wall(x,4.025,z,bay,.075,.13,'#584c43',k.metal);
      wall(x-dx/(count*2),h-.90,z-dz/(count*2),.055,.65,.11,'#594f46',k.metal);
    }
  }
  // Flush illuminated lettering on the long cedar band behind the apron.
  // Align with the surveyed edge rather than with the runway grid.
  const center=-3.41,front=plan.apronEdge(center);
  const yaw=-Math.atan2(plan.apronEdge(center+1)-front,1),normalX=-Math.sin(yaw),normalZ=-Math.cos(yaw);
  const board=canvasTexture(1536,192,(c,w,h)=>{
    c.fillStyle='#352923';c.fillRect(0,0,w,h);
    c.fillStyle='#ffdfa8';c.textAlign='center';c.textBaseline='middle';c.font='600 136px Barlow, sans-serif';
    c.fillText('A S P E N',w*.58,h*.52);
    c.strokeStyle='#f5bf78';c.lineWidth=10;c.lineJoin='round';
    c.beginPath();c.moveTo(160,145);c.lineTo(251,40);c.lineTo(338,145);c.moveTo(308,107);
    c.lineTo(348,61);c.lineTo(420,145);c.moveTo(217,80);c.lineTo(245,98);c.lineTo(270,67);c.stroke();
  });
  const face=new THREE.Mesh(new THREE.PlaneGeometry(7.11,.89),new THREE.MeshBasicMaterial({map:board,color:new THREE.Color(2,1.78,1.4)}));
  face.position.set(center+normalX*.16,3.35,front+normalZ*.16);face.rotation.y=Math.PI+yaw;k.parent.add(face);
  k.box(center+normalX*.099,3.35,front+normalZ*.099,7.19,.96,.11,'#825637',k.metal,[0,yaw,0]);
  // Solid end returns sit behind the curbside storefronts. They tie the
  // upper pods down to grade at the two ends of the cut, while the hall in
  // between remains open to view from the road.
  for(const side of [-1,1]){
    const x=side*32.34,front=Math.min(35.85,plan.apronEdge(x)),end=side<0?38.17:39.15;
    k.box(x,1.46,(front+end)*.5,.22,2.60,end-front,'#9c806b',wood);
    k.box(x,.41,(front+end)*.5,.25,.49,end-front,'#9c8a78',stone);
    k.box(x,2.75,(front+end)*.5,.32,.21,end-front+.06,'#836d59',wood);
    for(let h=.70;h<2.54;h+=.19)k.box(x+side*.112,h,(front+end)*.5,.024,.015,end-front-.02,'#7d6857',k.matte);
    for(const z of [front+.12,end-.12])k.box(x,1.41,z,.36,2.45,.32,'#947f6e',stone);
  }
  for(const [a,b,w,h] of ridgeBanks)roofCollector(k,batch,mat,a,b,w,h);
  glazedSpine(k,batch,mat);terminalApronGable(k,batch,mat,signs);
  // Boarding takes place under the shallow, linked verandas. Recesses into
  // the stepped apron face are deep enough to accommodate all three gate paths.
  for(const [a,b] of [[-32.63,-10.18],[-9.62,2.03],[5.97,13.19],[13.24,32.56]]){
    const n=Math.ceil((b-a)/1.24);
    for(let j=0;j<n;j++){
      const l=THREE.MathUtils.lerp(a,b,j/n),r=THREE.MathUtils.lerp(a,b,(j+1)/n);
      const z0=25.65,z1=Math.max(z0+1.0,plan.apronEdge(l)+.15),z2=Math.max(z0+1.0,plan.apronEdge(r)+.15);
      batch.quad(mat.dark,[l,2.51,z0],[l,2.57,z1],[r,2.57,z2],[r,2.51,z0]);
      if(j%2===0)k.beam([l,2.54,z0],[l,2.60,z1],.028,.035,'#787773',k.metal);
      if(j%3===0&&![-21,4,22.2,24.5,29].some(x=>Math.abs(x-l)<1.15)){
        k.box(l,1.22,z0+.18,.26,2.27,.28,'#ad927c',stone);
        k.box(l,2.40,z0+.18,.32,.11,.37,'#685348',wood);
      }
    }
    k.box((a+b)/2,2.45,25.65,b-a,.26,.14,'#9c775f',wood);
    k.box((a+b)/2,2.292,25.65,b-a,.056,.15,'#66564a',k.metal);
  }
  // The narrow equipment wells punctuate the larger uninterrupted roof fields.
  for(const [x,z,w,d] of [[-29.0,32.7,.80,.67],[-12.5,31.7,.5,.62],[6.25,33.3,1.52,1.04],[8.05,33.2,.86,.70],[10.0,34.2,1.03,.69],[30.1,34.1,.49,.56]]){
    const y=roofY(z,levelAt(x));
    k.box(x,y+.27,z,w,.30,d,'#929795',k.metal);
    k.box(x,y+.427,z,w+.05,.045,d+.06,'#b1b7b1',k.metal);
    for(let i=0;i<6;i++)k.box(x,y+.20+i*.034,z+d*.5+.007,w*.76,.013,.013,'#535e60',k.metal);
  }
  batch.finish();
}
