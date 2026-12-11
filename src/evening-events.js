import {crewEventTimes} from './crew-incidents.js';
export const eveningEvents={
  squall:{title:'West-side squall',time:20,eye:[-78,30,61],target:[-38,6,-16]},
  plow:{title:'Runway snow crew',time:60,eye:[60,13,35],target:[35,.8,-3],track:'plow'},
  sorter:{title:'Baggage stoppage',time:crewEventTimes.sorter,eye:[-3.2,-1.48,44.2],target:[-1.2,-2.37,40.78]},
  tug:{title:'Tug changeover',time:crewEventTimes.tug,eye:[17.9,3.6,16.4],target:[12.4,.8,18.4]},
  wing:{title:'Wing treatment',time:48,eye:[11,6,7],target:[2.5,1.3,17]},
  tracks:{title:'Ramp traces',time:124,eye:[-17.8,2.4,22.9],target:[-22.9,.12,25.1]}
};
