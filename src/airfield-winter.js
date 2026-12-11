import * as T from 'three';
import {height,noise,randomSource} from './landTerrain.js';
import {Kit,canvasTexture} from './terminal-kit.js';
import {taxiLaneZ} from './flight-plan.js';

export function addWinterPerimeter(scene,layout) {
  const random=randomSource(9007),positions=[],colors=[],indices=[],ice=new T.Color('#bdc9d1'),slush=new T.Color('#827d77'),color=new T.Color();
  function windrow(start,end,edge,sign,base,allow=()=>true){
    const layers=7,steps=Math.ceil((end-start)/.31),offset=positions.length/3;
    for(let i=0;i<=steps;i++){
      const x=start+(end-start)*i/steps,root=edge(x),perlin=noise(x*.25,root*.37);
      const tapered=Math.min(1,i/5,(steps-i)/5),width=(.34+.91*perlin)*base*tapered;
      const raised=(.043+.27*perlin+.07*noise(x*1.4,root))*tapered*(allow(x)?1:0);
      for(let j=0;j<layers;j++){
        const u=j/(layers-1),z=root+sign*(width*(u-.08)+.084*Math.sin(x*1.54+root)+.062*(random()-.5));
        const y=height(x,z)+.035+raised*Math.sin(Math.PI*u)**.78*(.76+.34*random());
        positions.push(x,y,z);
        color.copy(slush).lerp(ice,Math.min(1,.31+u*.76+.36*(perlin-.5)+random()*.12));
        colors.push(color.r,color.g,color.b);
        if(j<layers-1&&i<steps&&allow(x)){
          const a=offset+i*layers+j;indices.push(a,a+1,a+layers,a+1,a+layers+1,a+layers);
        }
      }
    }
  }
  windrow(-92,92,()=>-6.77,-1,1.05);
  windrow(-92,92,()=>.78,1,.91,x=>!layout.opening(x,1.23,1.05));
  windrow(-80,-43,x=>taxiLaneZ(x)+2.08,1,.72,x=>x< -63&&!layout.opening(x,taxiLaneZ(x)+2.38,.90));
  windrow(44,layout.parallelEnd,x=>taxiLaneZ(x)+2.1,1,.74,x=>x>72&&!layout.opening(x,taxiLaneZ(x)+2.38,.90));
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));geom.setIndex(indices);geom.computeVertexNormals();
  const snow=new T.Mesh(geom,new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide}));
  snow.receiveShadow=true;snow.name='Plowed snow and grit along runway shoulders';scene.add(snow);
  // Diamond-wire fabric follows the grade behind the runway, with a gated
  // gap for the weather-station access. At panoramic scale just the posts resolve.
  const group=new T.Group(),kit=new Kit(group);scene.add(group);
  const map=canvasTexture(128,128,g=>{
    g.lineWidth=3.4;g.strokeStyle='#849299';
    for(let n=-1;n<=2;n++){g.beginPath();g.moveTo(n*128,0);g.lineTo(n*128+128,128);g.stroke();g.beginPath();g.moveTo(n*128,0);g.lineTo(n*128-128,128);g.stroke();}
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=2;
  const pos=[],uv=[],ii=[];
  for(let x=-91;x<91;x+=2.7){
    const z=-11.65+.32*Math.sin(x*.088),next=x+2.7,zz=-11.65+.32*Math.sin(next*.088),y=height(x,z),yy=height(next,zz);
    if(x>47&&x<52||x>5.5&&x<9.5)continue;
    kit.cyl(x,y+.48,z,.038,.96,'#768486');
    kit.beam([x,y+.90,z],[next,yy+.90,zz],.026,.026,'#849092',kit.metal,true);
    const a=pos.length/3;pos.push(x,y+.06,z,next,yy+.06,zz,next,yy+.88,zz,x,y+.88,z);
    uv.push(x*3.5,0,next*3.5,0,next*3.5,2.7,x*3.5,2.7);ii.push(a,a+1,a+2,a,a+2,a+3);
  }
  for(const [x,z] of [[80,6.96],[83,6.16],[87,6.05],[90,6.05],[95.5,4.5],[97.78,1.65],[98.1,-1.33]]){
    if(layout.paved(x,z,.15))continue;
    kit.cyl(x,.28,z,.027,.48,'#a1854d');kit.cyl(x,.46,z,.035,.09,'#e7c795');
  }
  kit.draw();const fence=new T.BufferGeometry();fence.setAttribute('position',new T.Float32BufferAttribute(pos,3));fence.setAttribute('uv',new T.Float32BufferAttribute(uv,2));fence.setIndex(ii);fence.computeVertexNormals();
  const fabric=new T.Mesh(fence,new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:.31,roughness:.64,metalness:.38}));group.add(fabric);
}
