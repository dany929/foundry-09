import {flue,tankElbow,exchanger,lipGLSL} from './plant-mounts.js';
import {SUNSET_CLOUD_GLSL} from './sunset-clouds.js';
import {SUNSET_STEAM_GLSL} from './sunset-steam.js';

// Foundry 09 / directional scattering. Scene distances are in metres.
// This file writes scattered radiance and remaining transmission. It does not
// alter any materials, cast additional shadows, or re-render scene geometry.
const AIR_VERT=`
varying vec2 aUv;
void main(){aUv=.5+.5*position.xy;gl_Position=vec4(position.xy,0.,1.);}
`;
const AIR_FRAG=`
precision highp sampler3D;
varying vec2 aUv;
uniform sampler2D cOpaqueDepth,cSunDepth;
uniform sampler3D cAerosol;
uniform mat4 cProjectionI,cCameraW,cShadowW;
uniform vec3 cSunFrom,cSunTint,cSkyTint,cCameraPosition;
uniform vec2 cShadowStep;
uniform float cClock,cLeafY;
uniform int cSteps;
uniform bool cOrtho,cPreviewUnshadowed;
#include <common>
#include <packing>
${SUNSET_CLOUD_GLSL}
${SUNSET_STEAM_GLSL}

vec3 airWorld(vec2 st,float zd){
  vec4 p=cProjectionI*vec4(st*2.-1.,zd*2.-1.,1.);
  return (cCameraW*vec4(p.xyz/max(abs(p.w),1.e-7),1.)).xyz;
}
vec2 airBox(vec3 o,vec3 d,vec3 lo,vec3 hi){
  vec3 inv = 1./mix(d,vec3(.000001),lessThan(abs(d),vec3(.000001)));
  vec3 a=(lo-o)*inv,b=(hi-o)*inv;
  vec3 n=min(a,b),f=max(a,b);
  return vec2(max(max(n.x,n.y),n.z),min(min(f.x,f.y),f.z));
}
float airOccluders(vec3 p,float broad){
  vec4 d=cShadowW*vec4(p,1.);
  vec3 q=d.xyz/d.w;
  if(q.x<=0.004||q.x>=.996||q.y<=.004||q.y>=.996||q.z<0.||q.z>=1.)return 1.;
  if(cPreviewUnshadowed)return 1.;
  // Filter a penumbra of approximately 20–50 cm to avoid resolving the
  // detached four-pixel edges of a full res solid shadow inside the aerosol.
  vec2 a=cShadowStep*broad;
  float visible=0.;
  for(int j=0;j<2;j++)for(int i=0;i<2;i++){
    vec2 k=(vec2(float(i),float(j))-.5)*vec2(1.438,1.414);
    float z=unpackRGBAToDepth(texture2D(cSunDepth,q.xy+k*a));
    visible+=smoothstep(-.00027,.00013,z-q.z);
  }
  return visible*.25;
}
float airRegion(vec3 p){
  float face=smoothstep(-13.45,-12.4,p.z)*(1.-smoothstep(13.89,14.67,p.z));
  float width=mix(9.4,3.81,smoothstep(7.45,8.63,p.z));
  return face*smoothstep(10.,10.54,p.y)*(1.-smoothstep(27.9,28.7,p.y))*
        (1.-smoothstep(width-.43,width+.2,abs(p.x)));
}
float airGate(vec3 p){
  if(cSunFrom.z<=0.||cLeafY<10.05)return 0.;
  float t=max(0.,(13.9-p.z)/cSunFrom.z);
  vec2 near=p.xy+cSunFrom.xy*t;
  float u=max(0.,(14.26-p.z)/cSunFrom.z);
  vec2 far=p.xy+cSunFrom.xy*u;
  float blur=.047+.0052*u;
  float trans=smoothstep(-blur,blur,cLeafY-max(near.y,far.y))*
               smoothstep(-blur,blur,min(near.y,far.y)-10.)*
               smoothstep(-blur,blur,3.82-max(abs(near.x),abs(far.x)));
  if(p.z<=8.88){
    vec2 s=p.xy+cSunFrom.xy*max(0.,(7.38-p.z)/cSunFrom.z);
    vec2 h=p.xy+cSunFrom.xy*((8.66-p.z)/cSunFrom.z);
    float baffle=smoothstep(-blur,blur,2.67-max(abs(s.x),abs(h.x)))*
                   smoothstep(-blur,blur,14.345-max(s.y,h.y));
    trans*=mix(1.,baffle,1.-smoothstep(8.40,8.88,p.z));
  }
  return trans;
}
float airExhaust(vec3 p,vec3 origin,float reach,float intensity,float stepLen,float noise){
  const vec3 axis=vec3(-.932,0.,-.363), turn=vec3(.363,0.,-.932);
  vec3 d=p-origin;
  float t=dot(d,axis);
  if(t<-.86||t>reach)return 0.;
  float u=max(0.,t)/reach;
  float core=.33+.132*max(0.,t);
  float lifting=.12+sqrt(max(0.,t)+.10)*1.08;
  float yc=d.y-lifting;
  float sideways=dot(d,turn)-(.66*u*sin(t*.31+cClock*.29));
  float r2=sideways*sideways+.66*yc*yc;
  // Step-width prefilter keeps a thin advected plume smooth when distant.
  float spread=core*core+.067*stepLen*stepLen;
  float gaussian=exp(-.79*r2/spread)*(core*core*inversesqrt(spread*spread));
  return intensity*gaussian*smoothstep(-.82,.9,t)*(1.-smoothstep(.47,1.,u))*
          (.58+.60*noise)/(1.+1.09*u);
}
vec4 airConcentration(vec3 p,float stepLen,vec3 ray){
  const vec3 wind=vec3(-.932,0.,-.363);
  vec3 flow=p-wind*cClock*.62;
  vec2 f=textureLod(cAerosol,flow*vec3(.0118,.049,.0165),.0).rg;
  // Spatial variation, not a screen mask. Thin drift accumulates in district
  // streets and around the apron. Distant upper air carries almost no mass.
  float ground=exp(-max(0.,p.y-1.6)*.122);
  float above=exp(-max(0.,p.y-7.4)*.063);
  float variation=smoothstep(.265,.738,f.r*.69+f.g*.31);
  float e0=1.-smoothstep(18.,45.,p.y);
  float left=exp(-length((p.xz-vec2(-61.,27.))*vec2(.024,.011))*
                  length((p.xz-vec2(-61.,27.))*vec2(.024,.011)));
  float approach=exp(-abs(p.x-21.)*.026)*exp(-abs(p.z-71.)*.012);
  float dense=.00027+.00158*ground*(.27+1.24*variation)+
              .00089*above*(1.12*left+.88*approach)*(.24+.82*variation);
  dense*=e0*(1.-smoothstep(129.,166.,max(abs(p.x),abs(p.z))));
  vec2 vapour=vec2(0.);
  if(s09SunMode>.5){dense*=.72;vapour=sunsetSteam(p,stepLen,ray);dense+=vapour.x;}
  else{dense+=airExhaust(p,${lipGLSL(tankElbow)},23.6,.0134,stepLen,f.g)
        +airExhaust(p,${lipGLSL(exchanger)},21.1,.0129,stepLen,f.g)
        +airExhaust(p,${lipGLSL(flue)},8.61,.0056,stepLen,f.r);}
  float inside=airRegion(p);
  float vis=exp(-abs(p.z-12.96)*.35)*(1.-smoothstep(12.2,16.8,p.y));
  float hall=exp(-abs(p.z-2.77)*.142)*smoothstep(9.92,11.5,p.y)*(1.-smoothstep(21.0,26.9,p.y));
  float dust=(.00070*vis+.00049*hall)*(.42+.97*f.g);
  return vec4(mix(dense,dust,inside),inside,vapour*(1.-inside));
}
float practicalRay(vec3 p,vec3 source,float width,vec3 aim,float maxDistance){
  vec3 near=source+vec3(clamp(p.x-source.x,-width*.5,width*.5),0.,0.);
  vec3 v=p-near;
  float r2=dot(v,v);
  float facing=dot(v,aim)*inversesqrt(.0001+r2);
  return smoothstep(.52,.85,facing)*(1.-smoothstep(maxDistance*.65,maxDistance,sqrt(r2)))/
         (1.+.16*r2);
}
vec3 airPractical(vec3 p){
  // Real positions of the strip-lamp lenses in interior-light.js, including
  // the oblique C-04 inspection bar. No dust illumination behind the door.
  const vec3 inspector=vec3(.4813,-.3810,-.7918);
  float blue=practicalRay(p,vec3(-4.60,17.802,6.42),2.88,inspector,10.35);
  float white=practicalRay(p,vec3(0.,14.377,9.82),3.11,vec3(0.,-.9976,.0698),5.65);
  float warm=practicalRay(p,vec3(0.,14.377,12.68),3.11,vec3(0.,-.9976,.0698),5.36);
  return blue*vec3(3.8,4.14,4.6)+white*vec3(2.08,2.02,1.87)+warm*vec3(2.67,2.02,1.43);
}
void main(){
  float d=texture2D(cOpaqueDepth,aUv).r;
  vec3 w0=airWorld(aUv,0.0);
  vec3 ro=cOrtho?w0:cCameraPosition;
  vec3 endpoint=airWorld(aUv,min(.9999998,d));
  vec3 rd=normalize(w0-cCameraPosition);
  if(cOrtho)rd=normalize(-cCameraW[2].xyz);
  float hit=max(0.,dot(endpoint-ro,rd));
  if(d>.9999998)hit=1.e4;
  vec2 limits=airBox(ro,rd,vec3(-167.,.12,-167.),vec3(167.,45.,167.));
  float t0=max(.025,limits.x),t1=min(hit,limits.y);
  if(t1<=t0+.02){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  // Midpoint integration uses a fixed world interval and a constant step count
  // for each profile: no history resets or extra sparkle when motion stops.
  float stepLength=min(t1-t0,244.)/float(cSteps);
  float phaseAngle=dot(rd,cSunFrom);
  float g=.618, term=max(.085,1.+g*g-2.*g*phaseAngle);
  float hg=(1.-g*g)*inversesqrt(term)/term;
  float phase=.61*hg+.39*(.75*(1.+phaseAngle*phaseAngle));
  float sunPower=clamp(.60*phase,.19,2.45);
  // A closed metal leaf blocks direct radiance even where air density
  // fades into the floor. Density is not visibility. Keep practical scatter.
  bool sealed=!cOrtho&&cLeafY<=10.0001&&ro.z<13.995&&ro.z> -13.55&&ro.y>9.99&&
    ro.y<(ro.z<8.?28.85:14.69)&&abs(ro.x)<(ro.z<8.?9.72:3.80);
  vec3 rad=vec3(0.);
  float tr=1.;
  for(int i=0;i<54;i++){
    if(i>=cSteps)break;
    float x=t0+(float(i)+.5)*stepLength;
    vec3 p=ro+rd*x;
    vec4 air=airConcentration(p,stepLength,rd);
    if(air.x<.00004)continue;
    if(air.z>.0)p+=rd*(air.w/air.x);
    float vis=airOccluders(p,clamp(2.0+stepLength*.28,1.65,4.65));
    if(sealed&&p.z<14.01)vis=0.;
    else if(air.y>.001)vis*=mix(1.,airGate(p),air.y);
    if(s09SunMode>.5&&vis>.004)vis*=s09CloudTrans(p);
    float fog=exp(-air.x*stepLength);
    // Forward scattering by snow grains and neutral diffuse sky irradiance
    // are integrated separately. The shaded medium is never an opaque card.
    vec3 scatter=cSkyTint*.328+cSunTint*sunPower*vis;
    // Cloudy winter skylight is redistributed by white droplets.
    // This is part of the extinction integral, not an additive sprite.
    if(s09SunMode>.5){
      vec3 water=cSkyTint*.31+vec3(1.08,1.01,.92)*dot(cSkyTint,vec3(.142,.472,.048));
      scatter=cSkyTint*.29+cSunTint*sunPower*vis*.54+water*clamp(air.z/air.x,0.,1.);
    }
    if(air.y>.025)scatter+=airPractical(p)*air.y;
    rad+=tr*(1.-fog)*scatter;
    tr*=fog;
  }
  gl_FragColor=vec4(rad,tr);
}`;

