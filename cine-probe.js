// Optional prefiltered interior specular reference. Captured from this room
// using an offscreen HDR target, not photography; a single compact atlas.
import { probeMeta, probeDeflated } from './cine-probe-data.js';
export function createCineProbe(ctx){
 const {THREE:T}=ctx,[w,h]=probeMeta.dimensions;
 const black=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);
 black.needsUpdate=true;
 const tex={value:black}, strength={value:0};
 const uniforms={
   uF09Probe:tex,uF09ProbeWeight:strength,
   uF09ProbeDims:{value:new T.Vector4(w,h,probeMeta.tile,probeMeta.size)},
   uF09ProbeCurve:{value:probeMeta.curve},
   uF09ProbeA:{value:new T.Vector3(...probeMeta.pos[0])},
   uF09ProbeB:{value:new T.Vector3(...probeMeta.pos[1])}
 };
 let active=false,loading=null,status='off';
 function enable(on){
  active=!!on&&ctx.allowCineProbes===true;
  if(!active){strength.value=0;return}
  if(loading||status!=='off')return;
  if(typeof DecompressionStream!=='function'||typeof Blob!=='function'||typeof atob!=='function'){
    status='fallback';return;
  }
  const tag='foundry09://baked-specular-probes';
  T.DefaultLoadingManager.itemStart(tag);status='decoding';
  loading=(async()=>{
   try{
    const z=Uint8Array.from(atob(probeDeflated),c=>c.charCodeAt(0));
    const bytes=new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    if(bytes.length!==w*h*4)throw new Error('incorrect atlas dimensions');
    const atlas=new T.DataTexture(bytes,w,h,T.RGBAFormat,T.UnsignedByteType);
    atlas.colorSpace=T.NoColorSpace;atlas.minFilter=atlas.magFilter=T.LinearFilter;
    atlas.name='Foundry 09 / offline roughness convolution';atlas.needsUpdate=true;
    tex.value=atlas;status='ready';
   }catch(e){status='fallback';console.warn('Room probes unavailable; continuing with analytic fixtures',e?.message);}
   finally{T.DefaultLoadingManager.itemEnd(tag);}
  })();
 }
 return {uniforms,enable,update(dt){
  if(active&&status==='ready')strength.value=T.MathUtils.damp(strength.value,1,7.7,Math.min(dt||0,.2));
 },get ready(){return loading},get status(){return status}};
}
export const PROBE_PARS=`
uniform sampler2D uF09Probe;
uniform vec4 uF09ProbeDims;
uniform vec3 uF09ProbeA,uF09ProbeB;
uniform float uF09ProbeWeight,uF09ProbeCurve;
vec2 f09Oct(vec3 q){
 q/=max(.001,abs(q.x)+abs(q.y)+abs(q.z));
 if(q.z<0.)q.xy=(1.-abs(q.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),q.xy));
 return q.xy*.5+.5;
}
vec3 f09ProjectProbe(vec3 p,vec3 r,vec3 anchor){
 vec3 a=vec3(-9.31,10.025,-12.85), b=vec3(9.31,28.20,7.72);
 vec3 sg=mix(vec3(-1.),vec3(1.),step(vec3(0.),r));
 vec3 inv=sg/max(abs(r),vec3(.0001));
 vec3 limits=max((a-p)*inv,(b-p)*inv);
 float t=clamp(min(limits.x,min(limits.y,limits.z)),.05,38.);
 return normalize(p+t*r-anchor);
}
float f09RoughIndex(float r) {
 if(r<.2)return clamp((r-.07)/.13,0.,1.);
 if(r<.34)return 1.+(r-.2)/.14;
 if(r<.48)return 2.+(r-.34)/.14;
 if(r<.64)return 3.+(r-.48)/.16;
 return 4.+clamp((r-.64)/.19,0.,1.);
}
vec3 f09CaptureRadiance(vec3 r,float rough,float slot){
 vec2 tc=vec2(2.5)+f09Oct(r)*(uF09ProbeDims.w-1.);
 float level=f09RoughIndex(rough),base=floor(level);
 tc.x+=slot*uF09ProbeDims.z;tc.y+=base*uF09ProbeDims.z;
 vec2 a=tc/uF09ProbeDims.xy;
 vec2 b=a+vec2(0.,uF09ProbeDims.z/uF09ProbeDims.y)*step(base,4.1);
 vec3 aa=(exp2(texture2D(uF09Probe,a).rgb*uF09ProbeCurve)-1.)*.3333333;
 vec3 bb=(exp2(texture2D(uF09Probe,b).rgb*uF09ProbeCurve)-1.)*.3333333;
 return mix(aa,bb,fract(level));
}
`;
export const PROBE_BODY=`
  if(uF09ProbeWeight>.001&&uF09Metal>.5&&f09Rough<.78){
    vec3 p=vInsideP+f09N*.04;
    float wa=smoothstep(-2.4,2.4,distance(p,uF09ProbeB)-distance(p,uF09ProbeA));
    vec3 B=vec3(0.),A=vec3(0.);
    if(wa<.999){
      vec3 dr=f09ProjectProbe(p,f09R,uF09ProbeB);
      float gateH=smoothstep(10.,14.60,uF09LeafY);
      if(gateH>.001)B+=f09CaptureRadiance(dr,f09Rough,1.)*gateH;
      if(gateH<.999)B+=f09CaptureRadiance(dr,f09Rough,2.)*(1.-gateH);
    }
    if(wa>.001)A=f09CaptureRadiance(f09ProjectProbe(p,f09R,uF09ProbeA),f09Rough,0.);
    float interference=(1.-smoothstep(.51,.78,f09Rough))*.63*uF09ProbeWeight;
    f09Rad=mix(f09Rad,mix(B,A,wa)*1.38,interference);
  }
`;
