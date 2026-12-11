import * as T from 'three';
import {Kit,canvasTexture,random} from './terminal-kit.js';
import {Parts,ruggedMat} from './air-mesh.js';
import {eastRoadZ} from './valley-routes.js';

// The Airport Road entrance marker has rust-coloured raised lettering panels,
// a dark horizontal identification strip, and a red sandstone foundation.
export function addSardyFieldMarker(scene,ground){
  const x=73.6,z=eastRoadZ(x)-3.65,root=new T.Group();
  root.name='Sardy Field entrance monument';
  const yaw=-.18;
  const groundAt=(a,b)=>ground(x+a*Math.cos(yaw)+b*Math.sin(yaw),z-a*Math.sin(yaw)+b*Math.cos(yaw));
  const grade=Math.max(groundAt(-2.48,.28),groundAt(0,.28),groundAt(2.48,.28))+.018;
  root.position.set(x,grade,z);root.rotation.y=yaw;scene.add(root);
  const k=new Kit(root),blocks=new Parts(),rng=random(90615);
  const stones=['#8f5949','#9d5c47','#7b5446','#9c6e55','#995b4c','#86644d'];
  k.box(0,.07,0,4.72,.84,.49,'#756458');
  // Varied blocks expose fractured, flared faces at the toe of the plinth.
  for(let row=-1;row<3;row++){
    const half=2.48-.065*row,y=-.12+row*.21;let left=-half;
    while(left<half-.001){
      const width=Math.min(.39+rng()*.43,half-left),c=stones[Math.floor(rng()*stones.length)];
      const bump=.012+rng()*.035;
      const p=new T.Shape();p.moveTo(-width*.5+.014,0);p.lineTo(width*.5-.026,bump);
      p.lineTo(width*.5-.009,.187);p.lineTo(width*.26,.204);p.lineTo(-width*.40,.201);p.lineTo(-width*.5+.003,.146);p.closePath();
      const mesh=new T.ExtrudeGeometry(p,{depth:1,bevelEnabled:false});mesh.translate(0,0,-.5);
      mesh.scale(1,1,.59+2*bump);mesh.translate(left+width*.5,y,0);blocks.add(mesh,c);mesh.dispose();
      left+=width;
    }
  }
  root.add(blocks.finish(ruggedMat));
  k.box(0,.62,0,4.77,.33,.32,'#252a2b',k.metal);
  k.box(0,1.01,-.03,4.21,.57,.20,'#633d32',k.metal);
  k.box(0,1.306,-.03,4.24,.019,.23,'#cbd5d9');
  const print=(text,w,h,y,z,color,bg,font,tracking)=>{
    const map=canvasTexture(1152,160,(g,cw,ch)=>{
      g.fillStyle=bg;g.fillRect(0,0,cw,ch);g.font=font;g.textBaseline='middle';g.textAlign='left';g.fillStyle=color;
      const widths=[...text].map(c=>g.measureText(c).width);const total=widths.reduce((a,b)=>a+b,0)+tracking*(text.length-1);
      g.save();g.translate(cw*.035,ch*.52);g.scale(cw*.93/total,1);
      let px=0;[...text].forEach((c,i)=>{g.fillText(c,px,0);px+=widths[i]+tracking;});g.restore();
    });
    const material=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:'#ffe1c0',emissiveIntensity:.24,roughness:.67});
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);mesh.position.set(0,y,z);root.add(mesh);
  };
  print('AIRPORT',4.19,.53,1.01,.075,'#ece2cb','#60392e','bold 141px Georgia, serif',26);
  print('ASPEN/PITKIN COUNTY    SARDY FIELD',4.73,.29,.62,.165,'#ded5c2','#262929','bold 97px Georgia, serif',5);
  const lamp=new T.CylinderGeometry(.062,.078,.20,10);
  for(const xx of [-1.07,1.07]){
    const lift=groundAt(xx,.65)-grade;
    k.cyl(xx,lift+.108,.65,.040,.26,'#414c4c',k.metal);
    k.emit(lamp,k.metal,xx,lift+.263,.64,1,1,1,'#54605f',[-.81,0,0]);
    k.box(xx,lift+.331,.565,.095,.017,.087,'#ffe4b6',k.lit,[-.81,0,0]);
  }
  k.draw();
}
