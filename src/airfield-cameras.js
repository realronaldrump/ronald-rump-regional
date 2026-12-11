import {Vector3} from 'three';

const v=(x,y,z)=>new Vector3(x,y,z);
const onApron=a=>a.ground&&a.position.z>11&&a.position.z<24&&Math.abs(a.position.x)<34;
export function apronPose(records){
  const parked=records.find(onApron);
  if(parked)return {target:v(parked.position.x,1.98,parked.position.z),offset:v(12.8,5.3,-16.9)};
  return {target:v(-9,1.9,18),offset:v(-23,8,-24)};
}
export function flightOffset(a,aspect){
  if(a.source==='last'){
    // Keep the airfield in context behind a location marker. A plane-sized
    // close-up at these coordinates can put the lens inside the valley wall.
    const radial=v(a.position.x,0,a.position.z);
    const distance=Math.min(570,Math.max(140,radial.length()*1.3))/Math.max(.64,Math.min(aspect,1));
    if(radial.lengthSq()<1)radial.set(-1,0,1);
    return radial.normalize().setY(.86).normalize().multiplyScalar(distance);
  }
  const span=a.spec?Math.max(a.spec.length,a.spec.span)*.4:13.2;
  const radius=Math.max(5.1,span*1.92)*Math.max(1,.99/aspect);
  const high=a.position.y>25;
  // Airliners look best across the nose with the horizon still in view.
  // A parked aircraft is viewed from the apron, clear of the terminal wall.
  if(onApron(a))return v(.65,.34,-.79).normalize().multiplyScalar(radius);
  const yaw=a.miniYaw??a.worldYaw??(a.heading-Math.PI/2);
  const axis=Number.isFinite(yaw)?yaw:0;
  return v(.82,high?.354:.39,-.66).normalize().applyAxisAngle(v(0,1,0),axis).multiplyScalar(radius);
}

// Keep the simulation clock and traffic source entirely independent of the
// director. The next subject is selected from what is actually in the scene.
export function nextShot(records,winter,number,lastId){
  const observed=records.filter(a=>a.source==='observed'&&a.id!==lastId)
    .sort((a,b)=>a.physicalRange-b.physicalRange);
  const movement=records.find(a=>a.id!==lastId&&a.source==='simulated'&&
    /Final approach|Landing roll|Touchdown|Takeoff roll|Climb out/.test(a.phase)&&Math.abs(a.position.x)<132);
  const action=observed[0]?.physicalRange<5200?observed[0]:movement;
  if(number%2===0){
    if(action)return {id:action.id};
    if(winter?.plow.working&&lastId!=='plow')return {track:'plow',label:'Snow crew · Simulated'};
    if(observed.length)return {id:observed[0].id};
  }
  switch(number%10){
    case 0: case 5:return {view:'apron'};
    case 1:return {view:'runway'};
    case 2:return {label:'Atlantic Aviation',target:v(-53,1.6,19),offset:v(10,5.1,-14)};
    case 3:return {view:'checkin'};
    case 4:return {view:'terminal'};
    case 6:return {label:'Highway 82',target:v(-30,2,53),offset:v(-14,7.3,14.6)};
    case 7:return {label:'Buttermilk',target:v(76,12,-37),offset:v(22,19,45)};
    case 8:return {label:'Control tower',target:v(-67,11,23.7),offset:v(-9,5,-15)};
    default:return {view:'valley'};
  }
}
