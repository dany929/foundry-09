// Short temporal resolve for the live, FP16 perspective. No samples are
// retained on plan, material inspection, accessible or low-memory paths.
// Reproject from the authored (not jittered) lens. A cut, moving shutter,
// changed sun, scale or interrupted frame seeds a centred new image.
// Color history is intentionally kept AFTER grading and extinction. The
// first draft retained linear HDR before air, which shimmered on movement.
// Store eye depth separately in the unused FP16 alpha. The short history
// expires in physical time, not only frame count (people and vapour move).
const shader=`
varying vec2 pUv;
uniform mat4 oldFromNew;
uniform sampler2D currentColour,currentDepth,oldImage;
uniform vec2 pixel,rangeZ;
uniform float retention,travel,stillEdgeWeight;
// Reversible decorrelated signal in explicit display space. A very
// hot room light must not bleach its neighbours after moving off an edge.
vec3 packC(vec3 v){
  vec3 p=v;
  return vec3(.25*(p.r+p.b)+.5*p.g,.5*(p.r-p.b),.5*p.g-.25*(p.r+p.b));
}
float metricZ(vec2 uv){float d=texture2D(currentDepth,uv).r;return rangeZ.x*rangeZ.y/max(rangeZ.x,rangeZ.y-d*(rangeZ.y-rangeZ.x));}
vec3 unpackC(vec3 y){
  vec3 b=max(vec3(y.x+y.y-y.z,y.x+y.z,y.x-y.y-y.z),vec3(0.));return b;
}
void main(){
  vec4 source=texture2D(currentColour,pUv);
  vec3 now=source.rgb;
  float d=texture2D(currentDepth,pUv).r;
  float z=rangeZ.x*rangeZ.y/max(rangeZ.x,rangeZ.y-d*(rangeZ.y-rangeZ.x));
  // A negative history depth marks a mobile surface. Keep both leading
  // and trailing edges current when someone passes a stationary observer.
  bool reactive=source.a<.99;
  gl_FragColor=vec4(now,reactive?-z:z);
  if(retention<.01)return;
  vec4 q=oldFromNew*vec4(pUv*2.-1.,d*2.-1.,1.);
  vec2 uv=q.xy/max(.0001,q.w)*.5+.5;
  if(q.w<=.0||any(lessThan(uv,.5*pixel))||any(greaterThan(uv,1.-.5*pixel)))return;
  vec4 old=texture2D(oldImage,uv);
  float activeEdge=(reactive||old.a<.0)?1.:0.;
  float speed=length((uv-pUv)/pixel);
  float miss=abs(abs(old.a)-q.w*z)/max(.25,z);
  float reject=travel*smoothstep(.008,.13,miss);
  if(reject>.995)return;
  vec3 p=packC(now),lo=p,hi=p,sum=p,sum2=p*p;
  for(int y=-1;y<=1;++y)for(int x=-1;x<=1;++x){
    if(x==0&&y==0)continue;
    vec3 c=packC(texture2D(currentColour,pUv+vec2(float(x),float(y))*pixel).rgb);
    sum+=c;sum2+=c*c;lo=min(lo,c);hi=max(hi,c);
  }
  vec3 avg=sum/9.;
  vec3 sigma=sqrt(max(vec3(0.),sum2/9.-avg*avg));
  vec3 guard=mix(vec3(.014,.006,.006),vec3(.0048,.0032,.0032),travel);
  vec3 width=sigma*mix(3.,1.34,travel)+guard;
  lo=max(lo-guard,avg-width);hi=min(hi+guard,avg+width);
  vec3 before=packC(old.rgb);
  vec3 history=clamp(before,lo,hi);
  float f=1.-smoothstep(.006,.10,length(before-history));
  float t=retention*(1.-reject)*mix(.28,1.,f);
  t*=1.-.46*smoothstep(.35,5.,speed);
  if(travel<.5&&activeEdge<.5&&stillEdgeWeight>.0&&hi.x-lo.x>.125){
    // Repeated subpixel sky/metal coverage is a stationary depth edge, not
    // a moving highlight. Keep a slightly longer coverage estimate only at
    // genuine static depth steps. Motion and reactive objects keep the
    // existing rejection, bounds and short shutter of the original filter.
    float zr=metricZ(pUv+vec2(pixel.x,0.)),zw=metricZ(pUv-vec2(pixel.x,0.));
    float zu=metricZ(pUv+vec2(0.,pixel.y)),zd=metricZ(pUv-vec2(0.,pixel.y));
    float zl=min(z,min(min(zr,zw),min(zu,zd)));
    float zh=max(z,max(max(zr,zw),max(zu,zd)));
    float edge=smoothstep(.08,.21,(zh-zl)/max(1.,zl))*smoothstep(.125,.21,hi.x-lo.x);
    t=mix(t,max(t,stillEdgeWeight),edge);
  }

  if(activeEdge>.5)t=min(t,mix(.43,.015,smoothstep(.014,.09,length(before-p))));
  gl_FragColor=vec4(unpackC(mix(p,history,t)),reactive?-z:z);
}
`;
const pattern=[[-3,1],[3,-1],[-1,-3],[1,3],[1,-3],[-1,3],[-3,-1],[3,1]];