// Reproject depth at the four coarse samples and discard samples from behind
// the full-res surface. Foreground railings and roof edges do not acquire halos.
export const CINEMA_AIR_PARS=`
uniform sampler2D cAir,cAirSceneDepth;
uniform vec2 cAirSize,cAirNearFar;
uniform bool cAirOn;
uniform float cAirLowSun;
uniform mat4 cAirProjectionI,cAirCameraW;
float cAirDepth(float z){
  if(planView)return mix(cAirNearFar.x,cAirNearFar.y,z);
  return cAirNearFar.x*cAirNearFar.y/(cAirNearFar.y-z*(cAirNearFar.y-cAirNearFar.x));
}
vec4 cAirLookup(vec2 uv){
  float z0=texture2D(cAirSceneDepth,uv).r;
  float h=cAirDepth(z0);
  vec2 v=uv*cAirSize-.5;
  vec2 b=floor(v),f=fract(v);
  vec4 acc=vec4(0.),allAir=vec4(0.),quadDepth=vec4(0.);float w=0.;
  for(int j=0;j<2;j++)for(int i=0;i<2;i++){
    vec2 jv=vec2(float(i),float(j));
    vec2 q=clamp((b+jv+.5)/cAirSize,.5/cAirSize,1.-.5/cAirSize);
    float z1=texture2D(cAirSceneDepth,q).r;
    quadDepth[i+2*j]=z1;
    float depth=cAirDepth(z1);
    vec2 linear=1.-abs(jv-f);
    float edge=exp2(-3.4*abs(depth-h)/clamp(.0125*h,.37,4.6));
    float weight=linear.x*linear.y;
    vec4 tap=texture2D(cAir,q);
    float k=weight*edge;
    w+=k;acc+=k*tap;
    allAir+=weight*tap;
  }
  // A grazing street can span tens of metres between adjacent depth
  // samples. The four are still coplanar in *raw* perspective depth.
  // Test this on the precise full-resolution texels actually sampled,
  // never just their nominal low-resolution UVs. The mixed difference
  // rejects an occluding railing or a roof edge crossing the footprint.
  if(!planView && cAirLowSun>.5 && w<.12 && h<.995*cAirNearFar.y){
    // A silhouette behind the finite air march cannot occlude air
    // already in front of it. Reject the entire footprint if *any*
    // tap is nearer, even when its value is outweighed by the others.
    vec3 o=cAirCameraW[3].xyz;
    vec3 d=mat3(cAirCameraW)*(cAirProjectionI*vec4(uv*2.-1.,1.,1.)).xyz;
    vec3 inv=1./mix(d,vec3(1.e-6),lessThan(abs(d),vec3(1.e-6)));
    vec3 a=(vec3(-167.,.12,-167.)-o)*inv,hiV=(vec3(167.,45.,167.)-o)*inv;
    vec3 farV=max(a,hiV);
    float zExit=min(min(farV.x,farV.y),farV.z);
    float nearest=cAirDepth(min(min(quadDepth.x,quadDepth.y),min(quadDepth.z,quadDepth.w)));
    if(min(h,nearest)>max(0.,zExit)*1.03+1.)return allAir;
    vec2 size=vec2(textureSize(cAirSceneDepth,0));
    vec2 lo=floor((max(b,vec2(0.))+.5)*size/cAirSize);
    vec2 hi=floor((min(b+vec2(1.),cAirSize-1.)+.5)*size/cAirSize);
    vec2 t=clamp((floor(uv*size)-lo)/max(vec2(1.),hi-lo),0.,1.);
    float fit=mix(mix(quadDepth.x,quadDepth.y,t.x),mix(quadDepth.z,quadDepth.w,t.x),t.y);
    float kink=abs((quadDepth.x-quadDepth.y)-(quadDepth.z-quadDepth.w));
    float misfit=abs(fit-z0)+.33*kink;
    float limit=6.e-7+.008*cAirNearFar.x/h;
    float planarity=1.-smoothstep(.18*limit,limit,misfit);
    float rescue=(1.-smoothstep(.004,.12,w))*planarity;
    acc+=rescue*allAir; w+=rescue;
  }
  return w>.00085?acc/w:vec4(0.,0.,0.,1.);
}
`;
export const CINEMA_AIR_BLEND=`
  if(cAirOn){
    vec4 pAir=cAirLookup(pUv);
    col=col*pAir.a+pAir.rgb;
  }
`;

