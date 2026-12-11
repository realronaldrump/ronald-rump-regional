import * as T from 'three';

// The cab furniture is authored in the building's original drafting coordinates.
// One rigid transform relocates and rotates the entire assembly, its eye, and
// its rooftop optical beacon together. X increases towards the 33 end.
// The visible finish and the load-bearing octagon occupy adjacent layers.
// Sharing the top face produces view-dependent Z-fighting inside the cab.
export const cabFloorY=12.595;
export const cabFinishDepth=.05;
export const cabDeckTop=cabFloorY-cabFinishDepth;
export const cabDeckBase=12.44;
const original=new T.Vector3(39.2,0,24.46),axis=new T.Vector3(0,1,0),angle=-2.09;
export const miniatureTowerSite=new T.Vector3(-67,0,23.7);
export function towerWorldPoint(x,y,z){
  return new T.Vector3(x,y,z).sub(original).applyAxisAngle(axis,angle).add(miniatureTowerSite);
}
export function towerWorldDirection(x,y,z){return new T.Vector3(x,y,z).applyAxisAngle(axis,angle).normalize();}
export function towerDraftPoint(target,world){return target.copy(world).sub(miniatureTowerSite).applyAxisAngle(axis,-angle).add(original);}
export function mountMiniatureTower(parent){
  const placement=new T.Group(),drawing=new T.Group();
  placement.name='Aspen control tower · north of Atlantic Aviation';placement.position.copy(miniatureTowerSite);placement.rotation.y=angle;
  drawing.position.copy(original).multiplyScalar(-1);placement.add(drawing);parent.add(placement);return drawing;
}
