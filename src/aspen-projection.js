// Same projected frame, vertical datum and elevation decoding as ASE Flight Tracker.
export const ASPEN_REFERENCE={lon:-106.8695,lat:39.2225,mx:86190,my:111030,base:2300};
export const projectAspen=(lon,lat)=>[(lon-ASPEN_REFERENCE.lon)*ASPEN_REFERENCE.mx,(ASPEN_REFERENCE.lat-lat)*ASPEN_REFERENCE.my];
export const runwayEnds=[projectAspen(-106.8731667,39.2321851),projectAspen(-106.863336,39.2115913)];
export const runwayLength=Math.hypot(runwayEnds[1][0]-runwayEnds[0][0],runwayEnds[1][1]-runwayEnds[0][1]);
const alongX=(runwayEnds[1][0]-runwayEnds[0][0])/runwayLength;
const alongZ=(runwayEnds[1][1]-runwayEnds[0][1])/runwayLength;
export function runwayPoint(station,right){return [runwayEnds[0][0]+alongX*station-alongZ*right,runwayEnds[0][1]+alongZ*station+alongX*right];}
export function runwayFrame(x,z){const dx=x-runwayEnds[0][0],dz=z-runwayEnds[0][1];return [dx*alongX+dz*alongZ,-dx*alongZ+dz*alongX];}
export function sampleElevation(grid,x,z){
  const {n,half,step,data}=grid;
  const col=Math.max(0,Math.min(n-1,(x+half)/step)),row=Math.max(0,Math.min(n-1,(z+half)/step));
  const i=Math.min(n-2,Math.floor(col)),j=Math.min(n-2,Math.floor(row)),u=col-i,v=row-j,k=j*n+i;
  return .1*((1-u)*((1-v)*data[k]+v*data[k+n])+u*((1-v)*data[k+1]+v*data[k+n+1]));
}
export function terrainSampler(layers){
  return (x,z)=>{
    const radius=Math.max(Math.abs(x),Math.abs(z));let i=0;
    while(i<layers.length-1&&radius>layers[i].half)i++;
    const grid=layers[i],fine=sampleElevation(grid,x,z),next=layers[i+1];
    if(!next)return fine;
    const blend=Math.max(0,1-(grid.half-radius)/(2*next.step));
    return blend?fine+(sampleElevation(next,x,z)-fine)*blend:fine;
  };
}

// A display cut, independent of the geodetic mapping. Coordinates inside
// the slab are unmodified; only the outer terrain grid follows this perimeter.
export const cut={cx:320,cz:-32,hx:2208,hz:2144};
function perimeterScale(a,b){
  const theta=Math.atan2(b,a);
  return Math.pow(a**4+b**4,-.25)*(1+.020*Math.sin(theta*7+.5)+.010*Math.cos(theta*13)+.005*Math.cos(theta*27+1)+.0035*Math.sin(theta*79+.6)+.0015*Math.cos(theta*149));
}
export function insideAspenCut(x,z,pad=0){
  const a=(x-cut.cx)/(cut.hx-pad),b=(z-cut.cz)/(cut.hz-pad),r=Math.max(Math.abs(a),Math.abs(b));
  return r<.55||r<=perimeterScale(a/r,b/r);
}
export function alpineGridPoint(u,v){
  const r=Math.max(Math.abs(u),Math.abs(v));let factor=1;
  if(r>.55){const t=Math.min(1,(r-.55)/.45);factor+=(perimeterScale(u/r,v/r)-1)*t*t*(3-2*t);}
  return [cut.cx+u*cut.hx*factor,cut.cz+v*cut.hz*factor];
}
