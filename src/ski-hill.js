import * as T from 'three';
import {Parts} from './air-mesh.js';
import {height} from './landTerrain.js';
import {skiRoutes} from './valley-routes.js';

const coats=['#e25131','#21979b','#edac31','#476ac1'];
function figure(jacket,seated){
  const p=new Parts(),pants='#283345',hip=seated?0:.31;
  p.ball(jacket,0,hip+.098,.052,.114,.147,.107);
  p.ball('#353947',0,hip+.132,-.039,.091,.12,.071);
  p.ball('#bf8868',0,hip+.286,.105,.071,.083,.069);
  p.ball('#263c51',0,hip+.322,.099,.082,.072,.083);
  p.box('#f5ae52',0,hip+.292,.16,.135,.045,.036);
  p.rod('#e8d195',[0,hip+.194,.073],[0,hip+.214,.079],.091);
  for(const s of [-1,1]){
    const x=s*.068,sole=seated?-.204:.054;
    const knee=[x,hip-(seated?.012:.136),.122],boot=[x,sole,seated?.112:0];
    p.rod(pants,[x,hip,0],knee,.052);p.rod(pants,knee,boot,.041);
    p.rod(jacket,[s*.086,hip+.163,.06],[s*.176,hip+.063,.083],.038);
    p.rod(jacket,[s*.176,hip+.063,.083],[s*.159,hip+.041,.216],.031);
    p.ball(pants,s*.159,hip+.041,.216,.039,.041,.037);
    if(!seated)p.rod('#363c48',[s*.16,hip+.062,.232],[s*.25,.032,-.211],.007);
    p.box('#414655',x,sole,boot[2]+.025,.074,.076,.143);
    p.box('#292e37',x,sole-.042,boot[2]+.028,.063,.018,.64);
    p.box(jacket,x,sole-.031,boot[2]+.285,.064,.009,.12);
    p.box(jacket,x,sole-.013,boot[2]+.381,.064,.022,.085,-.46);
  }
  return p.finish().geometry;
}

// Bake carved turns and ground contact along the same contours that feed
// the terrain material. No terrain noise or mesh intersections per frame.
export function descent(route,phase){
  const path=[];
  for(let i=0;i<=220;i++){
    const u=i/220,mid=route.getPointAt(u),dir=route.getTangentAt(u);
    const side=.53*Math.sin(u*38+phase)*Math.sin(Math.PI*u);
    const x=mid.x-side*dir.z,z=mid.z+side*dir.x;
    path.push(new T.Vector3(x,height(x,z)+.046,z));
  }
  return new T.CatmullRomCurve3(path);
}

export function skiHill(group,chairCount,arc,uphill){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.76});
  function batch(color,seated,count){
    const obj=new T.InstancedMesh(figure(color,seated),mat,count);
    obj.name=seated?'Buttermilk lift passengers':'Turns on the groomed runs';
    obj.frustumCulled=false;obj.castShadow=!seated;obj.receiveShadow=true;
    obj.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(obj);
    return obj;
  }
  const riders=coats.map(c=>batch(c,true,chairCount));
  const runs=coats.map((color,i)=>({obj:batch(color,false,2),path:descent(skiRoutes[i%2],i*1.62),i}));
  const local=new T.Object3D(),world=new T.Matrix4(),p=new T.Vector3(),dir=new T.Vector3();
  return {
    update(t){
      for(const m of riders)m.count=0;
      for(const {path,obj,i} of runs){
        const count=obj.count=2;
        for(let j=0;j<count;j++){
          const u=T.MathUtils.euclideanModulo(t/(i%2?31:35)+i*.119+j*.5,1);
          path.getPointAt(u,p);path.getTangentAt(u,dir);
          local.position.copy(p);
          local.rotation.set(-Math.asin(dir.y)*.61,Math.atan2(dir.x,dir.z),.24*Math.sin(u*38+i*1.62),'YXZ');
          local.scale.setScalar(.89*Math.min(T.MathUtils.smoothstep(u,0,.026),1-T.MathUtils.smoothstep(u,.973,1)));
          local.updateMatrix();obj.setMatrixAt(j,local.matrix);
        }
        obj.instanceMatrix.needsUpdate=true;
      }
    },
    seat(j,u,matrix){
      if(u*arc<.22||u*arc>uphill-.22||j%4===2)return;
      for(let i=0;i<(j%3?2:1);i++){
        const m=riders[(j+i)%riders.length];
        local.position.set(i?.15:-.15,-.897,.018);
        local.rotation.set(0,0,0);local.scale.setScalar(.76);
        local.updateMatrix();m.setMatrixAt(m.count++,world.multiplyMatrices(matrix,local.matrix));
        m.instanceMatrix.needsUpdate=true;
      }
    }
  };
}
