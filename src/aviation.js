import * as T from 'three';
import {gates,schedule,updateFlightRecord} from './flight-plan.js';
import {makeAirframe,updateAirframe} from './airframe.js';
import {radialTexture} from './air-mesh.js';
import {makeStand,servicePopulation,tug,baggageTrailer} from './air-service.js';
import {baggageLogistics} from './air-logistics.js';
import {smokeEffect,groundLight,heatEffects} from './air-effects.js';

export function createAviation(scene,traceWalker) {
  const effects=smokeEffect(scene), population=servicePopulation(scene), glow=radialTexture();
  population.traceWalker=traceWalker;
  const flights=schedule.map((livery,i)=>{
    const model=makeAirframe(livery,glow);
    scene.add(model.root);
    const f={...livery,gate:'A'+(i+1),gateIndex:i,gateX:gates[i],position:new T.Vector3(),group:model.root,model};
    f.stand=makeStand(scene,gates[i],i);
    f.groundLight=groundLight(scene,glow);
    f.heat=heatEffects(model);
    return f;
  });
  const logistics=baggageLogistics(scene,tug,baggageTrailer);
  function update(seconds,camera){
    population.begin();
    for(const f of flights){
      updateFlightRecord(f,seconds);
      updateAirframe(f,seconds,camera);
      f.stand(f,population,seconds,camera);
      f.model.detail(f,seconds,camera);
      f.groundLight(f);
      f.heat(f,seconds);
    }
    logistics(flights,population,seconds);population.end();effects(flights);
  }
  update(0);
  return {flights,update};
}
