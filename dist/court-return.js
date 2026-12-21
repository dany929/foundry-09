// Only the two inward faces below the viaduct bearings; no exposure, fake
// hemisphere, albedo replacement, or image-space brightening.
import {encoded,survey} from './court-return-data.js';
export function installCourtSurvey(ctx){
 const T=ctx.THREE;if(ctx.compact||!(ctx.renderer?.capabilities?.maxTextures>=16)||!ctx.renderer?.isWebGLRenderer)return null;
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
 if(bytes.length!==survey.bytes)return null;const tex=new T.DataTexture(new Uint16Array(bytes.buffer),24,120,T.RGBAFormat,T.HalfFloatType);
 tex.name='Underpass / real court diffuse return';tex.minFilter=tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;return {value:tex};
}
export const COURT_PARS=`
#if defined(S09_DOME) && defined(S09_BENT_FIELD)
uniform sampler2D p09Court;
vec4 p09Coeff(vec2 uv,float plane){
 return textureLod(p09Court,vec2(uv.x,(uv.y+plane)/8.),0.);
}
vec3 p09Sky(vec3 p,vec3 d){
 // Broad true sky sectors for a diffuse return, explicitly excluding the
 // solar disc (which is already traced at each contributing donor surface).
 vec2 uv=s09CloudUV(p,d);vec4 a=textureLod(s09Dome,uv,4.3),s=textureLod(s09DomeScatter,uv,4.3);
 float side=max(0.,dot(normalize(d),s09SunDir));
 return (a.rgb+s09Atmosphere(side,.09,s.rgb))/max(.001,a.a);
}
vec3 p09Irr(vec3 p){
 float radius=p.y>12.87?2.073:1.925;
 vec2 st=clamp(vec2((p.x-sign(p.x)*8.94)/radius*.5+.5,(p.y-10.01)/4.94),0.,1.);
 vec2 uv=(vec2(step(0.,p.x)*12.,0.)+.5+st*vec2(11.,14.))/vec2(24.,15.);
 vec3 bounce=p09Coeff(uv,0.).rgb*p09Sky(p,vec3(-.92,.392,0.))
            +p09Coeff(uv,1.).rgb*p09Sky(p,vec3(.92,.392,0.))
            +p09Coeff(uv,2.).rgb*p09Sky(p,vec3(0.,.392,-.92))
            +p09Coeff(uv,3.).rgb*p09Sky(p,vec3(0.,.392,.92))
            +p09Coeff(uv,4.).rgb*p09Sky(p,vec3(0.,1.,0.));
 vec4 m=p09Coeff(uv,7.);
 vec3 sun=p09Coeff(uv,5.).rgb*s09CloudTrans(vec3(m.x,0.,m.y))
          +p09Coeff(uv,6.).rgb*s09CloudTrans(vec3(m.z,0.,m.w));
 return bounce+vec3(1.079,.779,.529)*sun;
}
#endif
`;
export const COURT_EVAL=`
#if defined(S09_DOME) && defined(S09_BENT_FIELD)
 if(s09UseDome>.5&&s09SunMode>.5&&abs(abs(vWinterP.x)-8.94)<2.115&&abs(vWinterP.z-27.916)<.055
    &&vWinterP.y>9.985&&vWinterP.y<14.984&&winterN.z<-.93
    &&min(distance(vColor.rgb,p09High),distance(vColor.rgb,p09Low))<.001){
  // Replace all earlier indirect diffuse, including coarse solar snow return.
  // Dynamic direct source, normal, contact, spec and every other face unchanged.
  reflectedLight.indirectDiffuse=material.diffuseColor*p09Irr(vWinterP);
 }
#endif
`;
