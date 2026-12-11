import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {projectPlan,unprojectPlan,createMiniatureTracks} from '../src/miniature-map.js';
import {projectAspen,runwayEnds,runwayLength,runwayPoint} from '../src/aspen-projection.js';
import {miniatureTowerSite} from '../src/miniature-tower-frame.js';
import {createAspenTraffic} from '../src/aspen-traffic.js';

const near=(a,b,tolerance=.000001)=>assert.ok(Math.abs(a-b)<tolerance,`${a} != ${b} (tolerance ${tolerance})`);
test('both surveyed runway thresholds land on their corresponding model threshold',()=>{
  const [north,south]=runwayEnds;
  const northArt=projectPlan(...north),southArt=projectPlan(...south);
  near(northArt[0],-92);near(northArt[1],-3);near(southArt[0],92);near(southArt[1],-3);
});
test('surveyed tower, terminal and Atlantic FBO occupy their intended cutaway sites',()=>{
  const [x,z]=projectPlan(96.8,-360.4);
  near(x,miniatureTowerSite.x,.08);near(z,miniatureTowerSite.z,.08);
  const [hx,hz]=projectPlan(243.4,-70.8);
  assert.ok(Math.abs(hx+54.3)<1.2&&Math.abs(hz-26.35)<4.55);
  const [tx,tz]=projectPlan(435,318);assert.ok(tx>=-33&&tx<=33&&tz>=26&&tz<=45);
});
test('miniature inverse preserves survey coordinates near interpolation boundaries and regional compression',()=>{
  for(const station of [-59000,-4000,-.01,0,400,813,1138,1501,1625,1723,runwayLength,runwayLength+.1,runwayLength+56000]){
    for(const offset of [-45000,-910,-310,-210,-170,-138,-95,-.001,0,37,815,42000]){
      const real=runwayPoint(station,offset),art=projectPlan(...real),back=unprojectPlan(...art);
      near(back[0],real[0]);near(back[1],real[1]);
    }
  }
});
test('actual observed mesh follows local bearing and keeps its source altitude independent of the display relief',()=>{
  const testPoint=projectAspen(-106.868,39.221),heading=145,angle=heading*Math.PI/180;
  const model=new Group(),scene=new Group(),tracks=createMiniatureTracks(scene,()=>64,()=>.32);
  model.rotation.y=-angle;model.position.set(testPoint[0],64+67,testPoint[1]);
  const observation={id:'ab1234',callsign:'Test',heading,ground:false,altFt:(2300+131)/.3048,position:model.position,model};
  const [placed]=tracks.update([observation]);
  scene.updateMatrixWorld(true);
  const center=model.getWorldPosition(new Vector3());near(center.distanceTo(placed.position),0);
  const tip=model.localToWorld(new Vector3(0,0,-1)).sub(center).setY(0).normalize();
  const p=projectPlan(...testPoint),q=projectPlan(testPoint[0]+Math.sin(angle)*2,testPoint[1]-Math.cos(angle)*2);
  const expected=new Vector3(q[0]-p[0],0,q[1]-p[1]).normalize();assert.ok(tip.dot(expected)>.9999);
  near(placed.geographic.position.y,131);near(placed.altFt,observation.altFt);
  tracks.update([]);assert.equal(scene.children.length,0);
});
test('losing only the airborne altitude removes a previously rendered real aircraft from the miniature',async()=>{
  let epoch=20000;
  const track={id:'ac1',lat:39.22,lon:-106.868,seen:epoch,call:'TEST',type:'C172',ground:false,altFt:9250,speed:105,heading:128};
  let snapshot={now:epoch,traffic:{at:epoch,aircraft:[track]},flights:[],source:{failed:false}};
  const provider=createAspenTraffic(new Group(),()=>60,{now:()=>epoch,fetch:async path=>({ok:true,json:async()=>path.includes('weather')?{station:'KASE',observedAt:epoch}:snapshot})});
  const display=new Group(),project=createMiniatureTracks(display,()=>60,()=>0);
  provider.update(epoch);await new Promise(resolve=>setImmediate(resolve));epoch+=.1;provider.update(epoch);project.update(provider.aircraft);assert.equal(display.children.length,1);
  epoch+=10;snapshot={...snapshot,now:epoch,traffic:{at:epoch,aircraft:[{...track,seen:epoch,altFt:null}]}};
  provider.update(epoch);await new Promise(resolve=>setImmediate(resolve));epoch+=.1;provider.update(epoch);project.update(provider.aircraft);
  assert.equal(provider.unlocated.length,1);assert.equal(provider.aircraft.length,0);assert.equal(display.children.length,0);provider.dispose();
});