function bakeDensity(T) {
  // Tileable, deterministic scalar wind field. Complementary bands avoid
  // obvious cells, and neither changes with screen resolution or frame rate.
  const n=32,d=new Uint8Array(n*n*n*2), A=new Float32Array(n*n*n),B=new Float32Array(n*n*n);
  let seed=1397459023;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)*2.3283064365386963e-10);
  const a=(p,q,t)=>p+(q-p)*t;
  for(let s=4;s<=32;s*=2){
    const f=Float32Array.from({length:s**3},rnd), amp=s===4?.632:s===8?.36:s===16?.19:.077;
    const smooth=t=>t*t*(3-2*t),m=s-1,at=(x,y,z)=>f[((z&m)*s+(y&m))*s+(x&m)];
    for(let z=0,i=0;z<n;z++){
      const sz=z*s/n,k=sz|0,c=smooth(sz-k);
      for(let y=0;y<n;y++){
        const sy=y*s/n,j=sy|0,b=smooth(sy-j);
        for(let x=0;x<n;x++,i++){
          const sx=x*s/n,u=sx|0,p=smooth(sx-u);
          const m0=a(a(at(u,j,k),at(u+1,j,k),p),a(at(u,j+1,k),at(u+1,j+1,k),p),b);
          const m1=a(a(at(u,j,k+1),at(u+1,j,k+1),p),a(at(u,j+1,k+1),at(u+1,j+1,k+1),p),b);
          const g=(a(m0,m1,c)-.5)*amp;
          A[i]+=g;B[(i+1117)%A.length]+=g*(s===4?.31:1.71);
        }
      }
    }
  }
  for(let i=0;i<A.length;i++){
    d[i*2]=Math.max(0,Math.min(255,128+307*A[i]));
    d[i*2+1]=Math.max(0,Math.min(255,128+315*B[i]));
  }
  const t=new T.Data3DTexture(d,n,n,n);
  t.format=T.RGFormat;t.type=T.UnsignedByteType;t.unpackAlignment=1;
  t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping;
  t.minFilter=t.magFilter=T.LinearFilter;t.name='Foundry · airborne snow';t.needsUpdate=true;
  return t;
}

