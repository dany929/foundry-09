// A glaze-free shading normal on four physical inner cast rims, not on the
// outer authors' 760x760mm weather bevel and never on the snow receivers.
// Instance-free positions are evaluated in authored metres; chord distance is
// exact to the production sections, not distance to an ideal circle or image.
export function installRoofInnerReturn(shader,count){
 const qa=new URLSearchParams(globalThis.location?.search||'');if(qa.get('qa')==='1'&&qa.get('roofrim')==='0')return;
 const width='0.0285+0.0035*sin(0.55*a*10.544+sign(dp.x)*1.81+sign(dp.z)*2.07)+0.0024*cos(1.02*a*10.544+sign(dp.x)*0.41)';
 const m='#include <lights_physical_fragment>';
 shader.fragmentShader=shader.fragmentShader.replace(m,`
 // rimDeposit >= -1 is untouched snow/profile state. -2 / -3 tag only
 // the exact indexed inner deck and return assigned by the authoring call.
 if(f09RimDepth<-1.5){
   vec3 dp=vDetailP;
   vec2 rel=abs(dp.xz)-vec2(30.5,11.7);
   const float begin=-1.081408714588698;
   const float end=3.14159265358979;
   float a=atan(rel.x,rel.y);
   if(a<begin-0.01)a+=6.28318530717958;
   float chord=(end-begin)/${count.toFixed(1)};
   float j=clamp(floor((a-begin)/chord),0.,${(count-1).toFixed(1)});
   float mid=begin+(j+.5)*chord;
   vec2 midpointDir=vec2(sin(mid),cos(mid));
   float deckFace=f09RimDepth> -2.5?1.:0.;
   float capY=dp.z>0.?50.25:47.89;
   float distanceInto=abs(mix(capY-dp.y,dot(rel,midpointDir)-10.544*cos(.5*chord),deckFace));
   float width=${width};
   float roll=1.-smoothstep(0.,width,distanceInto);
   if(roll>0.){
      vec2 r=normalize(rel)*sign(dp.xz);
      vec3 sharedRimN=normalize(mat3(viewMatrix)*vec3(-r.x,1.,-r.y));
      normal=normalize(mix(normal,sharedRimN,roll));
   }
 }
 ${m}`);
}
