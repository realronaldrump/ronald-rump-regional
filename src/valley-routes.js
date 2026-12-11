// Site plan for the scale model. +X points along the runway toward Aspen;
// the ski area climbs the west/south-side mountain and CO 82 follows the east bench.
import * as T from 'three';
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
export const eastRoadZ=x=>53.1+5.85*Math.exp(-((x/35)**4))+1.85*Math.cos(x*.045+.8)-3.9*(Math.abs(x)/103)**3+.93*Math.sin(x*.083);
export const eastGrade=x=>.18+.068*(Math.sqrt(x*x+121)-11)+.22*Math.sin(x*.046);
const junctions=[[-71,-63,44.8],[71,63,46.2]];
export function roadAccess(side,u){
  const [a,b,z]=junctions[side<0?0:1],q=u*u*(3-2*u);
  return [a+(b-a)*u+.65*side*Math.sin(u*Math.PI),eastRoadZ(a)*(1-q)+z*q];
}
const ramps=[];
for(const s of [-1,1])for(let i=0;i<31;i++){const a=roadAccess(s,i/31),b=roadAccess(s,(i+1)/31);ramps.push([a,b]);}
function distTo(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a[0]-dx*u,z-a[1]-dz*u);}
export function eastRoadReserved(x,z){
  if(z<40)return false;
  if(Math.abs(x)<102&&Math.abs(z-eastRoadZ(x))<3.35)return true;
  return Math.abs(Math.abs(x)-67)<7&&ramps.some(([a,b])=>distTo(x,z,a,b)<1.4);
}
export function eastRoadCut(x,z,base){
  const distance=Math.abs(z-eastRoadZ(x));if(distance>6.5||Math.abs(x)>101||Math.abs(x)<32)return base;
  const shoulder=1-smooth(2.8,6.5,distance),portal=1-smooth(95.8,99.1,Math.abs(x));
  return T.MathUtils.lerp(base,eastGrade(x),shoulder*portal);
}
const plans=[
  [[67.8,-50.5],[65,-47.4],[63.2,-44.5],[60.1,-42],[56.2,-39.6],[56.5,-37.3],[60.5,-34.6],[62.4,-32.1],[69.8,-29.2],[78.7,-28.5],[85.7,-28.0],[90.2,-26.9]],
  [[68.4,-50.6],[72.3,-48.6],[74.8,-47.2],[74.0,-44.0],[74.0,-41.1],[71.8,-38.9],[71.4,-36.4],[75.2,-33.2],[78.7,-30.6],[85.7,-28.0],[90.2,-26.9]],
  [[67.0,-49.6],[63.8,-50.0],[58.6,-48.99],[54.5,-46.7],[51.0,-43.8],[51.8,-41.2],[56.2,-39.6]]
];
export const skiRoutes=plans.map(points=>new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),false,'centripetal'));
export const liftBase=[89.1,-26.9],liftTop=[68.4,-50.5];
const cells=new Map();
function binId(x,z){return Math.floor(x/3)*61+Math.floor(z/3);}
skiRoutes.forEach((curve,n)=>{
  const ps=curve.getSpacedPoints(80),w=[2.05,1.58,1.37][n];
  for(let i=1;i<ps.length;i++){
    const a=[ps[i-1].x,ps[i-1].z],b=[ps[i].x,ps[i].z],heading=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const seg={a,b,w,heading};
    for(let x=Math.floor((Math.min(a[0],b[0])-w-2.28)/3);x<=Math.floor((Math.max(a[0],b[0])+w+2.28)/3);x++)for(let z=Math.floor((Math.min(a[1],b[1])-w-2.28)/3);z<=Math.floor((Math.max(a[1],b[1])+w+2.28)/3);z++){
      const id=x*61+z;if(!cells.has(id))cells.set(id,[]);cells.get(id).push(seg);
    }
  }
});
export function trailAt(x,z,shoulder=.46){
  let weight=0,direction=0;
  for(const seg of cells.get(binId(x,z))||[]){
    const dist=distTo(x,z,seg.a,seg.b),w=1-smooth(seg.w-.27,seg.w+shoulder,dist);
    if(w>weight){weight=w;direction=seg.heading;}
  }
  return [weight,direction];
}
// A continuous grade through the two traverses and their confluence. The
// base sits above the creek crossing. Blend a broad shoulder into the raw
// relief outside each run without carrying the rock ribs across ski tracks.
export function gradePiste(x,z,existing){
  const [coverage]=trailAt(x,z,2.24);
  if(!coverage)return existing;
  const reach=90.2-x;
  const grade=.49+Math.max(0,-26.9-z)*1.146+reach*.158*(1-.84*smooth(26,40,reach));
  const shallow=.04*Math.sin(x*.9+z*.78);
  return T.MathUtils.lerp(existing,grade+shallow,coverage);
}
export function skiReserved(x,z){
  if(x<47||x>94||z< -55||z> -23)return false;
  return trailAt(x,z)[0]>.03||distTo(x,z,liftBase,liftTop)<1.65||Math.hypot(x-liftBase[0],z-liftBase[1])<3.3||Math.hypot(x-liftTop[0],z-liftTop[1])<2.7;
}
export function operationsReserved(x,z){return (x>=-72&&x<=-62.7&&z>=19&&z<=29)||(x>3.2&&x<13.2&&z> -16.7&&z< -11.4);}
export function villageClearance(x,z){return eastRoadReserved(x,z)||skiReserved(x,z)||operationsReserved(x,z);}
export function skiAtlas(){
  const width=256,height=160,data=new Uint8Array(width*height*4);
  for(let i=0;i<width;i++)for(let j=0;j<height;j++){
    const [weight,angle]=trailAt(46+(i+.5)*49/width,-55+(j+.5)*33/height),k=4*(i+j*width);
    data[k]=Math.round(weight*255);data[k+1]=Math.round((.5+.5*Math.cos(angle))*255);data[k+2]=Math.round((.5+.5*Math.sin(angle))*255);data[k+3]=255;
  }
  const t=new T.DataTexture(data,width,height);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
