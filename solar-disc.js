// A second, narrow receiver grid for the occupied lower podium. It shares
// the main light's exact position and solar coordinates. Static geometry is
// scanned only when the static exposure atlas is rebuilt, never per frame.
// The tiny R8 colour attachment is inert: the only sampled data is DEPTH16.
export function createLowerSun(T,renderer,weather){
  // High is the default. On capable desktop GPUs ?max=1 requests the
  // finer map. The compact tier never allocates this auxiliary pass.
  const fine=typeof location!=='undefined' && new URLSearchParams(location.search).get('max')==='1';
  const width=high=>Math.min(high?4096:3072,renderer.capabilities.maxTextureSize||2048);
  const w=width(fine),h=w>>1;
  const depth=new T.DepthTexture(w,h,T.UnsignedShortType);
  depth.name='F09 / podium contact visibility';
  depth.minFilter=depth.magFilter=T.NearestFilter;
  const target=new T.WebGLRenderTarget(w,h,{format:T.RedFormat,type:T.UnsignedByteType,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false,
    depthBuffer:true,depthTexture:depth,stencilBuffer:false});
  const camera=new T.OrthographicCamera(-48,24,4,-32,52,504);
  camera.position.set(0,25,0).addScaledVector(weather.direction,295);
  camera.lookAt(0,25,0);camera.updateMatrixWorld(true);
  const override=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false,
    depthWrite:true,depthTest:true,toneMapped:false});
  weather.uniforms.f09LowerDepth={value:depth};
  return (scene,details)=>{
    if(details!==undefined){
      const next=width(details);
      if(next!==target.width)target.setSize(next,next>>1);
    }
    // The room and shutter change visibility with the viewer and the
    // moving door. Never turn that state into a permanent exterior shadow.
    const hide=[];
    scene.traverseVisible(o=>{if(o.userData.interior)hide.push(o)});
    for(const o of hide)o.visible=false;
    scene.overrideMaterial=override;
    renderer.setRenderTarget(target);
    renderer.clear();
    try { renderer.render(scene,camera); }
    finally { for(const o of hide)o.visible=true; }
  };
}
// Contact-sensitive sun visibility. Reuse the directional light's existing
// orthographic depth field. The matrix spans 330 × 278 × 452 metres, so a
// blocker further up the ray subtends a larger patch of the receiving plane.
// The high-sun reference, compact and fallback renderer keep stock PCF.
export const SUN_FILTER = `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
// Receiver depths live in metres. Account for sloping surfaces at the
// centre of each actual texel, not the centre of an arbitrary filter tap.
float f09DepthAt(sampler2D sm,vec2 xy){
  return unpackRGBAToDepth(texelFetch(sm,ivec2(xy),0))*452.;
}
float f09Delta(sampler2D sm,vec3 p,vec2 slope,vec2 xy){
  vec2 tap=floor(xy);
  vec2 d=tap+vec2(.5)-p.xy;
  float uncertainty=dot(abs(d),vec2(.002)+.032*abs(slope));
  return p.z+dot(d,slope)-uncertainty-f09DepthAt(sm,tap);
}
vec4 f09Four(sampler2D sm,vec3 p,vec2 slope,vec2 xy){
  vec2 base=floor(xy-.5);
  float a=f09Delta(sm,p,slope,base);
  float b=f09Delta(sm,p,slope,base+vec2(1.,0.));
  float c=f09Delta(sm,p,slope,base+vec2(0.,1.));
  float d=f09Delta(sm,p,slope,base+vec2(1.,1.));
  return vec4(a,b,c,d);
}
float f09Vis(vec4 delta,vec2 uv){
  vec4 v=step(delta,vec4(0.));
  vec2 f=fract(uv-.5);
  return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);
}
uniform highp sampler2D f09LowerDepth;
float f09LowerCoverage(vec3 p,vec2 slope){
  ivec2 base=ivec2(floor(p.xy-.5));
  vec4 z=vec4(texelFetch(f09LowerDepth,base,0).r,
              texelFetch(f09LowerDepth,base+ivec2(1,0),0).r,
              texelFetch(f09LowerDepth,base+ivec2(0,1),0).r,
              texelFetch(f09LowerDepth,base+ivec2(1,1),0).r);
  vec2 f=fract(p.xy-.5);
  vec4 plane=vec4(p.z-dot(slope,f))+vec4(0.,slope.x,slope.y,slope.x+slope.y);
  return f09Vis(plane-452.*z,p.xy);
}
float f09DiscShadow(sampler2D sm,vec2 size,float intensity,float bias,float radius,vec4 coord){
  if(s09SunMode<.5)return getShadow(sm,size,intensity,bias,radius,coord);
  vec3 p=coord.xyz*(vec3(size,452.)/coord.w);
  vec3 crossN=cross(dFdx(p),dFdy(p));
  vec2 density=size/vec2(330.,278.);
  vec2 safe=vec2(2.)+density*.84;
  if(any(lessThan(p.xy,safe))||any(greaterThan(p.xy,size-safe))||
     p.z>452.||abs(crossN.z)<.76*length(crossN.xy))
     return getShadow(sm,size,intensity,bias,radius,coord);
  vec2 slope=-crossN.xy/(abs(crossN.z)>1e-10?crossN.z:1.);
  float trueDepth=p.z;
  p.z-=0.035+min(0.074,0.12*length(slope));
  vec4 nearD=f09Four(sm,p,slope,p.xy);
  vec2 q=vec2(.184,0.);
  vec4 midD=vec4(f09Delta(sm,p,slope,p.xy+q.xy*density),
                 f09Delta(sm,p,slope,p.xy-q.xy*density),
                 f09Delta(sm,p,slope,p.xy+q.yx*density),
                 f09Delta(sm,p,slope,p.xy-q.yx*density));
  q=vec2(.668,-.668);
  vec4 farD=vec4(f09Delta(sm,p,slope,p.xy+q.xy*density),
                 f09Delta(sm,p,slope,p.xy-q.xy*density),
                 f09Delta(sm,p,slope,p.xy+q.xx*density),
                 f09Delta(sm,p,slope,p.xy-q.xx*density));
  vec4 visible=step(nearD,vec4(0.))+step(midD,vec4(0.))+step(farD,vec4(0.));
  float count=dot(visible,vec4(1.));
  vec4 gaps=max(nearD,vec4(0.))+max(midD,vec4(0.))+max(farD,vec4(0.));
  float zBlock=dot(gaps,vec4(1.))/max(1.,12.-count);
  // Only replace the part of a contact edge that the regular field
  // cannot resolve. Far shadows preserve the full angular disk solver.
  vec2 along=(p.xy/size-.5)*vec2(330.,278.);
  vec2 metres=along-vec2(-48.,-32.);
  vec2 extent=vec2(72.,36.);
  vec2 inside=min(metres,extent-metres);
  float edge=min(min(inside.x,inside.y),61.-abs(trueDepth-221.));
  float room=max(max(abs(vWinterP.x)-5.8,abs(vWinterP.z)-15.8),vWinterP.y-17.1);
  float fine=smoothstep(.4,2.6,min(room,edge))*(1.-smoothstep(4.1,11.,zBlock));
  float contact=1.;
  if(fine>.0){
    vec2 localDensity=vec2(textureSize(f09LowerDepth,0))/extent;
    vec2 stepRatio=density/localDensity;
    float scale=.5*(stepRatio.x+stepRatio.y);
    vec2 tangent=slope*stepRatio;
    float biasM=max(.0042,.034*scale)+min(.074*scale,.12*length(tangent));
    contact=f09LowerCoverage(vec3(metres*localDensity,trueDepth-biasM),tangent);
    if(fine>=.99999)return mix(1.,contact,intensity);
  }
  if(count>11.5||count<.5)return mix(1.,mix(step(.5,count),contact,fine),intensity);

  // Half the sun's apparent angular diameter (~0.53 degrees).
  float penumbra=clamp(.00465*zBlock,.0,.692);
  float visibility=f09Vis(nearD,p.xy);
  if(penumbra>.035){
    // Quarter-turn symmetric taps fit to projected disc coverage.
    // Their centroid is fixed across camera motion and output resolutions.
    vec2 spread=density*sqrt(max(penumbra*penumbra-.0024,0.));
    float sum=0.;
    for(int k=0;k<4;k++){
      vec2 a=k==0?vec2(1.,0.):k==1?vec2(-1.,0.):k==2?vec2(0.,1.):vec2(0.,-1.);
      vec2 b=vec2(-a.y,a.x);
      vec2 t0=p.xy+spread*(0.372683*a +0.068570*b);
      sum+=f09Vis(f09Four(sm,p,slope,t0),t0);
      vec2 t1=p.xy+spread*(0.439030*a +0.638895*b);
      sum+=f09Vis(f09Four(sm,p,slope,t1),t1);
      vec2 t2=p.xy+spread*(0.826892*a +0.204835*b);
      sum+=f09Vis(f09Four(sm,p,slope,t2),t2);
    }
    visibility=mix(visibility,sum/12.,smoothstep(.035,.095,penumbra));
  }
  return mix(1.,mix(visibility,contact,fine),intensity);
}
#endif
`;
