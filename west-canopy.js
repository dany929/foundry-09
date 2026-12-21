import {capsule} from './west-canopy-field.js';

// One small service gate receives this coating, not every box in the city.
export function gateFinish(tint) {
 if([0xd9dce1,0xcfd3da,0xf2f1ee].includes(tint))return 3;
 if([0x868585,0x817f7d,0x777977,0x7c7062].includes(tint))return 1;
 if([0x81807c,0xa9a9a2,0x85827e].includes(tint))return 2;
 return 0;
}
export function makeWestCanopy(T,ctx,rough) {
 const m=new T.MeshStandardMaterial({color:0xffffff,metalness:.0,roughness:.62});
 const tl={value:new T.Data3DTexture(new Uint8Array(4),1,1,1)}, ready={value:0};
 tl.value.needsUpdate=true;
 const full=!!ctx.renderer?.isWebGLRenderer&&!ctx.compact&&ctx.renderer.capabilities.maxTextures>=16;
 if(full&&typeof DecompressionStream==='function'){
   const id='foundry09://west-checkpoint-return';T.DefaultLoadingManager.itemStart(id);
   (async()=>{try{
     const a=Uint8Array.from(atob(capsule),q=>q.charCodeAt(0));
     const data=new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
     if(data.length!==23*51*33*4)throw Error('unexpected canopy survey length');
     const b=new T.Data3DTexture(data,23,51,33);b.type=T.UnsignedByteType;b.format=T.RGBAFormat;
     b.minFilter=b.magFilter=T.LinearFilter;b.unpackAlignment=1;b.needsUpdate=true;b.name='Gatehouse / daylight transfer';
     tl.value.dispose();tl.value=b;ready.value=1;
   }catch(e){console.warn('West gate keeps diffuse fallback',e?.message);}
    finally{T.DefaultLoadingManager.itemEnd(id);}})();
 }
 m.customProgramCacheKey=()=> 'foundry09-west-canopy-s1-'+(full?'survey':'lite');
 m.onBeforeCompile=s=>{
  s.uniforms.axGateGrain={value:rough}; s.uniforms.axGateCast={value:ctx.scene.getObjectByName('Citadel / concrete')?.material?.map||rough};if(full){s.uniforms.axGateField=tl;s.uniforms.axGateReady=ready;}
  s.vertexShader='attribute float axGateFinish; varying float axGF; varying vec3 axGP;\n'+s.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\naxGF=axGateFinish;axGP=mvPosition.xyz*mat3(viewMatrix)+cameraPosition;');
  const header=[
'varying float axGF; varying vec3 axGP; uniform sampler2D axGateGrain,axGateCast;',
full?'uniform highp sampler3D axGateField; uniform float axGateReady;':'',
'float axSeg(vec2 p,vec2 a,vec2 b){vec2 ab=b-a;return length(p-a-ab*clamp(dot(p-a,ab)/max(.0001,dot(ab,ab)),0.,1.));}',
'float axMark(vec2 p){',
' float d=axSeg(p,vec2(.39,.98),vec2(.02,.37));d=min(d,axSeg(p,vec2(.02,.37),vec2(.58,.37)));d=min(d,axSeg(p,vec2(.40,.98),vec2(.40,.03)));',
' d=min(d,axSeg(p,vec2(.76,.079),vec2(.72,-.081)));',
' d=min(d,axSeg(p,vec2(1.40,.95),vec2(.95,.95)));d=min(d,axSeg(p,vec2(.95,.95),vec2(.95,.54)));',
' d=min(d,axSeg(p,vec2(.95,.54),vec2(1.33,.54)));d=min(d,axSeg(p,vec2(1.33,.54),vec2(1.43,.41)));',
' d=min(d,axSeg(p,vec2(1.43,.41),vec2(1.43,.14)));d=min(d,axSeg(p,vec2(1.43,.14),vec2(1.31,.055)));d=min(d,axSeg(p,vec2(1.31,.055),vec2(.95,.055)));',
' d=min(d,axSeg(p,vec2(1.80,.055),vec2(1.80,.94)));d=min(d,axSeg(p,vec2(1.80,.94),vec2(2.08,.44)));',
' d=min(d,axSeg(p,vec2(2.08,.44),vec2(2.36,.94)));d=min(d,axSeg(p,vec2(2.36,.94),vec2(2.36,.055)));return d;}',
'float axGateSeam(float x,float period){return abs(fract((x+.5*period)/period)-.5)*period;}',
'float axStrip(vec3 p,vec3 n){',
' float f=0.;for(int i=-1;i<=1;i+=2){vec3 dr=vec3(-59.05,6.323,float(i)*1.51)-p;',
' if(dr.y<=0.)continue;for(int j=-1;j<=1;j++){vec3 v=dr+vec3(0.,0.,float(j)*.93);',
' float r2=dot(v,v)+.036;f+=(j==0?.4444:.2778)*max(0.,dot(v,n))*dr.y/(r2*r2);}}',
' return f; }'
  ].join('\n')+'\n';
  s.fragmentShader=header+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',[
'#include <color_fragment>',
'vec3 axN=normalize(cross(dFdx(axGP),dFdy(axGP)))*(gl_FrontFacing?1.:-1.);',
'vec3 axAbs=abs(axN);vec2 axUv=axAbs.y>.67?axGP.xz:(axAbs.x>axAbs.z?axGP.zy:axGP.xy);',
'float axCast=1.-smoothstep(.16,.24,abs(axGF-1.));',
'float axZinc=1.-smoothstep(.16,.24,abs(axGF-2.));',
'float axFrost=step(2.7,axGF);',
'float axFoot=max(length(dFdx(axUv)),length(dFdy(axUv)));',
'float axMetric=smoothstep(.35,.74,texture2D(axGateGrain,axUv*.43+vec2(.137,.219)).r);',
'float axFine=texture2D(axGateGrain,axUv*3.75+vec2(.51,.17)).r-.5;',
'float axHeight=axGP.y-(2.30*clamp((axGP.x+69.)/14.,0.,1.));',
'float axCurb=1.-smoothstep(.06,.74,axHeight+.22*axMetric);',
'float axCap=1.-smoothstep(.025,.45,abs(axGP.y-7.17));',
'float axDown=1.-smoothstep(.025,.55,abs(axGP.y-6.64));',
'float axEdge=axGateSeam(axGP.z-.37,1.228);',
'float axVis=1.-smoothstep(.028,.130,axFoot);',
'float axLap=(1.-smoothstep(.006,.027+axFoot*.45,axEdge))*axVis*step(6.55,axGP.y)*step(.78,axAbs.x);',
'float axRun=exp(-axGateSeam(axUv.x-0.16,1.228)*14.)*(1.-smoothstep(0.,.76,7.19-axGP.y))*axVis;',
'float axWet=clamp(.54*axCurb+.38*axRun+.21*axDown*(.38+.62*axMetric),0.,.89);',
'float axScale=.18*axMetric+.13*axFine;',
'vec2 axPanelUv=axUv/vec2(15.,10.)+vec2(.19,.07);',
'float axStone=dot(texture2D(axGateCast,axPanelUv).rgb,vec3(.2126,.7152,.0722));',
'float axBlotch=clamp((axStone-.408)*2.3,-.49,.47);',
'float axDripBase=axGateSeam(axGP.z+.24,2.456);',
'float axDrip=exp(-axDripBase/(.067+.055*clamp(7.29-axGP.y,0.,2.)))*exp(-max(0.,7.29-axGP.y)*.73);',
'float axWashed=smoothstep(.22,.84,axMetric+.38*axBlotch);',
'float axKick=(1.-smoothstep(.035,.53,axHeight+.22*axBlotch))*(.31+.69*axWashed);',
'axWet=clamp(axWet+axDrip*.42,0.,.9);',
'axScale+=axBlotch*(.43+.45*axCast)+.18*axDrip*(axFine-.19);',

'vec3 axSalt=vec3(.33,.35,.37);',
'diffuseColor.rgb*=1.+axScale*(.28+.72*axCast)-.27*axWet-.125*axLap;',
'diffuseColor.rgb=mix(diffuseColor.rgb,axSalt, (.09+.22*axCast)*axCurb*axMetric*(1.-axFrost));',
'diffuseColor.rgb+=vec3(.029,.030,.031)*axCap*axMetric*axVis*(1.-axFrost);',
'diffuseColor.rgb*=1.-.26*axDrip*(1.-axFrost);',
'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.252,.235),axKick*.43*(1.-axFrost));',
'vec2 axTag=(vec2(axGP.z,axGP.y)-vec2(6.17,4.44))/.405;',
'float axStroke=axMark(axTag);float axF=max(.013,max(fwidth(axTag.x),fwidth(axTag.y))*.55);',
'float axPaint=(1.-smoothstep(.041-axF,.041+axF,axStroke))*(1.-smoothstep(.24,.60,axF));',
'axPaint*=smoothstep(.64,.96,-axN.x)*(1.-smoothstep(.14,.26,abs(axGP.x+60.44)));',
'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.624,.528),axPaint*(.65+.31*axWashed));'

  ].join('\n'));
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',[
'#include <roughnessmap_fragment>',
'roughnessFactor=mix(.52+.21*axMetric,.77+.10*axMetric,axCast);',
'roughnessFactor=mix(roughnessFactor,.34+.18*axMetric,axZinc);',
'roughnessFactor=mix(roughnessFactor,mix(.32,.44,axCast),axWet);',
'roughnessFactor+=.12*axBlotch*(1.-axZinc);',
'roughnessFactor=mix(roughnessFactor,.84,axFrost);'
  ].join('\n')).replace('#include <metalnessmap_fragment>',
   '#include <metalnessmap_fragment>\nmetalnessFactor=.66*axZinc*(1.-.60*axWet);');
  // Rolled sheet bead is ~26mm across, unlike the meter-scale concrete panel.
  // Filter it before differentiating; far views retain the real silhouette.
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',[
'#include <normal_fragment_maps>',
'float axH=(.00275*axLap+.00055*axFine*axCast)*axVis;',
'vec3 axDx=dFdx(-vViewPosition),axDy=dFdy(-vViewPosition);',
'vec3 axA=cross(axDy,normal),axB=cross(normal,axDx);float axDet=dot(axDx,axA);',
'vec3 axTilt=sign(axDet)*(dFdx(axH)*axA+dFdy(axH)*axB)/max(abs(axDet),.000008);',
'normal=normalize(normal-axTilt*min(1.,.29/max(.0001,length(axTilt))));'
  ].join('\n'));
  const probe=full?[
'#if defined(S09_DOME)',
'if(s09UseDome>.5&&axGateReady>.5&&s09SunMode>.5){',
' vec3 gn=normalize(normal*mat3(viewMatrix));',
' vec3 uv=(clamp((axGP+gn*.37-vec3(-66.,.24,-10.))/.625,vec3(0.),vec3(22.,16.,32.))+.5)/vec3(23.,17.,33.);',
' vec4 lower=textureLod(axGateField,vec3(uv.x,uv.y/3.,uv.z),0.);lower*=lower;',
' float down=textureLod(axGateField,vec3(uv.x,(uv.y+1.)/3.,uv.z),0.).r;down*=down;',
' vec4 op=textureLod(axGateField,vec3(uv.x,(uv.y+2.)/3.,uv.z),0.);op.yzw=(op.yzw*255.-128.)/126.;',
' float t=acos(clamp(-gn.y,-1.,1.)),h=sqrt(max(.0,1.-gn.y*gn.y)),up=.5+.5*gn.y;',
' vec4 L=vec4(up,.367552597*t*gn.xz,.735105194*(h+t*gn.y)-1.732050808*up);',
' float vis=clamp(dot(L,op),0.,up);',
' vec3 bent=t*gn+vec3(0.,h,0.)+op.gab*vec3(2.,1.,2.);bent.y=max(.14,bent.y);',
' vec3 ray=bent*(206.-axGP.y)+(axGP-vec3(0.,38.,0.))*bent.y;',
' vec2 duv=.5+ray.xz/(2.25*(length(ray)+ray.y));',
' vec4 hs=textureLod(s09Dome,duv,5.7);vec4 us=textureLod(s09Dome,vec2(.5),5.7);',
' vec2 v=abs(gn.xz)*(1.-abs(gn.y))/max(.001,abs(gn.x)+abs(gn.z));',
' float ret=v.x*(gn.x<0.?lower.x:lower.y)+v.y*(gn.z<0.?lower.z:lower.w)+max(0.,-gn.y)*down;',
' vec3 flux=hs.rgb/max(.005,hs.a)*vis+us.rgb/max(.005,us.a)*ret+vec3(.016,.019,.023)*max(0.,up-vis);',
' reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,material.diffuseColor*flux,.90);',
'}','#endif'
  ].join('\n'):'';
  s.fragmentShader=s.fragmentShader.replace('#include <aomap_fragment>',
  '#include <aomap_fragment>\n'+probe+'\nreflectedLight.indirectDiffuse+=material.diffuseColor*vec3(.95,.58,.30)*axStrip(axGP,normalize(normal*mat3(viewMatrix)));');
 };
 return m;
}

