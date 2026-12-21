// Floor-only directional finish. Existing static contact slot; same draw list.
// R/G in the upper 2/3 are the unchanged fine floor/landing contact field.
// Lower 1/3 contains two bilinear 128×144 direction / energy / tint lobes.
// No sampling of the final frame and no dependence on a fixed view.
import {floorLobes,floorBlue} from './walk-lobes.js';
export function createWalkFinish(T,contact){
 const W=128,H=144,n=W*2,N=W*H;
 const src=contact.image.data;
 if(contact.image.width!==n||contact.image.height!==2*H||src.length!==8*N)
   return null;
 const enable={value:0},result={status:'idle',contact:{value:contact},enable,activate};
 function activate(){
  if(result.status!=='idle')return result.ready;
  result.status='loading';
  const key='foundry09://interior-floor-optics';
  T.DefaultLoadingManager.itemStart(key);
  result.ready=(async()=>{
    try{
      const raw=atob(floorLobes),bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      const blob=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
      const values=new Uint8Array(await new Response(blob).arrayBuffer());
      if(values.length!==8*N)throw Error('invalid angular map length');
      const pixels=new Uint8Array(24*N);
      for(let i=0;i<4*N;i++){
        pixels[4*i]=src[2*i];pixels[4*i+1]=src[2*i+1];
      }
      const atlas=new T.DataTexture(pixels,n,3*H,T.RGBAFormat,T.UnsignedByteType);
      atlas.name='Foundry / floor contacts and strip irradiance';
      atlas.colorSpace=T.NoColorSpace;atlas.minFilter=atlas.magFilter=T.LinearFilter;
      // Planar byte stream, one horizontal predictor per 128-cell row.
      for(let c=0,j=0;c<4;c++)for(let s=0;s<2;s++)for(let y=0;y<H;y++){
        let a=0,k=16*N+4*(y*n+s*W)+c;
        for(let x=0;x<W;x++,k+=4)pixels[k]=(a+=values[j++]);
      }
      atlas.needsUpdate=true;result.contact.value=atlas;enable.value=1;result.status='ready';
    }catch(e){result.status='fallback';console.warn('Floor: base material retained',e?.message);}
    finally{T.DefaultLoadingManager.itemEnd(key);}
  })();
  return result.ready;
 }
 return result;
}

export const WALK_PARS=`
#define F09_WALK_FINISH
uniform float f09FloorEnabled;
// Recover a first directional moment. Energy is the coherent component of
// real visible irradiance. Angular blur and the observer stay entirely live.
vec3 f09FloorLobe(vec4 field,vec3 normalW,vec3 viewW,float rough,vec3 f0){
 vec3 m=(field.rgb*255.-vec3(128.,0.,128.))/vec3(254.,508.,254.);
 float e=dot(m,m);
 if(e<.000025)return vec3(0.);
 vec3 l=m*inversesqrt(e);
 float nl=max(0.,dot(normalW,l)),nv=max(.055,dot(normalW,viewW));
 vec3 h=normalize(l+viewW);
 float nh=max(0.,dot(normalW,h));
 // Glints on sealed aggregate are broad. Do not create a second mirror
 // on areas already covered by the live thaw-water capture.
 float a=max(.17,rough*rough),a2=a*a+.004;
 float d=nh*nh*(a2-1.)+1.;
 float D=a2/max(.000001,d*d);
 float G=.50/max(.005,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
 vec3 F=f0+(1.-f0)*pow(clamp(1.-dot(viewW,h),0.,1.),5.);
 float q=field.a;
 float red=.90+q/1.96;
 float blue=dot(vec3(q*q,q,1.),vec3(${floorBlue.map(v=>v.toFixed(7)).join(',')}));
 float green=(1.-.2126*red-.0722*blue)/.7152;
 return vec3(red,green,blue)*(e*D*G*min(1.75,nl/max(.15,l.y)))*F;
}
`;
export const WALK_BODY=`
 #ifdef F09_WALK_FINISH
 if(f09FloorEnabled>.5 && uF09Practical>.5 && f09N.y>.66){
    vec2 group0=clamp(f09OcclUV,vec2(.00390625,.00347223),vec2(.99609375,.99652777));
    group0=group0*vec2(.5,1./3.)+vec2(0.,2./3.);
    vec3 walkEye=f09V*mat3(viewMatrix);
    vec3 response=f09FloorLobe(texture2D(uF09Contact,group0),f09N,walkEye,f09Rough,material.specularColor)
      +f09FloorLobe(texture2D(uF09Contact,group0+vec2(.5,0.)),f09N,walkEye,f09Rough,material.specularColor);
    float finish=smoothstep(.18,.365,f09Rough);
    reflectedLight.directSpecular+=.96*finish*response*f09Reach*f09TightSpec;
 }
 #endif
`;