export function createCinematicAir(T,{renderer,sun,opaqueDepth,compact=false,getShutterOpen=()=>0,weather}){
  const floatTarget=renderer.extensions.has('EXT_color_buffer_float');
  const target=new T.WebGLRenderTarget(2,2,{
    type:floatTarget ? T.HalfFloatType : T.UnsignedByteType,
    colorSpace:T.NoColorSpace,magFilter:T.NearestFilter,minFilter:T.NearestFilter,
    depthBuffer:false,stencilBuffer:false
  });
  target.texture.name='Foundry · scattered radiance / air transmission';
  const state={active:false,quality:1,time:0,unshadowed:false};
  const u={
    cOpaqueDepth:{value:opaqueDepth}, cSunDepth:{value:null}, cAerosol:{value:null},
    cProjectionI:{value:new T.Matrix4()},cCameraW:{value:new T.Matrix4()},cShadowW:{value:sun.shadow.matrix},
    cSunFrom:{value:new T.Vector3()},cSunTint:{value:new T.Color()},
    cSkyTint:{value:new T.Color(0x9faebf)},cCameraPosition:{value:new T.Vector3()},
    cShadowStep:{value:new T.Vector2()},cClock:{value:0},cSteps:{value:36},cLeafY:{value:10},
    cOrtho:{value:false},cPreviewUnshadowed:{value:false},...weather.uniforms,
  };
  const composite={
    cAir:{value:target.texture},cAirSceneDepth:{value:opaqueDepth},
    cAirOn:{value:false},cAirLowSun:weather.uniforms.s09SunMode,cAirProjectionI:u.cProjectionI,cAirCameraW:u.cCameraW,cAirSize:{value:new T.Vector2(2,2)},cAirNearFar:{value:new T.Vector2()}
  };
  const m=new T.ShaderMaterial({
    vertexShader:AIR_VERT,fragmentShader:AIR_FRAG,uniforms:u,
    toneMapped:false,depthWrite:false,depthTest:false,blending:T.NoBlending
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;
  const screen=new T.Scene();screen.add(mesh);
  const passCamera=new T.Camera();
  const sunT=new T.Vector3();
  function draw(cam,w,h,depth=opaqueDepth){
    // The composite binds active samplers even with the air branch off.
    // A tier change may have disposed the previously bound HDR depth, so
    // refresh both bindings before any early return.
    u.cOpaqueDepth.value=composite.cAirSceneDepth.value=depth;
    if(!state.active||!sun.shadow.map?.texture){composite.cAirOn.value=false;return;}
    if(!u.cAerosol.value)u.cAerosol.value=bakeDensity(T);
    const f=compact?.39:state.quality>1?.60:.46;
    const aw=Math.max(1,Math.floor(w*f)),ah=Math.max(1,Math.floor(h*f));
    target.setSize(aw,ah);composite.cAirSize.value.set(aw,ah);
    composite.cAirOn.value=true;
    composite.cAirNearFar.value.set(cam.near,cam.far);
    u.cOrtho.value=!!cam.isOrthographicCamera;u.cProjectionI.value.copy(cam.projectionMatrixInverse);
    u.cCameraW.value.copy(cam.matrixWorld);
    u.cCameraPosition.value.setFromMatrixPosition(cam.matrixWorld);
    u.cSunFrom.value.setFromMatrixPosition(sun.matrixWorld).sub(sunT.setFromMatrixPosition(sun.target.matrixWorld)).normalize();
    u.cSkyTint.value.setHex(weather.active?0x6f869b:0x9faebf);
    u.cSunTint.value.copy(sun.color).multiplyScalar(.90*(sun.intensity/2.87));
    u.cSunDepth.value=sun.shadow.map.texture;
    u.cShadowStep.value.set(1/sun.shadow.map.width,1/sun.shadow.map.height);
    u.cSteps.value=compact?22:state.quality>1?52:36;
    u.cClock.value=state.time;u.cLeafY.value=10.+Math.min(4.70,Math.max(0,getShutterOpen()||0)*5.34);
    u.cPreviewUnshadowed.value=state.unshadowed;
    renderer.setRenderTarget(target);renderer.render(screen,passCamera);
  }
  return {state,composite,draw};
}
