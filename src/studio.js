import * as T from 'three';

// A generated high-dynamic-range dusk sky supplies continuous off-camera reflections.
export function lightStudio(scene,renderer) {
  const width=256,height=128,data=new Uint16Array(width*height*4),col=new T.Color(),sun=new T.Vector3(-.85,.38,.39).normalize(),d=new T.Vector3();
  const zenith=new T.Color('#6785aa'),horizon=new T.Color('#becce1'),ground=new T.Color('#4c5360');
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const lat=((y+.5)/height-.5)*Math.PI,lon=((x+.5)/width-.5)*Math.PI*2;
    d.set(Math.cos(lat)*Math.cos(lon),Math.sin(lat),Math.cos(lat)*Math.sin(lon));
    col.copy(horizon).lerp(d.y>0?zenith:ground,Math.min(1,Math.pow(Math.abs(d.y),.55)));
    const warm=Math.max(0,d.dot(sun)),rim=Math.pow(warm,19),bright=Math.pow(warm,275);
    let k=(y*width+x)*4;data[k]=T.DataUtils.toHalfFloat(col.r+rim*.6+bright*4);
    data[k+1]=T.DataUtils.toHalfFloat(col.g+rim*.28+bright*2.75);
    data[k+2]=T.DataUtils.toHalfFloat(col.b+rim*.13+bright*1.9);data[k+3]=T.DataUtils.toHalfFloat(1);
  }
  const env=new T.DataTexture(data,width,height,T.RGBAFormat,T.HalfFloatType);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;
  const pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromEquirectangular(env).texture;pmrem.dispose();env.dispose();
  scene.environmentIntensity=.43;
  const bounce=new T.HemisphereLight(0xb7cdff,0x91736a,.55);bounce.name='Sky bounce';scene.add(bounce);
  const skylight=new T.DirectionalLight(0xadcfff,.77);skylight.name='Open sky fill';skylight.position.set(54,115,62);scene.add(skylight);
  const sunset=new T.DirectionalLight(0xffc8b2,1.42);sunset.name='Last direct light';sunset.position.set(-93,62,-72);sunset.castShadow=true;
  const cam=sunset.shadow.camera;cam.left=-128;cam.right=128;cam.top=128;cam.bottom=-115;cam.near=2;cam.far=350;
  sunset.shadow.mapSize.set(2048,2048);sunset.shadow.radius=2;sunset.shadow.normalBias=.049;sunset.shadow.bias=-.00011;scene.add(sunset,sunset.target);
  const rim=new T.DirectionalLight(0xb3c4f3,.39);rim.name='Ridge skylight';rim.position.set(83,51,-39);scene.add(rim);
  scene.fog=new T.Fog(0x465c73,245,600);
}
