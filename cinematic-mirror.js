// One planar radiance capture, for the thin thaw water at the real threshold.
// No screen-space dependence, no painted reflection, no scene feedback.
export function createCinematicMirror(ctx,{enabled=true}={}){
 const {THREE:T,renderer:r,scene}=ctx;
 if(!r.isWebGLRenderer||r.isSoftwareRenderer)return null;
 const floorSurface=10.013, clipHeight=floorSurface+.022;
 const floors=['vestibule','hall'].map(z=>scene.getObjectByName('Section / '+z+'/floor')).filter(o=>o?.material?.isMeshStandardMaterial);
 if(!floors.length)return null;
 const rt=new T.WebGLRenderTarget(2,2,{type:T.UnsignedByteType,colorSpace:T.SRGBColorSpace,
  depthBuffer:true,stencilBuffer:false, minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 const mat=new T.Matrix4(),pv=new T.Matrix4(),previous=new T.Matrix4(),lens=new T.Matrix4();
 const cropMatrix=new T.Matrix4(),uvRect=new T.Vector4(0,0,1,1),rect=new T.Vector4();
 const xyzw=[[-4.12,7.15],[4.12,7.15],[4.12,14.78],[-4.12,14.78]];
 const V=xyzw.map(()=>new T.Vector4()), edgeCross=new T.Vector4();
 let cropWidth=0,cropHeight=0,cropping=false;
 function fitCrop(w,h){
  // Bound only the warm/wet atlas rectangle on the real floor. Near-clip its
  // homogeneous polygon before divide; the eye can be right over the puddle.
  const near=Math.max(.055,mc.near*.90);
  for(let i=0;i<4;i++)V[i].set(xyzw[i][0],floorSurface,xyzw[i][1],1).applyMatrix4(mat);
  let minX=1,minY=1,maxX=-1,maxY=-1;
  const include=p=>{const x=p.x/p.w,y=p.y/p.w;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);};
  for(let i=0;i<4;i++){
   const a=V[i],b=V[(i+1)&3];
   if(a.w>=near)include(a);
   if((a.w>=near)!==(b.w>=near))include(edgeCross.copy(a).lerp(b,(near-a.w)/(b.w-a.w)));
  }
  if(maxX< -1||minX>1||maxY< -1||minY>1)return false;
  const lo=(v,n)=>Math.max(0,Math.floor((v*.5+.5)*n)-10), hi=(v,n)=>Math.min(n,Math.ceil((v*.5+.5)*n)+10);
  const x0=lo(minX,w),y0=lo(minY,h),x1=hi(maxX,w),y1=hi(maxY,h);
  if((x1-x0)*(y1-y0)>.86*w*h){cropping=false;return false;}
  // Keep texture allocations stable with a guard band and snapped virtual
  // texels. Sub-frusta alter bounds, never reflection sample locations.
  if(!(cropping&&cropWidth===w&&cropHeight===h&&x0>=rect.x&&y0>=rect.y&&x1<=rect.z&&y1<=rect.w)){
   const snap=16, low=n=>Math.max(0,snap*Math.floor((n-7)/snap)),high=(n,m)=>Math.min(m,snap*Math.ceil((n+7)/snap));
   rect.set(low(x0),low(y0),high(x1,w),high(y1,h));
   cropWidth=w;cropHeight=h;cropping=true;
  }
  const sw=(rect.z-rect.x)/w,sh=(rect.w-rect.y)/h;
  uvRect.set(rect.x/w,rect.y/h,sw,sh);
  cropMatrix.set(1/sw,0,0,(1-2*uvRect.x)/sw-1,0,1/sh,0,(1-2*uvRect.y)/sh-1,0,0,1,0,0,0,0,1);
  mc.projectionMatrix.premultiply(cropMatrix);mat.premultiply(cropMatrix);
  return true;
 }
 const mc=new T.PerspectiveCamera(),size=new T.Vector2(), uvStep=new T.Vector2(1,1);
 const dir=new T.Vector3(),up=new T.Vector3(),look=new T.Vector3(),frustum=new T.Frustum();
 const water=new T.Box3(new T.Vector3(-3.8,floorSurface,7.22),new T.Vector3(3.8,floorSurface+.05,14.45));
 const originalVisible=floors.map(()=>true), clip=new T.Vector4(),q=new T.Vector4();
 const plane=new T.Plane(), normal=new T.Vector3(0,1,0), point=new T.Vector3(0,clipHeight,0);
 const u={f09Reflection:{value:rt.texture},f09ReflectMatrix:{value:mat},
  f09ReflectStep:{value:uvStep},f09ReflectRect:{value:uvRect},f09ReflectOn:{value:0}};
 let on=enabled,lastGate=-1,lastUpdate=-Infinity,lastCloudTime=-Infinity,lastLook=false,dirty=true,draws=0;
 for(const m of new Set(floors.map(o=>o.material))){
  const previousCompile=m.onBeforeCompile, previousKey=m.customProgramCacheKey();
  m.onBeforeCompile=function(s, rr){
   previousCompile.call(this,s,rr);
   // Previous thaw material owns the physically motivated saturation/wetness fields.
   if(!s.fragmentShader.includes('float thawFilm'))return;
   Object.assign(s.uniforms,u);
   s.fragmentShader=`
   uniform sampler2D f09Reflection;
   uniform mat4 f09ReflectMatrix;
   uniform vec2 f09ReflectStep;
   uniform vec4 f09ReflectRect;
   uniform float f09ReflectOn;
   `+s.fragmentShader.replace('#include <opaque_fragment>',`
    if(f09ReflectOn>.002 && thawWater>.27 && thawTop>.5) {
     vec4 reflected=f09ReflectMatrix*vec4(vF09Thaw.x,10.013,vF09Thaw.z,1.);
     vec2 st=reflected.xy/max(.00001,reflected.w)*.5+.5;
     vec2 full=st*f09ReflectRect.zw+f09ReflectRect.xy;
     vec2 edge=min(full,1.-full);
     float valid=smoothstep(.008,.085,min(edge.x,edge.y))*step(.00003,reflected.w);
     float fresnel=.04+.96*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),5.);
     float waterFilm=smoothstep(.26,.80,thawWater)*(1.-.66*thawSalt);
     float wt=min(.73,(.045+.94*fresnel)*waterFilm)*valid*f09ReflectOn;
     if(wt>.001) {
      vec2 px=f09ReflectStep*mix(1.35,3.2,thawSalt);
      vec3 L=texture2D(f09Reflection,st).rgb*.44;
      L+=.14*(texture2D(f09Reflection,st+px*vec2(1.,.74)).rgb
             +texture2D(f09Reflection,st+px*vec2(-1.,.74)).rgb
             +texture2D(f09Reflection,st+px*vec2(1.,-.74)).rgb
             +texture2D(f09Reflection,st-px*vec2(1.,.74)).rgb);
      outgoingLight=mix(outgoingLight,L*.88,wt);
     }
    }
    #include <opaque_fragment>
   `);
  };
  m.customProgramCacheKey=()=>previousKey+'|foundry09-true-planar-v1';
  m.needsUpdate=true;
 }
 let revision=-1;
 function update(cam,elapsed=0){
  u.f09ReflectOn.value=0;
  if(!on||!cam.isPerspectiveCamera)return;
  const {x,y,z}=cam.position;
  if(y<floorSurface+.1||y>21||Math.abs(x)>17||z>27||z<-15)return;
  frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  if(!frustum.intersectsBox(water))return;
  const fade=(1-T.MathUtils.smoothstep(y,17,21))*(1-T.MathUtils.smoothstep(z,23,27))*(1-T.MathUtils.smoothstep(Math.abs(x),14,17));
  if(fade<=.001)return;
  const gate=ctx.getShutterOpen?.()||0;
  const gateChanged=Math.abs(lastGate-gate)>.0006;
  const sunset=ctx.sunset?.enabled===true, cloudTime=sunset?ctx.sunset.time:0;
  // A still observer can see a sweeping cloud in the actual puddle. Do not
  // re-project the world every frame if only the distant illumination moves.
  const lookChanged=sunset!==lastLook,cloudMoved=sunset&&(cloudTime<lastCloudTime||cloudTime-lastCloudTime>.36);
  if(lookChanged&&r.shadowMap.needsUpdate)return;
  const changed=!previous.equals(cam.matrixWorld)||!lens.equals(cam.projectionMatrix);
  if(revision===ctx.lightRevision&&!changed&&!gateChanged&&!lookChanged&&!cloudMoved&&!dirty&&elapsed-lastUpdate<1.2){u.f09ReflectOn.value=fade;return;}
  // Split-flip Y around the puddle plane, correcting camera handedness. The
  // oblique near clip removes content under the real floor, not only beneath the camera.
  mc.position.set(x,2*floorSurface-y,z);
  cam.getWorldDirection(dir);dir.y*=-1;
  up.set(0,1,0).transformDirection(cam.matrixWorld);up.y*=-1;up.negate();
  mc.up.copy(up);mc.lookAt(look.copy(mc.position).add(dir));mc.updateMatrixWorld();
  mc.near=cam.near;mc.far=cam.far;mc.fov=cam.fov;mc.aspect=cam.aspect;
  mc.projectionMatrix.copy(cam.projectionMatrix);
  mat.multiplyMatrices(mc.projectionMatrix,mc.matrixWorldInverse);
  // A 22 mm offset keeps dry pavement out of the reflected view in the open.
  // It would also cut a slot below a closed leaf. The indoor floor is culled
  // explicitly below, so clip exactly at the bottom of the plate when sealed.
  point.y=z<13.995?10.0001+(clipHeight-10.0001)*T.MathUtils.smoothstep(gate,0,.016):clipHeight;
  plane.setFromNormalAndCoplanarPoint(normal,point).applyMatrix4(mc.matrixWorldInverse);
  clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
  const p=mc.projectionMatrix.elements;
  q.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);
  const d=clip.dot(q);
  if(Math.abs(d)<.00001)return;
  clip.multiplyScalar(2/d);
  p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w;
  mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
  r.getDrawingBufferSize(size);
  const cap=ctx.compact?330:760;
  const scale=Math.min(ctx.compact?.34:.47,cap/Math.max(size.x,size.y));
  let w=Math.max(2,Math.round(size.x*scale)),h=Math.max(2,Math.round(size.y*scale));
  uvRect.set(0,0,1,1);
  if(sunset&&ctx.allowReflectionCrop!==false&&fitCrop(w,h)){
   w=rect.z-rect.x;h=rect.w-rect.y;
   mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
  }else cropping=false;
  rt.setSize(w,h);uvStep.set(1/w,1/h);
  const target=r.getRenderTarget(),auto=r.shadowMap.autoUpdate,needs=r.shadowMap.needsUpdate;
  r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=false;
  floors.forEach((o,i)=>{originalVisible[i]=o.visible;o.visible=false});
  try{ctx.mirrorBins?.begin(mc);r.setRenderTarget(rt);r.state.buffers.depth.setMask(true);r.clear();r.render(scene,mc);draws++;}
  finally{ctx.mirrorBins?.end();floors.forEach((o,i)=>o.visible=originalVisible[i]);r.setRenderTarget(target);
   r.shadowMap.autoUpdate=auto;r.shadowMap.needsUpdate=needs;}
  revision=ctx.lightRevision;previous.copy(cam.matrixWorld);lens.copy(cam.projectionMatrix);
  lastGate=gate;lastUpdate=elapsed;lastCloudTime=cloudTime;lastLook=sunset;dirty=false;u.f09ReflectOn.value=fade;
 }
 return {update,setEnabled(v){if(on!==!!v){on=!!v;dirty=true;}},get draws(){return draws;},get cropFraction(){return uvRect.z*uvRect.w;},target:rt};
}
