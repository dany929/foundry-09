// A real offline diffuse bounce from the triangle room. The binary RGBA8
// volume is baked, compact and independent of the camera or material artwork.
import {giDeflated,giMeta} from './cine-gi-data.js';

export function createCineGI(ctx){
 const {THREE:T}=ctx,[nx,ny,nz]=giMeta.dims;
 const blank=new T.Data3DTexture(new Uint8Array([0,0,0,0]),1,1,1);
 blank.format=T.RGBAFormat;blank.type=T.UnsignedByteType;blank.needsUpdate=true;
 const low=new T.Vector3(...giMeta.low), inverse=new T.Vector3(...giMeta.high).sub(low);
 inverse.set(1/inverse.x,1/inverse.y,1/inverse.z);
 const enable={value:0};
 const uCineGI={value:blank};
 const uniforms={uCineGI,uCineGILow:{value:low},uCineGIRange:{value:inverse},
  uCineGIDims:{value:new T.Vector3(nx,ny,nz)},uCineGIScale:{value:new T.Vector3(...giMeta.scale)},uCineGIWeight:enable};
 let active=false,available='unloaded',pending=null;
 // WebGL Walk keeps only the harmless 1-texel placeholder. The decompressor
 // consumes a local JS string; no fetch, renderer backend change or workers.
 function prepare(){
  if(pending||available!=='unloaded')return pending;
  if(typeof DecompressionStream!=='function'||typeof Blob!=='function'||typeof atob!=='function'){
    available='fallback';return null;
  }
  available='decoding';
  const key='foundry09://baked-diffuse-field';
  T.DefaultLoadingManager.itemStart(key);
  pending=(async()=>{
   try{
    const base=Uint8Array.from(atob(giDeflated),c=>c.charCodeAt(0));
    const stream=new Blob([base]).stream().pipeThrough(new DecompressionStream('deflate'));
    const field=new Uint8Array(await new Response(stream).arrayBuffer());
    if(field.byteLength!==nx*ny*nz*2*3*4)throw new Error('Incorrect baked volume size');
    const t=new T.Data3DTexture(field,nx*2,ny*3,nz);
    t.format=T.RGBAFormat;t.type=T.UnsignedByteType;
    t.minFilter=t.magFilter=T.LinearFilter;t.unpackAlignment=1;t.name='Foundry 09 / diffuse transport';
    t.needsUpdate=true;uCineGI.value=t;available='ready';
   }catch(err){available='fallback';console.warn('Cinematic bounce: using the compatibility cache',err?.message);}
   finally{T.DefaultLoadingManager.itemEnd(key);}
  })();
  return pending;
 }
 const setEnabled=v=>{active=!!v&&ctx.allowBakedGI!==false;
  if(active)prepare();else enable.value=0;
 };
 return{uniforms,setEnabled,update(dt){
  if(active&&available==='ready')enable.value=T.MathUtils.damp(enable.value,1,8.2,Math.min(.20,dt||0));
 },get ready(){return pending;},get status(){return available;}};
}

export const GI_PARS=`
uniform sampler3D uCineGI;
uniform vec3 uCineGILow,uCineGIRange,uCineGIDims,uCineGIScale;
uniform float uCineGIWeight;
vec4 f09DecodeBounce(vec3 q,vec3 n,float source,float level) {
 vec3 a=(clamp(q,vec3(0.),vec3(1.))*(uCineGIDims-1.)+.5)/uCineGIDims;
 a.xy=(a.xy+vec2(0.,source))/vec2(2.,3.);
 vec4 energy=texture(uCineGI,a);
 vec3 directional=texture(uCineGI,a+vec3(.5,0.,0.)).rgb*2.-1.;
 vec3 diffuse=energy.rgb*energy.rgb*level * max(.18,1.+dot(n,directional));
 return vec4(diffuse,energy.a);
}
`;
export const GI_BODY=`
  vec3 f09BakedDiffuse=vec3(0.0);
  if(uCineGIWeight>.0001) {
    vec3 q=(vInsideP+f09N*.235-uCineGILow)*uCineGIRange;
    vec4 lampsGI=f09DecodeBounce(q,f09N,0.,uCineGIScale.x);
    float confidence=smoothstep(.19,.91,lampsGI.a)*uCineGIWeight;
    // Color calibration only: source positions, receivers and occlusion are in
    // the fixed volume. Existing direct illumination is still evaluated below.
    vec3 skyGI=vec3(0.);
    float p=clamp((uF09LeafY-10.)/4.70,0.,1.);
    if(p>.0001) {
      vec3 mid=f09DecodeBounce(q,f09N,1.,uCineGIScale.y).rgb;
      if(p<=.5)skyGI=mid*(p*2.);
      else skyGI=mix(mid,f09DecodeBounce(q,f09N,2.,uCineGIScale.z).rgb,p*2.-1.);
    }
    vec3 legacy=vec3(f09C0.a,f09CX.a,f09CY.a)*(.63-.45*f09N.y);
    f09Ambient=max(vec3(0.),f09Ambient-legacy*confidence);
    f09BakedDiffuse=(lampsGI.rgb*3.15+skyGI*(3.5*uF09SkyMod))*confidence;
  }
`;
