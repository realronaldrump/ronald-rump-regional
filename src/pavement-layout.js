import {CatmullRomCurve3,Vector3} from 'three';
import {serviceRoadCenterline,serviceRoadArcs} from './winter-schedule.js';
import {taxiLaneZ} from './flight-plan.js';

const runwayZ=-3;
const runwaySouth=.55;
const taxiHalfWidth=1.85;

function arc(cx,cz,r,start,end,halfWidth) {
  const path=[];
  for(let i=0;i<=40;i++){
    const angle=start+(end-start)*i/40;
    path.push([cx+r*Math.cos(angle),cz+r*Math.sin(angle)]);
  }
  return {path,halfWidth};
}

function fitConnector({name,path}) {
  // Survey ways can run in either direction. Match their far endpoints to
  // Alpha after the diorama's independent compression of runway and apron.
  const points=path.slice();
  if(Math.abs(points[0][1]-runwayZ)>Math.abs(points.at(-1)[1]-runwayZ))points.reverse();
  const start=points[0][1],span=points.at(-1)[1]-start;
  if(span<=0)throw new RangeError('Taxiway connector must join two distinct lanes');
  const fitted=points.map(([x,z])=>[x,runwayZ+(z-start)/span*(taxiLaneZ(x)-runwayZ)]);
  return {name,path:fitted,halfWidth:.73};
}

function nearPath(x,z,path,radius) {
  for(let i=1;i<path.length;i++){
    const [ax,az]=path[i-1],[bx,bz]=path[i],dx=bx-ax,dz=bz-az;
    const length2=dx*dx+dz*dz;
    const t=length2?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/length2)):0;
    if((x-ax-t*dx)**2+(z-az-t*dz)**2<=radius*radius)return true;
  }
  return false;
}

const serviceCurve=new CatmullRomCurve3(serviceRoadCenterline.map(([x,z])=>new Vector3(x,0,z)));
export const serviceRibbons=[
  {path:serviceCurve.getPoints(46).map(p=>[p.x,p.z]),halfWidth:1.48},
  ...serviceRoadArcs.map(a=>{
    const path=Array.from({length:49},(_,i)=>{
      const angle=a.start+(a.end-a.start)*i/48;
      return [a.x+a.rx*Math.cos(angle),a.z+a.rz*Math.sin(angle)];
    });
    return {path,halfWidth:1.62};
  })
];

export function createPavementLayout(connectors=[]) {
  const mapped=connectors.map(fitConnector);
  const turns=[
    arc(67,2,5,-Math.PI/2,Math.PI/2,2),
    arc(-79,2,5,Math.PI/2,3*Math.PI/2,2),
    ...[0,25].map(gate=>arc(gate-7.55,4.55,7.55,-Math.PI/2,0,1.46))
  ];
  const links=[...mapped,...turns];
  const parallelEnd=Math.max(76,...mapped.map(c=>c.path.at(-1)[0]));
  const parallel=[];
  for(let x=-84;x<parallelEnd;x++)parallel.push([x,taxiLaneZ(x)]);
  parallel.push([parallelEnd,taxiLaneZ(parallelEnd)]);
  function inConnector(x,z,margin=0){return links.some(c=>nearPath(x,z,c.path,c.halfWidth+margin));}
  function opening(x,z,margin=0){
    return inConnector(x,z,margin)||serviceRibbons.some(r=>nearPath(x,z,r.path,r.halfWidth+margin));
  }
  function paved(x,z,margin=0){
    if(Math.abs(x)<=93+margin&&z>=-6.55-margin&&z<=runwaySouth+margin)return true;
    if(Math.abs(x)<=43.8+margin&&z>=4.65-margin&&z<=29.5+margin)return true;
    return nearPath(x,z,parallel,taxiHalfWidth+margin)||opening(x,z,margin);
  }
  // Keep the entire sign clear, including its ends between closely spaced turns.
  function signSite(path){
    const p=path.reduce((best,pt)=>Math.abs(pt[1]-2)<Math.abs(best[1]-2)?pt:best);
    for(let distance=1.75;distance<=12;distance+=.25)for(const side of [1,-1]){
      const x=p[0]+side*distance,z=(runwaySouth+taxiLaneZ(x)-taxiHalfWidth)/2;
      if([-1,-.5,0,.5,1].every(offset=>!paved(x+offset,z,.40)))return [x,z];
    }
    return null;
  }
  return {mapped,turns,links,parallel,parallelEnd,opening,paved,signSite};
}

function trace(ctx,points){
  ctx.beginPath();ctx.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
}

export function asphaltMask(width,height,scale,layout){
  const mask=document.createElement('canvas');mask.width=width;mask.height=height;
  const ctx=mask.getContext('2d');
  ctx.setTransform(scale,0,0,scale,100*scale,11*scale);
  ctx.fillStyle=ctx.strokeStyle='#fff';ctx.lineJoin=ctx.lineCap='round';
  ctx.beginPath();ctx.roundRect(-93,-6.55,186,7.1,.5);ctx.fill();
  ctx.beginPath();ctx.roundRect(-43.8,4.65,87.6,24.85,1.4);ctx.fill();
  // Source-over makes a true union. A reversed survey line or an overlapping
  // turn can add asphalt but cannot subtract from the runway beneath it.
  trace(ctx,layout.parallel);ctx.lineWidth=2*taxiHalfWidth;ctx.stroke();
  for(const link of layout.links){trace(ctx,link.path);ctx.lineWidth=2*link.halfWidth;ctx.stroke();}
  return mask;
}
