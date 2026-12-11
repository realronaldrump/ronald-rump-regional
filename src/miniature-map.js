import * as T from 'three';
import {projectAspen,runwayFrame,runwayPoint,runwayLength,terrainSampler} from './aspen-projection.js';

// Selective compression is confined to presentation. The source model and radar
// retain their original WGS84-derived east/south metres and measured altitudes.
const along=[[0,-92],[813,-67],[1138,-54],[1501,-25],[1625,0],[1723,25],[runwayLength,92]];
function linear(knots,x){
  let j=1;while(j<knots.length-1&&x>knots[j][0])j++;
  const [a,b]=knots[j-1],[c,d]=knots[j];return b+(x-a)*(d-b)/(c-a);
}
function lengthToArt(s){if(s<0)return -92-109*Math.log1p(-s/1430);if(s>runwayLength)return 92+109*Math.log1p((s-runwayLength)/1210);return linear(along,s);}
const inverseAlong=along.map(([a,b])=>[b,a]);
function artToLength(x){if(x< -92)return -1430*Math.expm1((-92-x)/109);if(x>92)return runwayLength+1210*Math.expm1((x-92)/109);return linear(inverseAlong,x);}
function crossAnchors(s){
  const row=linear([[0,114],[813,122],[1138,146],[1501,161.5],[1723,201],[runwayLength,199]],T.MathUtils.clamp(s,0,runwayLength));
  return [[0,-3],[95,6.8],[row,18],[row+38,31],[row+110,51]];
}
export function projectPlan(x,z){
  const [s,r]=runwayFrame(x,z),east=-r,knots=crossAnchors(s),last=knots.at(-1)[0];
  const cross=east<0?-3-48*Math.log1p(-east/420):east>last?51+79*Math.log1p((east-last)/680):linear(knots,east);
  return [lengthToArt(s),cross];
}
export function unprojectPlan(x,z){
  const s=artToLength(x),knots=crossAnchors(s);
  const east=z< -3?-420*Math.expm1((-3-z)/48):z>51?knots.at(-1)[0]+680*Math.expm1((z-51)/79):linear(knots.map(([a,b])=>[b,a]),z);
  return runwayPoint(s,-east);
}
export async function loadMiniatureSurvey(){
  async function load(url,binary=false){const r=await fetch(url);if(!r.ok)throw Error('Aspen terrain data unavailable');return binary?r.arrayBuffer():r.json();}
  const [meta,field]=await Promise.all([load('/aspen/terrain.json'),load('/aspen/field.json')]);
  const layers=await Promise.all(meta.layers.map(async l=>({...l,data:new Int16Array(await load('/aspen/'+l.name+'.i16',true))})));
  return {groundHeight:terrainSampler(layers),features:field.features.map(f=>({...f,points:f.points.map(p=>projectAspen(...p))})),runwayEnds:[runwayPoint(0,0),runwayPoint(runwayLength,0)]};
}
export function reliefHeight(sourceY){return Math.max(0,34*Math.asinh((sourceY-55)/950));}
export function createMiniatureTracks(scene,groundTrue,groundArt){
  const mounts=new Map(),axis=new T.Vector3(0,1,0);
  function artBase(x,z,sourceY){return Math.abs(x)<108&&Math.abs(z)<59?Math.max(0,groundArt(x,z)):reliefHeight(sourceY);}
  function project(a,out){
    const [x,z]=projectPlan(a.position.x,a.position.z),bed=groundTrue(a.position.x,a.position.z);
    const agl=a.ground?0:Math.max(0,a.position.y-bed);
    return out.set(x,artBase(x,z,bed)+.094+85*Math.asinh(agl/730),z);
  }
  function rawForSim(f){
    const [x,z]=unprojectPlan(f.position.x,f.position.z),ground=groundTrue(x,z),agl=Math.max(0,f.position.y-.088);
    const yaw=f.heading,dx=Number.isFinite(f.worldYaw)?-Math.sin(f.worldYaw):Math.cos(yaw),dz=Number.isFinite(f.worldYaw)?-Math.cos(f.worldYaw):-Math.sin(yaw),ahead=unprojectPlan(f.position.x+dx*.20,f.position.z+dz*.20);
    const heading=T.MathUtils.euclideanModulo(T.MathUtils.radToDeg(Math.atan2(ahead[0]-x,z-ahead[1])),360);
    return {...f,position:new T.Vector3(x,ground+730*Math.sinh(agl/85),z),heading,
      altFt:Math.round((2300+ground+730*Math.sinh(agl/85))/.3048),ground:!f.airborne};
  }
  return {project,rawForSim,update(raw){
    const active=new Set(),out=[];
    for(const a of raw){
      active.add(a.id);
      let m=mounts.get(a.id);
      if(!m||m.model!==a.model){
        m?.anchor.removeFromParent();
        const anchor=new T.Group();anchor.name='Observed '+a.callsign;scene.add(anchor);anchor.add(a.model);
        m={model:a.model,anchor,p:new T.Vector3(),record:{}};mounts.set(a.id,m);
      }
      project(a,m.p);
      const heading=Number.isFinite(a.heading)?T.MathUtils.degToRad(a.heading):0;
      const ahead=projectPlan(a.position.x+Math.sin(heading)*6,a.position.z-Math.cos(heading)*6);
      const paintedYaw=-Math.atan2(ahead[0]-m.p.x,m.p.z-ahead[1]);
      const turn=paintedYaw+heading,scale=.4;
      m.anchor.scale.setScalar(scale);m.anchor.rotation.y=turn;
      m.anchor.position.copy(a.position).multiplyScalar(-scale).applyAxisAngle(axis,turn).add(m.p);
      Object.assign(m.record,a,{physicalRange: Math.hypot(a.position.x-96,a.position.z+361,a.position.y-65),position:m.p,geographic:a,miniYaw:paintedYaw,miniScale:scale,model:m.model});
      out.push(m.record);
    }
    for(const [id,m] of mounts)if(!active.has(id)){m.anchor.removeFromParent();mounts.delete(id);}
    return out;
  }};
}
