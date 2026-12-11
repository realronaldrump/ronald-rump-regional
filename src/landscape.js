import * as THREE from 'three';
import {createTerrain,height,randomSource} from './landTerrain.js';
import {createForest} from './landForest.js';
import {settlement} from './landSettlement.js';
import {alpineRock} from './landGeology.js';
import {watershed} from './landWatershed.js';
import {addButtermilk} from './land-buttermilk.js';
import {ecology} from './landEcology.js';

function haze(scene) {
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
  const ctx=canvas.getContext('2d'),rand=randomSource(2514);
  for(let i=0;i<95;i++){
    const x=40+rand()*177,y=45+rand()*36,r=8+rand()*18;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'rgba(234,239,248,.115)');g.addColorStop(1,'rgba(225,235,245,0)');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const wisps=[];
  [[-57,-33,13,46,8],[21,-38,15,50,7],[67,-32,12,38,7],[-6,-29,9,44,5]].forEach(([x,z,y,w,h],i)=>{
    const m=new THREE.SpriteMaterial({map,color:'#c0cee0',opacity:.095+(i%2)*.014,depthWrite:false});
    const sprite=new THREE.Sprite(m);sprite.name='Valley inversion';sprite.position.set(x,y,z);
    sprite.scale.set(w,h,1);scene.add(sprite);wisps.push({sprite,x,y,z});
  });
  return t=>wisps.forEach(({sprite,x,z},i)=>{
    sprite.position.x=x+Math.sin(t*.012+i)*2.2;
    sprite.position.z=z+Math.sin(t*.009+1.2*i)*.7;
  });
}
export function createLandscape(scene,lights) {
  const bedrock=createTerrain(scene);alpineRock(scene,bedrock);
  const current=watershed(scene);
  const village=settlement(scene,lights),foliageDetail=createForest(scene,village.occupied);
  const lift=addButtermilk(scene,lights),fog=haze(scene),life=ecology(scene,village.occupied);
  return {height,update(t,flights,camera){village.update(t,flights);lift(t);foliageDetail(camera);current(t);life(t,camera);fog(t);}};
}
