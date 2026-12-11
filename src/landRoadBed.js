import * as T from 'three';

const V=(x,z)=>new T.Vector3(x,0,z);
const approaches=[[
 [-106,11],[-92,14],[-81,24],[-78,37],[-66,45],[-54,44],[-48,39.8],[-44.6,36]
],[
 [105,10],[90,14],[82,21],[89,34],[81,45],[64,46],[54,42],[48.2,39],[44.6,36]
]];
export const lanes=approaches.map(points=>new T.CatmullRomCurve3(points.map(p=>V(...p))));
export const doorZ=side=>side<0?40.25:41.95;
export const curbLoops=[-1,1].map(side=>{
  const door=doorZ(side);
  return new T.CatmullRomCurve3([[44.6,36],[41.3,33.6],[38.9,33.25],[37.45,35.4],[37.42,door],[38.6,door+2.5],[40.85,door+2.77],[43.05,door+1.34],[44.5,door-1.06]].map(([x,z])=>V(x*side,z)),true);
});
const bins=new Map(),key=(x,z)=>Math.floor(x/6)+','+Math.floor(z/6);
for (const path of [...lanes,...curbLoops]){
  const points=path.getSpacedPoints(Math.ceil(path.getLength()/.48));
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
    const seg={x:a.x,z:a.z,dx,dz,inv:1/(dx*dx+dz*dz)};
    for(let bx=Math.floor((Math.min(a.x,b.x)-2.5)/6);bx<=Math.floor((Math.max(a.x,b.x)+2.5)/6);bx++)
      for(let bz=Math.floor((Math.min(a.z,b.z)-2.5)/6);bz<=Math.floor((Math.max(a.z,b.z)+2.5)/6);bz++){
        const id=bx+','+bz;if(!bins.has(id))bins.set(id,[]);bins.get(id).push(seg);
      }
  }
}
export function roadCut(x,z,existing,baseHeight){
  const choices=bins.get(key(x,z));if(!choices)return existing;
  let best=5.2,cx=0,cz=0;
  for(const s of choices){
    const t=Math.max(0,Math.min(1,((x-s.x)*s.dx+(z-s.z)*s.dz)*s.inv));
    const px=s.x+t*s.dx,pz=s.z+t*s.dz,d=(x-px)**2+(z-pz)**2;
    if(d<best){best=d;cx=px;cz=pz;}
  }
  if(best>=5.2)return existing;
  const d=Math.sqrt(best),u=Math.max(0,Math.min(1,(d-.91)/1.35));
  const shoulder=.15*Math.exp(-((d-1.12)**2)/.089);
  return T.MathUtils.lerp(baseHeight(cx,cz)-.02,existing,u*u*(3-2*u))+shoulder;
}
