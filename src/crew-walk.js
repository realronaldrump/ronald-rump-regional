// Shared by the walking actor and the historical sole impressions on an event seek.
export function walkaround(phase,gx){
  if(phase<130||phase>151)return null;
  const points=[[4.45,26.72],[4.44,25.55],[1.51,25.42],[.79,24.04]],lengths=[1.17,2.94,1.56];
  const outward=phase<141,progress=outward?Math.min(1,(phase-130)/7.6):Math.max(0,1-(phase-142)/8.8);
  let remain=Math.min(1,Math.max(0,progress))*5.67,j=0;
  while(j<2&&remain>lengths[j])remain-=lengths[j++];
  const a=points[j],b=points[j+1],u=Math.min(1,remain/lengths[j]);
  return {x:gx+a[0]+(b[0]-a[0])*u,z:a[1]+(b[1]-a[1])*u,
    yaw:-Math.atan2(b[1]-a[1],b[0]-a[0])+(outward?0:Math.PI),walk:phase<137.6||phase>142?.86:0};
}
