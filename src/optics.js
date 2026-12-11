// One scene draw supplies both colour and depth. The smaller history image also
// supplies last frame's undistorted background to the jet exhaust material.
import * as T from 'three';
import {createWeatherVolume} from './weather-volume.js';

const vertex = `
  varying vec2 uvScreen;
  void main() {
    uvScreen=position.xy*.5+.5;
    gl_Position=vec4(position.xy,0.,1.);
  }`;

function pass(uniforms, fragment, display=false) {
  return new T.ShaderMaterial({uniforms, vertexShader:vertex,
    fragmentShader:'varying vec2 uvScreen;\n'+fragment,
    depthWrite:false,depthTest:false,toneMapped:display});
}

export function createOptics(renderer) {
  const hdr=renderer.extensions.has('EXT_color_buffer_float');
  const type=hdr?T.HalfFloatType:T.UnsignedByteType;
  const image=new T.WebGLRenderTarget(1,1,{type,depthBuffer:true,samples:Math.min(2,renderer.capabilities.maxSamples)});
  image.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  image.texture.userData.airportMain=true;
  const history=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
  const indirect=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
  image.texture.userData.previousColor=history.texture;
  image.texture.userData.historyReady=false;
  const tri=new T.BufferGeometry();
  tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const flat=new T.Scene(), lens=new T.Camera(), mesh=new T.Mesh(tri);
  mesh.frustumCulled=false;flat.add(mesh);
  const downsample=pass({picture:{value:image.texture},px:{value:new T.Vector2()}},`
    uniform sampler2D picture; uniform vec2 px;
    void main(){ vec2 o=px*.5;
      gl_FragColor=.25*(texture2D(picture,uvScreen+o)+texture2D(picture,uvScreen-o)
        +texture2D(picture,uvScreen+vec2(o.x,-o.y))+texture2D(picture,uvScreen+vec2(-o.x,o.y)));
    }`);
  const shade=pass({depths:{value:image.depthTexture},small:{value:history.texture},px:{value:new T.Vector2()},
    clipRange:{value:new T.Vector2()},projection:{value:new T.Vector4()}},`
    uniform sampler2D depths,small;
    uniform vec2 px,clipRange; uniform vec4 projection;
    vec3 viewPosition(vec2 uv,float depth) {
      float z=clipRange.x*clipRange.y/(depth*(clipRange.y-clipRange.x)-clipRange.y);
      return vec3((uv*2.-1.+projection.zw)*(-z)/projection.xy,z);
    }
    vec2 sampleAt(vec2 uv){
      vec2 res=vec2(textureSize(depths,0));
      return (clamp(floor(uv*res),vec2(0.),res-1.)+.5)/res;
    }
    vec3 bright(vec2 uv) {
      vec3 c=texture2D(small,uv).rgb;
      if(any(isnan(c))||any(isinf(c)))return vec3(0.);
      c=clamp(c,0.,16.);
      float l=dot(c,vec3(.24,.66,.10));
      return c*clamp((l-.88)/max(.0001,l),0.,1.);
    }
    void main() {
      vec2 uv=sampleAt(uvScreen);float d=texture2D(depths,uv).x;
      vec3 p=viewPosition(uv,d);
      vec3 normal=normalize(cross(dFdx(p),dFdy(p))+vec3(0.,0.,.000001));
      float ao=0.;
      if(d<.999999){
        // Angular obscurance on two scales. Work in view space so a seam in wet
        // pavement and the overhang of a rock face can share the same estimator.
        float turn=fract(dot(mod(floor(gl_FragCoord.xy),4.),vec2(.25,.4375)))*6.28319;
        for(int i=0;i<12;i++){
          float j=float(i),a=j*2.39996+turn;
          float radius=i<6?.65:2.9;
          float reach=clamp(radius*projection.y/(max(.1,-p.z)*px.y*2.),1.45,25.);
          vec2 tap=sampleAt(uv+vec2(cos(a),sin(a))*px*reach*(.45+.11*mod(j,6.)));
          float depth=texture2D(depths,tap).x;
          vec3 diff=viewPosition(tap,depth)-p;
          float dist=length(diff),cosine=dot(normal,diff)/max(dist,.002);
          ao+=max(0.,cosine-.065)*(1.-smoothstep(radius*.14,radius*1.6,dist));
        }
      }
      vec2 r=px*2.2;
      vec3 glare=bright(uv)*.24;
      glare+=(bright(uv+vec2(r.x,0.))+bright(uv-vec2(r.x,0.))+bright(uv+vec2(0.,r.y))+bright(uv-vec2(0.,r.y)))*.115;
      glare+=(bright(uv+r)+bright(uv-r)+bright(uv+vec2(r.x,-r.y))+bright(uv+vec2(-r.x,r.y)))*.075;
      gl_FragColor=vec4(glare,clamp(1.-ao*.185,.50,1.));
    }`);
  const weatherVolume=createWeatherVolume(image.depthTexture,pass);
  const display=pass({depths:shade.uniforms.depths,projection:shade.uniforms.projection,clipRange:shade.uniforms.clipRange,
    cameraWorld:{value:new T.Matrix4()},phase:{value:1},stormImage:{value:weatherVolume.target.texture},stormActive:{value:0},picture:{value:image.texture},indirect:{value:indirect.texture},px:{value:new T.Vector2()}},`
    uniform sampler2D picture,indirect,stormImage,depths;uniform vec2 px,clipRange;
    uniform mat4 cameraWorld;uniform vec4 projection;uniform float stormActive,phase;
    // Local bounce from the terminal canopy and the four paired flood masts.
    // Reconstruct the visible surface so people, aircraft and plows also pass
    // through light pools, without an unbounded list of point lights.
    vec3 workLights(vec3 p,vec3 surface){
      if(abs(p.x)>50.||p.z<5.||p.z>63.||p.y>6.||p.y< -4.75)return vec3(0.);
      vec3 light=vec3(0.);
      if(p.z>25.5&&abs(p.x)<33.&&p.y<4.7){
        float spot=.56+.44*cos(1.255*p.x+.31*p.z);
        if(p.y>0.&&p.z<42.45){
          light=vec3(.57,.229,.071)*(.5+spot*.61);
        }else if(p.y<=0.){
          light=mix(vec3(.36,.203,.102),vec3(.13,.26,.33),smoothstep(10.,17.,p.x))*(.35+.7*spot);
          light*=p.z>46.? .61:1.;
        }
      }
      if(p.z<26.){
        vec2 lamp=vec2(abs(mod(p.x+25.9,26.33)-13.165),p.z-19.8);
        float pool=exp(-.027*dot(lamp,lamp));
        light+=vec3(.83,.475,.22)*pool;
      }
      return min(vec3(.96),sqrt(max(surface,vec3(0.))))*light*(1.-.68*smoothstep(1.,2.,phase));
    }
    void main(){
      vec4 c=texture2D(picture,uvScreen),light=texture2D(indirect,uvScreen);
      vec2 w=px*3.3;
      vec3 glow=light.rgb*.4+(.15*(texture2D(indirect,uvScreen+w).rgb+texture2D(indirect,uvScreen-w).rgb
        +texture2D(indirect,uvScreen+vec2(w.x,-w.y)).rgb+texture2D(indirect,uvScreen+vec2(-w.x,w.y)).rgb));
      if(any(isnan(c))||any(isinf(c)))c=vec4(.09,.10,.11,1.);
      float depth=texture2D(depths,uvScreen).r;
      float z=clipRange.x*clipRange.y/(depth*(clipRange.y-clipRange.x)-clipRange.y);
      vec3 eye=vec3((uvScreen*2.-1.+projection.zw)*(-z)/projection.xy,z);
      vec3 world=(cameraWorld*vec4(eye,1.)).xyz;
      vec3 color=c.rgb+workLights(world,c.rgb);
      vec3 sceneColor=color*mix(light.a,1.,smoothstep(.6,1.9,max(c.r,max(c.g,c.b))))+.295*glow;
      // All rays now terminate in the sky or terrain. Additive lens sprites
      // can put HDR alpha above one. Only their radiance is meaningful here.
      if(stormActive>.5){
        vec4 veil=texture2D(stormImage,uvScreen);
        sceneColor=mix(sceneColor,veil.rgb,veil.a);
      }
      vec2 q=(uvScreen-.5)*2.;
      sceneColor*=1.-.24*smoothstep(.26,1.84,dot(q,q));
      gl_FragColor=vec4(sceneColor,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,true);
  const screen=new T.Vector2();
  return (scene,camera)=>{
    renderer.getDrawingBufferSize(screen);
    if(image.width!==screen.x||image.height!==screen.y){
      image.setSize(screen.x,screen.y);
      const ratio=Math.min(.5,880/Math.max(screen.x,screen.y));
      const w=Math.max(1,Math.round(screen.x*ratio)),h=Math.max(1,Math.round(screen.y*ratio));
      history.setSize(w,h);indirect.setSize(w,h);weatherVolume.resize(w,h);
      downsample.uniforms.px.value.set(1/screen.x,1/screen.y);
      shade.uniforms.px.value.set(1/w,1/h);
      display.uniforms.px.value.set(1/w,1/h);
      image.texture.userData.historyReady=false;
    }
    const e=camera.projectionMatrix.elements;
    shade.uniforms.projection.value.set(e[0],e[5],e[8],e[9]);shade.uniforms.clipRange.value.set(camera.near,camera.far);
    renderer.setRenderTarget(image);renderer.render(scene,camera);
    display.uniforms.cameraWorld.value.copy(camera.matrixWorld);
    display.uniforms.phase.value=scene.userData.light.phase.value;
    mesh.material=downsample;renderer.setRenderTarget(history);renderer.render(flat,lens);
    image.texture.userData.historyReady=true;
    mesh.material=shade;renderer.setRenderTarget(indirect);renderer.render(flat,lens);
    const storm=scene.userData.valleyWeather;
    display.uniforms.stormActive.value=storm?.volumeActive?1:0;
    if(storm?.volumeActive){
      weatherVolume.prepare(camera,storm);
      mesh.material=weatherVolume.material;renderer.setRenderTarget(weatherVolume.target);renderer.render(flat,lens);
    }
    mesh.material=display;renderer.setRenderTarget(null);renderer.render(flat,lens);
  };
}
