// One immutable manifest per arriving/departing rotation. The phase marks the
// instant the base of a case crosses the sill of the corresponding belt hatch.
const caseColors=['#426579','#b9905e','#a35445','#403c40','#728483','#52634f','#835a68','#827950','#455a80'];
const manifests=Array.from({length:3},(_,gateIndex)=>
  Array.from({length:9},(_,travelerIndex)=>Object.freeze({
    id:'A'+(gateIndex+1)+'-'+String(travelerIndex+1).padStart(2,'0'),
    gateIndex,travelerIndex,color:caseColors[travelerIndex],
    inboundHandoff:170+travelerIndex*1.03,
    outboundHandoff:182+travelerIndex*1.03
  })));
export const checkedBag=(gateIndex,travelerIndex)=>manifests[gateIndex]?.[travelerIndex];
