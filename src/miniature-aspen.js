import * as T from 'three';
import {addSardyFieldMarker} from './aspen-sign.js';
import {practicalLights} from './practical-lights.js';
import {footprint} from './landTerrain.js';
import {createLandscape} from './landscape.js';
import {createAirfield} from './airfield.js';
import {addWinterPerimeter} from './airfield-winter.js';
import {createTerminal} from './terminal.js';
import {createAviation} from './aviation.js';
import {createWorkshops} from './field-workshops.js';
import {createRampDetails,addApronBeams} from './ramp-details.js';
import {createRadarAntenna} from './radar.js';
import {createWeather,weatherAt} from './weather.js';
import {createEveningTraces} from './evening-traces.js';
import {winterState} from './winter-schedule.js';
import {towerHorizon} from './tower-horizon.js';
import {towerWorldPoint,towerWorldDirection} from './miniature-tower-frame.js';
import {loadMiniatureSurvey,createMiniatureTracks,projectPlan,unprojectPlan} from './miniature-map.js';
import {samplePosition} from './flight-plan.js';
import {runwayFrame,runwayLength} from './aspen-projection.js';
import {createSurveillance,FIELD_ELEVATION,FEET_PER_UNIT} from './surveillance.js';
const v=(x,y,z)=>new T.Vector3(x,y,z);
const gaImports=import.meta.glob('./diorama-ga.js');
export async function createMiniatureAspen(scene,renderer,radarTexture){
  const survey=await loadMiniatureSurvey();
  const connectors=survey.features.filter(f=>f.kind==='taxiway'&&/^A[1-9]$/.test(f.name||'')).map(f=>{
    const path=f.points.map(p=>projectPlan(...p));
    return {name:f.name,path};
  });
  const lights=practicalLights(scene);
  const land=createLandscape(scene,lights),airfield=createAirfield(scene,connectors,lights);
  addSardyFieldMarker(scene,land.height);
  const terminalFootprint=survey.features.find(feature=>feature.kind==='terminal')?.points;
  const terminal=createTerminal(scene,{radarTexture,liveClock:true,terminalFootprint,lights});
  const history=createEveningTraces(scene,airfield.pavementMaterial);
  const exercise=new T.Group();exercise.name='Simulated airport activity';scene.add(exercise);
  const apron=new T.Group();exercise.add(apron);
  const activity=new T.Group();exercise.add(activity);
  const workshops=createWorkshops(scene,{activityLayer:activity}),details=createRampDetails(scene,airfield.layout);
  addApronBeams(scene);addWinterPerimeter(scene,airfield.layout);const antenna=createRadarAntenna(scene);
  const weather=createWeather(scene,renderer),horizon=towerHorizon(scene,survey.groundHeight);
  const updateLamps=lights.finish();
  const observedProjection=createMiniatureTracks(scene,survey.groundHeight,land.height);
  const sweep=createSurveillance();let deferredCycle=null;
  const ref=unprojectPlan(0,0),north=projectPlan(ref[0],ref[1]-8);
  const northBearing=Math.atan2(north[0],-north[1]);
  const clearedLabels=new Set();let ga=null,ops=null,enabled=false,clock=0,simulated=[],scans=[],observed=[],winter=winterState(0),vPrev=v(0,0,0),vNext=v(0,0,0);
  const emptyGates=[0,1,2].map(i=>({id:'—',gateIndex:i,gate:'A'+(i+1),t:232,phase:'',boarding:-1,deplaning:-1}));
  const eye=towerWorldPoint(38.78,13.42,24.32),forward=towerWorldDirection(-.85,-.18,-.50);
  function setMixed(on){enabled=on;history.setVisible(on);exercise.visible=on;
    if(on&&!ops){ops=createAviation(apron,history.traceWalker);
      const load=gaImports['./diorama-ga.js'];if(load)load().then(m=>{ga=m.createDioramaGA(exercise);});}
    if(!on){deferredCycle=null;simulated=[];scans=[];clearedLabels.clear();ga?.update(clock,[],false);}

  }
  function fromFlight(f){
    samplePosition(f.t-.1,f.gateIndex,vPrev);samplePosition(f.t+.1,f.gateIndex,vNext);
    return {id:'SIM-'+f.id,callsign:f.id,type:f.type.includes('190')?'E190':'E75L',modelName:f.type,source:'simulated',
      position:f.position,geoPosition:null,model:f.group,heading:f.heading,gateIndex:f.gateIndex,airborne:f.airborne,
      ground:!f.airborne,phase:f.phase,stage:f.phase,t:f.t,speed:Math.round(Math.hypot(vNext.x-vPrev.x,vNext.z-vPrev.z)*12.5/.514444)};
  }
  function protect(f,observations,slotInUse){
    // Late ADS-B reports are authoritative. Yield the affected model before its
    // protection envelope overlaps a measured airplane; restore it on a new leg.
    const key=f.id,near=observations.some(o=>Math.abs(o.position.y-f.position.y)<5.5&&o.position.distanceToSquared(f.position)<14.5**2);
    if(near||(slotInUse&&(f.t<76||f.t>283&&f.t<329)))clearedLabels.add(key);
    else if(clearedLabels.has(key)&&(!f.airborne&&f.t>=114&&f.t<233||f.airborne&&f.t>342&&f.t<428))clearedLabels.delete(key);
    f.group.visible=!clearedLabels.has(key);return f.group.visible;
  }
  // Project the ridge and the perimeter of the slab, including the underside.
  // Fit both axes independently; the highest peak is not at the back corner.
  const bounds=[];
  for(let x=-111;x<=111;x+=2)for(let z=-64;z<=64;z+=2){
    if(z> -27&&z<62&&Math.abs(x)<109)continue;
    const [a,b]=footprint(x,z);
    bounds.push(v(a,land.height(a,b)+.7,b));
    if(Math.abs(x)>=109||Math.abs(z)>=62)bounds.push(v(a,-17,b));
  }
  function valleyPose(aspect,fov=32){
    const portrait=aspect<.85,normal=(portrait?v(-2.45,3.06,.29):v(-.48,.55,1)).normalize();
    return fitPose(bounds,v(0,0,0),normal,fov,aspect,portrait?.89:.88,portrait?.68:.758);
  }
  function terminalPose(aspect){
    const normal=(aspect<.8?v(-1.9,1.12,.62):v(-1.02,.66,.94)).normalize();
    const target=v(0,1.7,35);
    const points=terminal.roofOutline.map(([x,z])=>v(x,6.2,z));
    for(const x of [-35,35])points.push(v(x,.2,42),v(x,3.2,40),v(x,-3.4,44.5));
    return fitPose(points,target,normal,32,aspect,.88,.72);
  }
  function fitPose(points,target,normal,fov,aspect,width,height){
    const right=v(normal.z,0,-normal.x).normalize(),up=normal.clone().cross(right);
    const tanHalfFov=Math.tan(T.MathUtils.degToRad(fov/2));
    // Fit opposite perspective boundaries. The nearer entrance needs more
    // frame space than the one at the far end of the staggered building.
    function bounds(axis,slope){
      let high=-Infinity,low=Infinity;
      for(const world of points){
        const p=world.clone().sub(target),position=p.dot(axis),depth=p.dot(normal);
        high=Math.max(high,position+slope*depth);
        low=Math.min(low,position-slope*depth);
      }
      return {distance:(high-low)/(2*slope),center:(high+low)/2};
    }
    const h=bounds(right,tanHalfFov*aspect*width),vertical=bounds(up,tanHalfFov*height);
    target.addScaledVector(right,h.center).addScaledVector(up,vertical.center);
    return {target,offset:normal.multiplyScalar(Math.max(h.distance,vertical.distance))};
  }
  return {survey,northBearing,groundHeight:land.height,observedProjection,towerEye:eye,towerDirection:forward,valleyPose,terminalPose,
    horizon,targets:{
      runway:{target:v(-48,2,-3),offset:v(-39,8.2,12)},
      apron:{target:v(0,1.95,18),offset:v(12.8,5.3,-16.9)},
      checkin:{target:v(-21.76,1.23,38.56),offset:v(-4.35,.92,9.26)},
      baggage:{target:v(-1.58,-2.14,40.78),offset:v(-4.21,1.48,5.52)},
      utilities:{target:v(21.6,-2.26,43.44),offset:v(-6.57,1.88,8.44)},
      departures:{target:v(-32.8,1.54,40.18),offset:v(-8.3,1.1,-1.7)}},
    setMixed,jump(t){clock=t;winter=winterState(t);clearedLabels.clear();},
    get time(){return clock;},get winter(){return winter;},get weather(){return weatherAt(clock,0,0);},
    get observed(){return observed;},get simulated(){return simulated;},get radarSynthetic(){return scans;},get flights(){return ops?.flights||[];},get traces(){return history;},
    update(elapsed,camera,raw,now,view,metar){
      clock+=elapsed;observed=observedProjection.update(raw);
      const visual=enabled?clock:432;winter=winterState(visual);
      const slotInUse=raw.some(a=>{
        const [s,cross]=runwayFrame(a.position.x,a.position.z);
        const agl=a.position.y-survey.groundHeight(a.position.x,a.position.z);
        return Math.abs(cross)<(a.ground?47:240)&&s>(a.ground?-50:-2200)&&s<runwayLength+(a.ground?50:1600)&&(a.ground||agl<180);
      });
      const cycle=Math.floor(clock/456);
      if(enabled&&slotInUse&&winter.cycleTime<136)deferredCycle=cycle;
      const deferWork=enabled&&deferredCycle===cycle;
      if(deferWork){winter={...winterState(0),closed:false,stage:'yielding',cycleTime:winter.cycleTime};}
      const visibleWinter=enabled&&!deferWork?visual:432;
      if(enabled&&ops){
        history.begin(clock);ops.update(clock,camera);
        simulated=ops.flights.filter(f=>protect(f,observed,slotInUse)).map(fromFlight);
        if(ga){
          ga.update(clock,observed,true);
          for(const person of ga.walkers||[])history.traceWalker(person.x,person.z,0,person.gait,person.walk,person.id);
          simulated.push(...ga.aircraft);
        }
        sweep.update(clock,ops.flights);
        scans=simulated.map(f=>{
          const current=observedProjection.rawForSim(f);f.altFt=current.altFt;
          const hit=sweep.tracks.get(f.id.replace(/^SIM-/,''))?.[0];
          if(!hit)return current;
          const measured={...f,position:v(hit.x,(hit.altitude-FIELD_ELEVATION)/FEET_PER_UNIT+.088,hit.z),airborne:!hit.grounded};
          return {...observedProjection.rawForSim(measured),sampleClock:hit.time,speed:hit.speed};
        });
      }else{simulated=[];scans=[];}
      land.update(enabled?clock:now,observed.concat(simulated),camera);
      terminal.update(enabled?clock:now,enabled?ops.flights:emptyGates,camera,{observedOnly:!enabled,observations:observed});
      airfield.update(visual,enabled?ops.flights:observed,renderer.domElement.height,camera,winter,enabled?undefined:{time:now,observation:metar});
      details(camera);workshops(visibleWinter,camera,winter);if(enabled)history.update(clock,camera);
      antenna(enabled?clock:now);updateLamps(renderer);
      weather.update(visual,camera,view==='tower',winter);
    }};
}
