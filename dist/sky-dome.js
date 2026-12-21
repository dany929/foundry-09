import {SUNSET_SKY_GLSL} from './sunset-clouds.js';

// Directional, parallax-corrected radiance for the glazing and the satin
// exterior. This is a private sky-only draw: no second city, image assets,
// feedback from the wet bridge or shadow update. The solar disc stays in
// the real directional light; the atmosphere still contains the aureole.
const DOME_VERTEX=`
varying vec2 domeDisk;
void main(){
  domeDisk=position.xy*1.125;
  gl_Position=vec4(position.xy,0.,1.);
}`;
const DOME_FRAGMENT=`
layout(location=1) out highp vec4 s09Scatter;
vec3 s09Flux;
uniform vec3 domeHorizon;
varying vec2 domeDisk;
${SUNSET_SKY_GLSL}
void main(){
  float s=dot(domeDisk,domeDisk);
  vec3 ray=vec3(2.*domeDisk.x,1.-s,2.*domeDisk.y)/(1.+s);
  vec3 L=s09PaintSky(vec3(0.,38.,0.),ray,domeHorizon);
  // A stereographic pole is a regular point, no seam or singularity.
  // Weight the linear mip chain by each texel's projected solid angle.
  float w=1./((1.+s)*(1.+s));
  gl_FragColor=vec4(L*w,w);
  s09Scatter=vec4(s09Flux*w,w);
}`;

export function makeSkyDome(T,renderer,weather,horizon,fine=false){
  // The normal gradient is the no-extension and low-memory fallback.
  if(!renderer.extensions.has('EXT_color_buffer_float'))return null;
  const size=128;
  const target=new T.WebGLRenderTarget(size,size,{
    count:2,type:T.HalfFloatType,format:T.RGBAFormat,colorSpace:T.LinearSRGBColorSpace,
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,
    depthBuffer:false,stencilBuffer:false
  });
  target.texture.name='Foundry · projected sky radiance';
  target.textures[1].name='Foundry · angular sky transfer';
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const mat=new T.ShaderMaterial({
    vertexShader:DOME_VERTEX,fragmentShader:DOME_FRAGMENT,
    defines:{S09_INDIRECT:1,...(fine?{S09_SKY_FINE:1}:{})},
    uniforms:{...weather.uniforms,domeHorizon:{value:horizon}},
    depthTest:false,depthWrite:false,toneMapped:false,fog:false
  });
  const scene=new T.Scene(),mesh=new T.Mesh(g,mat),camera=new T.OrthographicCamera();
  mesh.frustumCulled=false;scene.add(mesh);
  const uniforms={s09Dome:{value:target.texture},s09DomeScatter:{value:target.textures[1]},s09UseDome:{value:0}};
  const state={uniforms,draws:0,time:NaN,x:NaN,z:NaN,update,
    detail(on){
      if(on)mat.defines.S09_SKY_FINE=1;
      else delete mat.defines.S09_SKY_FINE;
      mat.needsUpdate=true;
      state.time=NaN; // refresh even when clouds are paused
    }
  };
  function update(cam){
    // Scene lighting must not change with perspective. The live sky *mesh* is
    // separately hidden for the plan; this pass renders a world-radiance LUT.
    const enabled=weather.active && (cam.isPerspectiveCamera||cam.isOrthographicCamera);
    uniforms.s09UseDome.value=enabled?1:0;
    if(!enabled)return;
    const {s09CloudClock,s09CloudShift}=weather.uniforms;
    const time=s09CloudClock.value,{x,y:z}=s09CloudShift.value;
    // Paused weather and a moving camera require no refresh: parallax
    // and normal mapping are evaluated at each receiver at display time.
    if(state.time===time&&state.x===x&&state.z===z)return;
    const previous=renderer.getRenderTarget(),was=renderer.shadowMap.enabled;
    const dirty=renderer.shadowMap.needsUpdate;
    try{
      renderer.shadowMap.enabled=false;
      renderer.setRenderTarget(target);renderer.render(scene,camera);
      state.time=time;state.x=x;state.z=z;state.draws++;
    }finally{
      renderer.setRenderTarget(previous);
      renderer.shadowMap.enabled=was;
      renderer.shadowMap.needsUpdate=dirty;
    }
  }
  return state;
}

