import * as T from 'three';

// One depth-tested point batch for glass lenses and one instanced batch for
// pools on the pavement. These also appear in the planar reflection pass.
// The minimum angular diameter keeps moving cars legible in a wide shot.
export function practicalLights(scene){
  const lights=[],patches=[],matrix=new T.Matrix4(),point=new T.Vector3();
  const uniforms={phase:scene.userData.light.phase,cloud:scene.userData.light.cloud,pixels:{value:900},ratio:{value:1}};
  function lens(x,y,z,color,size,power,parent=null){
    lights.push({offset:new T.Vector3(x,y,z),color:new T.Color(color),size,power,parent});
  }
  function spill(x,y,z,width,length,color,power,{yaw=0,pitch=0,beam=false,parent=null}={}){
    const pose=new T.Object3D();
    pose.position.set(x,y,z);pose.rotation.set(pitch,yaw,0,'YXZ');
    pose.scale.set(width,1,length);pose.updateMatrix();
    patches.push({matrix:pose.matrix,color:new T.Color(color).multiplyScalar(power),parent,beam});
  }
  function vehicle(parent,bus=false){
    const end=bus?1.46:.79,h=bus?.6:.225,w=bus?.31:.216;
    for(const sign of [-1,1]){
      lens(sign*w,h,end,'#fff4ca',.66,1.6,parent);
      lens(sign*w,h,-end,'#ff4022',.54,1.4,parent);
    }
    const reach=bus?4.8:3.75;
    spill(0,.042,end+reach/2,2.32,reach,'#ffe09b',.62,{parent,beam:true});
    spill(0,.036,-end-.24,1.1,1.52,'#fc3c19',.26,{parent});
  }
  function finish(){
    const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(lights.length*3),3);
    pos.setUsage(T.DynamicDrawUsage);g.setAttribute('position',pos);
    g.setAttribute('tint',new T.Float32BufferAttribute(lights.flatMap(l=>l.color.toArray()),3));
    g.setAttribute('lamp',new T.Float32BufferAttribute(lights.flatMap(l=>[l.size,l.power]),2));
    const common={uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending};
    const lensMat=new T.ShaderMaterial({...common,
      vertexShader:`
        attribute vec2 lamp;attribute vec3 tint;
        uniform float pixels,ratio,phase,cloud;varying vec3 emission;varying float core;
        void main(){
          vec4 mv=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*mv;
          float scale=pixels*projectionMatrix[1][1]/max(1.,-2.*mv.z);
          float diameter=scale*lamp.x*1.3;
          gl_PointSize=clamp(diameter+6.2*ratio,5.,92.);
          core=mix(165.,480.,smoothstep(10.,60.,diameter));
          float dim=1.-.73*smoothstep(1.,2.,phase);
          emission=tint*lamp.y*dim*(1.+.22*cloud)*(1.-smoothstep(440.,730.,-mv.z));
        }`,
      fragmentShader:`
        varying vec3 emission;varying float core;
        void main(){
          vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);
          float glow=exp(-r*core)*3.1+exp(-r*25.)*.43+exp(-r*5.8)*.077;
          gl_FragColor=vec4(emission*glow,1.);
        }`});
    const dots=new T.Points(g,lensMat);dots.frustumCulled=false;dots.renderOrder=5;
    dots.name='Road traffic, lodges and apron floodlights';scene.add(dots);
    const plane=new T.PlaneGeometry(1,1);plane.rotateX(-Math.PI/2);
    plane.setAttribute('beam',new T.InstancedBufferAttribute(new Float32Array(patches.map(p=>Number(p.beam))),1));
    const poolMat=new T.ShaderMaterial({...common,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
      vertexShader:`
        attribute float beam;varying float headlights;varying vec3 tint;varying vec2 q;
        void main(){
          q=vec2(uv.x,1.-uv.y);headlights=beam;tint=instanceColor;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying float headlights;varying vec3 tint;varying vec2 q;uniform float phase;
        void main(){
          vec2 p=q*2.-1.;
          float spot=exp(-dot(p,p)*4.8);
          float t=q.y;
          float cones=exp(-pow(abs(abs(p.x)-.18)/(.14+.38*t),2.3))*pow(1.-t,1.67)*smoothstep(0.,.15,t);
          gl_FragColor=vec4(tint,mix(spot,cones,headlights)*(1.-.9*smoothstep(1.,2.,phase)));
        }`});
    const pools=new T.InstancedMesh(plane,poolMat,patches.length);pools.frustumCulled=false;pools.renderOrder=1;
    pools.name='Pools of light on snow and asphalt';pools.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(pools);
    lights.forEach(({offset},i)=>pos.setXYZ(i,offset.x,offset.y,offset.z));
    patches.forEach((p,i)=>{pools.setMatrixAt(i,p.matrix);pools.setColorAt(i,p.color);});
    const hidden=new T.Matrix4().makeScale(0,0,0);
    return renderer=>{
      uniforms.pixels.value=renderer.domElement.height;uniforms.ratio.value=renderer.getPixelRatio();
      for(let i=0;i<patches.length;i++){
        const p=patches[i];if(!p.parent)continue;
        p.parent.updateMatrix();
        pools.setMatrixAt(i,p.parent.visible?matrix.multiplyMatrices(p.parent.matrix,p.matrix):hidden);
      }
      for(let i=0;i<lights.length;i++){
        const l=lights[i];if(!l.parent)continue;
        point.copy(l.offset).applyMatrix4(l.parent.matrix);
        pos.setXYZ(i,point.x,l.parent.visible?point.y:-5000,point.z);
      }
      pos.needsUpdate=true;pools.instanceMatrix.needsUpdate=true;
    };
  }
  return {lens,spill,vehicle,finish};
}