// Receivers lie only on the existing sloped approach or the immediately
// adjoining road. The same two physical 2.4 m lenses light a wet BRDF;
// no highlight is painted into pavement UVs, no direct light above a lamp.
export function westCanopyFloor(shader){
 shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',[
 '#include <aomap_fragment>',
 'if(slabPos.x> -70. && slabPos.x< -49.5 && abs(slabPos.z)<8. && slabPos.y<3.5){',
 ' vec3 n=normalize(normal*mat3(viewMatrix)),V=geometryViewDir*mat3(viewMatrix);',
 ' float nv=max(.02,dot(n,V));vec3 src=vec3(4.65,2.90,1.62);',
 ' float a=max(.032,material.roughness*material.roughness),a2=a*a;',
 ' float sum=0.;vec3 spec=vec3(0.);',
 ' for(int side=-1;side<=1;side+=2){vec3 dr=vec3(-59.05,6.323,float(side)*1.51)-slabPos;',
 '  for(int j=-1;j<=1;j++){vec3 ray=dr+vec3(0.,0.,.93*float(j));float r2=dot(ray,ray)+.04,r=inversesqrt(r2);',
 '   vec3 l=ray*r;float nl=clamp(dot(n,l),0.,1.);float w=(j==0?.44444:.27778)*.576*(nl*max(0.,l.y))/r2;',
 '   vec3 H=normalize(V+l);float nh=max(0.,dot(n,H)),vh=max(0.,dot(V,H));',
 '   float denominator=1.+nh*nh*(a2-1.),D=a2/(3.14159265*denominator*denominator);',
 '   float g=.5/max(.0001,nl*sqrt(a2+(1.-a2)*nv*nv)+nv*sqrt(a2+(1.-a2)*nl*nl));',
 '   vec3 F=material.specularColor+(1.-material.specularColor)*pow(1.-vh,5.);',
 '   sum+=w;spec+=w*D*g*F;',
 '  }',
 ' }',
 ' float fall=(1.-smoothstep(6.0,8.0,abs(slabPos.z)))*(1.-smoothstep(7.8,10.,abs(slabPos.x+59.05)));',
 ' reflectedLight.directDiffuse+=material.diffuseColor*src*(sum*fall/3.14159265);',
 ' reflectedLight.directSpecular+=src*spec*fall;',
 '}'
 ].join('\n'));
}