export function makeResolve(ctx,base){
  const {THREE:T,renderer:r}=ctx;
  const stats={count:0,evicted:0,samples:0};
  const pair=[];
  const display=new T.WebGLRenderTarget(2,2,{depthBuffer:false,stencilBuffer:false,colorSpace:T.NoColorSpace});
  const blit=new T.ShaderMaterial({...base,fragmentShader:`
    varying vec2 pUv;uniform sampler2D source;
    void main(){gl_FragColor=vec4(texture2D(source,pUv).rgb,1.);}`,
    uniforms:{source:{value:null}},blending:T.NoBlending});
  let current=0,width=0,height=0,j=0,prevGate=0,prevTime=0,prevCamera=null,revision=-1,settled=0;
  const proj=new T.Matrix4(),inv=new T.Matrix4(),prevVP=new T.Matrix4(),prevWorld=new T.Matrix4();
  const previous=new T.Vector3(),p=new T.Vector3(),oldF=new T.Vector3(),f=new T.Vector3();
  const u={currentColour:{value:null},currentDepth:{value:null},oldImage:{value:null},
    oldFromNew:{value:new T.Matrix4()},rangeZ:{value:new T.Vector2()},pixel:{value:new T.Vector2()},
    retention:{value:0},travel:{value:0},stillEdgeWeight:{value:0}};
  const material=new T.ShaderMaterial({...base,fragmentShader:shader,uniforms:u,blending:T.NoBlending});
  function clear(){
    if(stats.count)stats.evicted++;
    j=stats.count=settled=0;
  }
  function release(){
    clear();
    for(const item of pair)item.dispose();
    pair.length=0;u.oldImage.value=u.currentColour.value=u.currentDepth.value=null;
    display.setSize(2,2);blit.uniforms.source.value=null;
    width=height=0;prevCamera=null;
  }
  function begin(cam,view,w,h,active){
    if(!active||!cam.isPerspectiveCamera||!ctx.sunset?.enabled||ctx.compact||ctx.referenceAudit||ctx.reducedMotion||!ctx.allowResolve){
      if(pair.length)release();
      return false;
    }
    p.setFromMatrixPosition(cam.matrixWorld);
    f.setFromMatrixColumn(cam.matrixWorld,2);
    const dt=ctx.sunset.time-prevTime,gate=ctx.getShutterOpen?.()||0;
    const delta=p.distanceTo(previous),tilt=f.distanceTo(oldF);
    if(w!==width||h!==height||cam!==prevCamera||revision!==ctx.lightRevision||dt<0||dt>.3||delta>1.0||tilt>.063||
        Math.abs(gate-prevGate)>.0001||!cam.projectionMatrix.equals(proj)||r.shadowMap.needsUpdate)clear();
    if(!pair.length)for(let i=0;i<2;i++){
      const tex=new T.WebGLRenderTarget(w,h,{depthBuffer:false,stencilBuffer:false,
        type:T.HalfFloatType,colorSpace:T.NoColorSpace});
      tex.texture.name='Foundry · short history '+i;
      pair.push(tex);
    }
    if(w!==width||h!==height){for(const tex of pair)tex.setSize(w,h);display.setSize(w,h);width=w;height=h;}
    revision=ctx.lightRevision;prevCamera=cam;prevGate=gate;prevTime=ctx.sunset.time;oldF.copy(f);previous.copy(p);
    proj.copy(cam.projectionMatrix);inv.copy(cam.projectionMatrixInverse);
    if(prevWorld.equals(cam.matrixWorld)){
      u.oldFromNew.value.identity();u.travel.value=0;settled=Math.min(14,settled+1);
    }else{
      u.oldFromNew.value.copy(prevVP).multiply(cam.matrixWorld).multiply(inv);u.travel.value=1;settled=0;
    }
    prevWorld.copy(cam.matrixWorld);prevVP.multiplyMatrices(proj,cam.matrixWorldInverse);
    u.pixel.value.set(1/w,1/h);u.rangeZ.value.set(cam.near,cam.far);
    u.oldImage.value=stats.count?pair[current].texture:display.texture;
    u.currentColour.value=display.texture;u.currentDepth.value=view.depthTexture;
    stats.samples=view.samples;
    if(stats.count&&!u.travel.value){
      const tap=pattern[j++&7],scale=(view.samples>=4?.55:.89)*.25;
      cam.projectionMatrix.elements[8]+=tap[0]*scale/w;
      cam.projectionMatrix.elements[9]+=tap[1]*scale/h;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    }
    // Side steps reproject without jitter. Larger turns and shutter cuts
    // were already reset above; the first exposure is always centred.
    u.retention.value=Math.min(u.travel.value?.46:.915,stats.count/(stats.count+1),Math.exp(-Math.max(dt,0)/.155));
    u.stillEdgeWeight.value=(!u.travel.value&&settled>=7&&stats.count>=8)
      ? Math.min(.985,stats.count/(stats.count+1)+.083)*Math.exp(-Math.max(0.,dt)/.85) : 0.;
    return true;
  }
  function restore(cam){cam.projectionMatrix.copy(proj);cam.projectionMatrixInverse.copy(inv);}
  function resolve(screen,ortho,quad){
    const target=pair[current^1];quad.material=material;
    r.setRenderTarget(target);r.render(screen,ortho);current^=1;
    stats.count=Math.min(14,stats.count+1);
    blit.uniforms.source.value=target.texture;quad.material=blit;
    r.setRenderTarget(null);r.render(screen,ortho);
  }
  return {begin,restore,resolve,stats,display};
}
