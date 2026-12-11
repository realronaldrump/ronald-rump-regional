// The storm travels east-southeast across a compressed winter evening. The
// integral of its local snow rate drives deposition, even when a view is skipped.
import {WINTER_PERIOD} from './winter-schedule.js';

export const FRONT_START=-178;
export const FRONT_SPEED=4.9;
export const FRONT_SLOPE=.76;
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(t)=>Math.min(1,Math.max(0,t));
function ease(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t);}
export function stormTime(time){return (time%WINTER_PERIOD+WINTER_PERIOD)%WINTER_PERIOD;}
export function stormAxis(x,z){return x+z*FRONT_SLOPE;}
export function stormDistance(time,x,z){return FRONT_START+stormTime(time)*FRONT_SPEED-stormAxis(x,z);}
export function snowfallAt(distance){
  return ease(-48,-8,distance)*(1-ease(11,90,distance));
}
// Primitive of smoothstep on [0,1]. This keeps the snow already deposited
// on the east end when the first east-to-west pass starts in light snowfall.
function integral(t){t=clamp(t);return t*t*t*(1-t*.5);}
export function stormDeposit(d){
  const rise=40*integral((d+48)/40);
  const body=Math.max(0,Math.min(19,d+8));
  const tail=clamp((d-11)/79);
  return (rise+body+79*(tail-integral(tail)))/78.5;
}
export function weatherAt(time,x=0,z=-3){
  const phase=stormTime(time),distance=stormDistance(time,x,z),onset=ease(0,6,phase),snowfall=snowfallAt(distance)*onset;
  const gust=onset*ease(-92,-28,distance)*(1-ease(37,155,distance));
  const gustWave=.52*Math.sin(time*.41+x*.017)+.29*Math.sin(time*.67+z*.073)+.19*Math.cos(time*.16);
  const windMph=6.2+1.2*Math.sin(phase*2*Math.PI*5/WINTER_PERIOD)+gust*(13.5+3.2*gustWave+3.6*snowfall);
  const windFromDegrees=lerp(224+5*Math.sin(phase*2*Math.PI*3/WINTER_PERIOD),297+7*gustWave,gust);
  // Bare treated surfaces gradually lose loose powder to compaction and wind.
  // Snow stored in the plowed edge banks has a separately modeled lifetime.
  const coldRetention=1-ease(164,427,phase);
  const accumulation=.035+.91*stormDeposit(distance)*coldRetention;
  const visibilityMiles=1/(.17+3.9*Math.pow(snowfall,1.35)+.12*gust);
  return {phase,snowfall,accumulation,gust,windMph,windFromDegrees,visibilityMiles,
    label:snowfall>.63?'Snow squall':snowfall>.09?'Snow showers':gust>.47?'Gusty':'Clear'};
}
