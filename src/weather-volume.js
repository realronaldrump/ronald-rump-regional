// Integrate extinction from the camera to the FIRST opaque surface. A desk
// monitor, runway touchdown light and distant summit therefore look through
// entirely different depths of the same travelling curtain of ice crystals.
import * as T from 'three';

export function cloudGrain(){
  const n=128,data=new Uint8Array(n*n*4);let seed=49517;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const cells=[4,8,16,32].map(size=>({size,values:Float32Array.from({length:size*size},rand)}));
  function sample(layer,x,y){
    const {size:n,values}=layer,i=Math.floor(x*n),j=Math.floor(y*n);
    let u=x*n-i,v=y*n-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
    const at=(a,b)=>values[(a%n)+n*(b%n)];
    return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n,p=4*(x+y*n),a=sample(cells[0],u,v),b=sample(cells[1],u,v),c=sample(cells[2],u,v),d=sample(cells[3],u,v);
    data[p]=Math.round((.45*a+.30*b+.17*c+.08*d)*255);
    data[p+1]=Math.round((.54*b+.29*c+.17*d)*255);
    data[p+2]=Math.round(255*d);data[p+3]=255;
  }
  const tex=new T.DataTexture(data,n,n);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  return tex;
}

export function createWeatherVolume(depth,pass){
  const volume=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.UnsignedByteType});
  const uniforms={worldToStorm:{value:new T.Matrix4()},aspen:{value:0},depths:{value:depth},grain:{value:cloudGrain()},viewToWorld:{value:new T.Matrix4()},
    projection:{value:new T.Vector4()},clip:{value:new T.Vector2()},front:{value:0},weatherTime:{value:0},towerView:{value:0}};
  const material=pass(uniforms,`
    uniform sampler2D depths,grain;
    uniform mat4 viewToWorld,worldToStorm;uniform float aspen;uniform vec4 projection;uniform vec2 clip;
    uniform float front,weatherTime,towerView;
    float ramp(float lo,float hi,float v){return smoothstep(lo,hi,v);}
    float field(vec3 p){
      vec2 uv=p.xz/vec2(110.,64.);vec2 d=uv*uv;float footprint=d.x*d.x+d.y*d.y;
      float edge=1.-ramp(.62,1.02,footprint);
      // In the tower the weather continues beyond the physical cut edges.
      edge=mix(edge,1.-ramp(140.,215.,length(p.xz)),towerView);
      float grainA=texture2D(grain,p.xz*vec2(.013,.019)-weatherTime*vec2(.007,.002)+p.y*.0035).r;
      float grainB=texture2D(grain,vec2(p.x*.018+p.z*.008,p.y*.024)-vec2(weatherTime*.006,weatherTime*.0012)).g;
      float body=front-(p.x+.76*p.z)+15.*(grainA-.5)+9.*(grainB-.5)+p.y*.15;
      float band=ramp(-48.,-8.,body)*(1.-ramp(11.,90.,body));
      float upstream=ramp(-3.,48.,-p.z);
      float cap=22.+upstream*34.+grainA*13.-(1.-band)*5.;
      float altitude=(1.-ramp(cap-11.,cap+7.,p.y))*ramp(-.18,2.1,p.y);
      // Flurries are outdoors. Shallow near-ground extinction is reserved for
      // actual blowing snow, not the cutaway baggage, gate or tower interiors.
      float terminal=step(abs(p.x),34.)*step(24.8,p.z)*step(p.z,47.)*(1.-ramp(6.6,8.0,p.y));
      float cab=(1.-ramp(2.3,3.15,length(p.xz-vec2(-67.,23.7))))*(1.-ramp(14.4,15.2,p.y));
      float striation=ramp(.09,.83,.69*grainA+.31*grainB);
      return band*edge*altitude*(.19+1.15*striation)*(1.-max(terminal,cab)*(1.-aspen));
    }
    void main(){
      vec3 eye=(worldToStorm*viewToWorld[3]).xyz;
      vec3 viewDirection=vec3((uvScreen*2.-1.+projection.zw)/projection.xy,-1.);
      float depth=texture2D(depths,uvScreen).r;
      float sceneDistance=(clip.x*clip.y/(clip.y-depth*(clip.y-clip.x)))*length(viewDirection);
      vec3 dirStorm=mat3(worldToStorm)*normalize(mat3(viewToWorld)*viewDirection);
      sceneDistance*=length(dirStorm);vec3 ray=normalize(dirStorm);
      vec3 bounds=mix(vec3(111.,64.,66.),vec3(222.,72.,190.),towerView);
      vec3 safeRay=mix(-vec3(1.),vec3(1.),step(vec3(0.),ray))*max(abs(ray),vec3(.00001));
      vec3 t0=(vec3(-bounds.x,-.18,-bounds.z)-eye)/safeRay,t1=(bounds-eye)/safeRay;
      vec3 lo=min(t0,t1),hi=max(t0,t1);
      float enter=max(0.,max(lo.x,max(lo.y,lo.z)));
      float leave=min(sceneDistance,min(hi.x,min(hi.y,hi.z)));
      if(leave<=enter){gl_FragColor=vec4(0.);return;}
      // Stratified integration. A stationary 4×4 pattern avoids temporal
      // glitter on a paused panorama and softens the transitions at ridge edges.
      float stepLength=(leave-enter)/18.;
      float j=.25+.5*fract(dot(mod(gl_FragCoord.xy,4.),vec2(.25,.4375)));
      float optical=0.,rim=0.;
      for(int i=0;i<18;i++){
        vec3 p=eye+ray*(enter+(float(i)+j)*stepLength);
        float density=field(p)*stepLength*.014;
        optical+=density;
        rim+=density*(.4+.6*ramp(7.,53.,p.y));
      }
      float alpha=(1.-exp(-optical))*smoothstep(0.,6.,weatherTime);
      vec3 cloud=mix(vec3(.113,.166,.257),vec3(.37,.43,.56),clamp(rim/max(.001,optical),0.,1.));
      gl_FragColor=vec4(cloud,alpha);
    }`);
  return {target:volume,material,resize(w,h){volume.setSize(Math.max(1,Math.round(w*.7)),Math.max(1,Math.round(h*.7)));},
    prepare(camera,state){
      const e=camera.projectionMatrix.elements;uniforms.projection.value.set(e[0],e[5],e[8],e[9]);
      uniforms.viewToWorld.value.copy(camera.matrixWorld);uniforms.clip.value.set(camera.near,camera.far);
      if(state.worldToStorm)uniforms.worldToStorm.value.copy(state.worldToStorm);else uniforms.worldToStorm.value.identity();
      uniforms.aspen.value=state.worldToStorm?1:0;uniforms.front.value=state.front;uniforms.weatherTime.value=state.phase;uniforms.towerView.value=state.tower?1:0;
    }};
}