export const DOME_PARS=`
uniform sampler2D s09Dome,s09DomeScatter;
float s09Cone(float x,float slope2,float k){
  // Low-order fit to convolution of a spherical phase lobe with the
  // GGX half-vector distribution, in the isotropic limit.
  float w=inversesqrt(1.+10.*k*slope2);
  float t=inversesqrt(1.+k*w*(1.-x));
  return w*t*t*t;
}
vec3 s09Atmosphere(float x,float slope2,vec3 flux){
  float wide=s09Cone(x,slope2,58.)*smoothstep(.04,.48,x);
  float peak=s09Cone(x,slope2,930.)*smoothstep(.52,.82,x);
  float w=inversesqrt(1.+130.*slope2);
  float glow=w*pow(x,13.*w);
  vec3 veil=vec3(1.,.745,.50)*(.103*glow+.271*wide+.281*peak);
  vec3 bank=vec3(.137,.109,.097)*(.47*glow)
           +vec3(1.,.735,.485)*(.528*wide+.927*peak);
  vec3 haze=vec3(.033,.032,.029)*(.72*pow(x,5.))+vec3(.080,.054,.028)*pow(x,8.);
  return bank*flux.x+veil*flux.y+haze*flux.z;
}
uniform float s09UseDome;
vec4 s09ReadSky(vec3 p,vec3 n,vec3 r,float rough,float pixel){
  if(s09UseDome<.5||r.y<.06||rough>.75)return vec4(0.);
  // Reproject at the centre of the lower cloud deck. The virtual eye
  // tracks the dominant layer rather than locking the sky to the camera.
  float travel=(206.-p.y)/r.y;
  vec3 d=normalize(p+r*travel-vec3(0.,38.,0.));
  float inv=1./(1.+d.y);
  vec2 uv=.5+d.xz*(inv/2.25);
  float alpha=rough*rough;
  // The GGX half-energy cone subtends about 2*alpha radians. Account for
  // the angular scale of the stereographic projection and pixel footprint.
  float px=float(textureSize(s09Dome,0).x)*inv/2.25;
  float extent=max(pixel,.70*4.87*alpha)*px;
  float lod=clamp(log2(max(1.,extent)),0.,6.);
  vec4 sum=textureLod(s09Dome,uv,lod);
  vec3 transfer=textureLod(s09DomeScatter,uv,lod).rgb;
  float side=clamp(dot(r,s09SunDir),0.,1.);
  vec3 sky=(sum.rgb+s09Atmosphere(side,alpha*alpha,transfer))/max(.001,sum.a);
  float cone=smoothstep(.06,.265,r.y)*(1.-smoothstep(.36,.75,rough));
  // A real roof or the opposite drum blocks reflected sky. March only
  // inside the surveyed height map, with a bias outside the pane reveal.
  float cover=0.;
  vec2 dir=r.xz*inversesqrt(max(.00001,dot(r.xz,r.xz)));
  float rise=r.y*inversesqrt(max(.00001,dot(r.xz,r.xz)));
  for(int j=0;j<5;j++){
    float t=3.5*exp2(float(j)*1.21);
    vec2 xz=p.xz+n.xz*.76+dir*t;
    float edge=max(abs(xz.x),abs(xz.y));
    if(edge>159.)break;
    float y=topWinter(xz,clamp(log2(.70+alpha*t*3.),.0,5.));
    float blur=.024+.65*alpha;
    cover=max(cover,(1.-smoothstep(148.,159.,edge))*smoothstep(-blur,blur,(y-p.y-.3)/t-rise));
  }
  return vec4(sky,cone*(1.-cover));
}
`;

export const DOME_LIGHT=`
    #ifdef S09_DOME
      float s09Pixel=max(length(dFdx(winterR)),length(dFdy(winterR)));
      vec4 s09Sheet=s09ReadSky(vWinterP,winterN,winterR,material.roughness,s09Pixel);
      if(s09Sheet.a>.0){
        #ifdef S09_APERTURE
          // A receiver may know its own sub-metre reveal (0 closed – 1 open)
          // more precisely than the roof survey. Displace only the reflected
          // sky with a dim zinc return, never the direct light or albedo.
          float s09LocalPass=clamp(float(S09_APERTURE),0.,1.);
          s09Sheet.rgb+=(1.-s09LocalPass)*(vec3(.019,.023,.028)-s09Sheet.rgb);
        #endif
        vec3 fit=winterEnv*winterFresnel*(.35+1.30*winterGloss*winterGloss)*.41;
        vec3 dfg=EnvironmentBRDF(geometryNormal,geometryViewDir,material.specularColor,
                                 material.specularF90,material.roughness);
        reflectedLight.indirectSpecular+=(dfg*s09Sheet.rgb-fit)*(s09Sheet.a*skyExposure);
      }
    #endif
`;
