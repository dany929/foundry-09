// Local physical finishes for the forward-west test bearing only.
// No LUT, added lights, painted shadows or view-dependent albedo; reuses AX15 samplers.
import {formAtlas} from "./shoe-formwork-data.js";
const pars = `
float ax16mfSq(float v){return v*v;}
float ax16mfHash(vec2 c){
  vec3 p=fract(vec3(c.xyx)*vec3(.1031,.1099,.13787));
  p+=dot(p,p.yxz+23.89); return fract((p.x+p.y)*p.z);
}
float ax16mfField(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(ax16mfHash(i),ax16mfHash(i+vec2(1.,0.)),f.x),
             mix(ax16mfHash(i+vec2(0.,1.)),ax16mfHash(i+vec2(1.)),f.x),f.y);
}
float ax16mfLine(float d,float w,float px){
  // Coverage instead of a fixed pixel width. A subpixel tie cone/joint
  // disappears with distance instead of aliasing into a black checkerboard.
  float blur=max(.0008,px*.53);
  return min(1.,w/blur)*(1.-smoothstep(max(0.,w-blur),w+blur,abs(d)));
}
vec3 ax16mfRelief(vec3 base,float h,vec3 dx,vec3 dy,float capSlope){
  vec3 a=cross(dy,base),b=cross(base,dx);
  float d=dot(dx,a);
  vec3 g=(dFdx(h)*a+dFdy(h)*b)*sign(d)/max(1e-9,abs(d));
  return normalize(base-g*min(1.,capSlope/max(.0001,length(g))));
}
`;
const c=(T,k)=>{
 const v=new T.Color(k);return 'vec3('+[v.r,v.g,v.b].map(n=>n.toFixed(7)).join(',')+')';
};
const eq=(T,k)=>'(distance(vColor.rgb,'+c(T,k)+')<.00055)';
function treatment(T,steel){
 const prefix=`
  // vMasonry is the original fabrication mesh's metres, not screen UVs.
  vec3 ax16p=vec3(vMasonry.z,vMasonry.x,vMasonry.w);
  vec2 ax16q=vec2(-ax16p.x-30.5,ax16p.z-11.7);
  float ax16t=dot(ax16q,vec2(.627,.7790193)),ax16v=dot(ax16q,vec2(.7790193,-.627));
  bool ax16west=ax16p.x< -36.&&ax16p.z>12.&&ax16v>4.;
  float ax16px=max(.0001,max(length(dFdx(ax16p)),length(dFdy(ax16p))));
  vec3 ax16dx=dFdx(-vViewPosition),ax16dy=dFdy(-vViewPosition);
  float ax16y=ax16p.y;
  bool ax16foot=ax16west&&ax16t>24.24&&ax16t<29.2&&ax16y>2.18&&ax16y<6.81;
 `;
 if(steel){
  const qa=typeof location==='undefined'?null:new URLSearchParams(location.search);
  const flatAlbedo=qa?.get('qa')==='1'&&qa.get('steelalbedo')==='0';
  const flatNormal=qa?.get('qa')==='1'&&qa.get('steelnormal')==='0';
  const flatRough=qa?.get('qa')==='1'&&qa.get('steelroughness')==='0';
  return prefix+`
   if(ax16foot){
    // Use the fabrication IDs and roll coordinate frame, not screen UVs or
    // distance to a triangle edge. All surface dimensions below are metres.
    bool web=${eq(T,'#20232b')}, endWall=${eq(T,'#46474d')},
      cap=${eq(T,'#393b42')}, shim=${eq(T,'#26282d')},
      sole=${eq(T,'#54565b')}||${eq(T,'#55555a')},
      nut=${eq(T,'#686663')}, washer=${eq(T,'#585957')},threadEnd=${eq(T,'#444548')};
    if(web||endWall||cap||shim||sole||nut||washer||threadEnd){
     float t=ax16t,v=ax16v,h=max(0.,ax16y-2.875);
     float nUp=clamp(vMasonry.y,0.,1.);
     float vertical=1.-smoothstep(.26,.68,abs(vMasonry.y));
     float top=smoothstep(.71,.97,nUp);
     // Low frequency lay of the original spray over rolled plate. Physically
     // based pigment between dark oxide-gray and the newly top-coated patch.
     const vec3 coat=vec3(.045,.052,.060), touchUp=vec3(.121,.128,.129), coilMean=vec3(.055,.061,.067);
     float panel=ax16mfField(vec2(t*.92+h*.08,h*.81+v*.65)+vec2(1.21,-2.31));
     float shell=smoothstep(.16,.74,panel);
     float spray=ax16mfField(vec2(t*3.15+v*.43,h*3.90)+vec2(5.17,3.24));
     float grainSoft=ax16mfField(vec2(t*28.0+v*18.1,h*19.5)+vec2(9.0,-6.3))-.5;
     float neargrain=1.-smoothstep(.016,.049,ax16px);
     vec3 pigment=coat*(.62+.73*shell+.25*(spray-.5)+.09*grainSoft*neargrain);
     float rough=.72-.11*shell+.09*(spray-.5)+.06*grainSoft*neargrain;
     float bare=0.,lift=0.;
     if(web||endWall){
       // A single maintenance pass below the near web seam. The hand-brushed
       // stripe coat follows the two actual transverse closures and base
       // weld. Soft edges follow touch-up stroke; no painted geometric seam.
       float seam=min(abs(t-25.237),abs(t-27.843));
       float shift=(ax16mfField(vec2(v*3.25+1.5,h*1.87))-.5)*.072;
       float cover=1.-smoothstep(.034,.186,max(0.,seam+shift));
       float soleWeld=1.-smoothstep(.028,.109,h+.018*(spray-.5));
       float stripe=max(soleWeld,cover*.81)*(web?1.:.42)*vertical;
       // Touch-up was brought outward from the actual t=25.237 end
       // wall. It follows a short stepped brush sweep on this web only.
       float bleft=smoothstep(25.19,25.30,t);
       float sweep=25.99+.32*(1.-smoothstep(.30,1.37,h))+.12*(spray-.5);
       float brightEdge=bleft*(1.-smoothstep(sweep-.15,sweep+.22,t));
       float reach=1.-smoothstep(.48,.94,abs(v-9.06));
       float touchArea=brightEdge*reach*(1.-smoothstep(.92,1.45,h+shift*.94))*
                   smoothstep(.10,.32,h)*vertical*(web?.89:.29)*(.77+.23*spray);
       float scuff=clamp(.78*stripe+.94*touchArea,0.,1.);
       pigment=mix(pigment,touchUp*(.84+.24*spray),scuff*.77);
       rough=mix(rough,.56+.10*spray,scuff*.84);
       // Two restrained wick paths originate at the seam and plate lip,
       // lose pigment as they broaden downhill, and stop above shelf water.
       float bleed1=abs(t-(25.35+.05*panel+.017*h));
       float bleed2=abs(t-(27.71-.04*panel-.023*h));
       float width=.024+.058*(1.-smoothstep(.12,2.4,h));
       float w=(exp(-pow(bleed1/width,2.0))*.56+exp(-pow(bleed2/(width*.82),2.0))*.36);
       float result=w*smoothstep(.10,.40,h)*exp(-h*.91)*vertical*(.64+.55*spray);
       pigment=mix(pigment,vec3(.108,.064,.039),result*.56);rough+=result*.10;
       // A dry coating's relief is in fractions of a millimetre. The
       // machining marks on a static web are roll marks, not long scrapes.
       float rolls=ax16mfField(vec2((v+.41*t)*30.0,h*1.8)+vec2(3.9,2.2))-.5;
       lift=(.00032*grainSoft+.00046*rolls*(.71-.32*scuff))*neargrain*vertical;
     }else if(cap||shim||sole){
       // Horizontal shelves catch melt; only the exposed cut plate finish
       // goes toward conductive metal. New scuffs originate at reachable
       // edge/fastening stations, never climb the face of the bearing.
       float q=t*1.12-v*.29,run=ax16mfField(vec2(q*3.0,v*.68)+vec2(3.6,-9.3));
       float basin=1.-smoothstep(.16,.73,abs((t-26.52)+.38*(v-8.32)));
       float melt=top*max(smoothstep(.56,.84,run+.19*(spray-.5))*.36,
                          basin*smoothstep(.18,.61,run)*(sole?.81:.41));
       float bandDist=min(abs(t-24.69),abs(t-28.61));
       float lip=(cap||shim)?(1.-smoothstep(.28,.86,abs(vMasonry.y))):0.;
       float splay=1.-smoothstep(.025,.112,bandDist);
       float chips=(sole&&top>.5?splay:0.)*smoothstep(.66,.83,spray*.78+panel*.22)*.42;
       bare=clamp(lip*(.49+.42*spray)+chips,0.,.93);
       pigment=mix(vec3(.069,.074,.078)*(.78+.35*shell+.14*grainSoft*neargrain),
                   vec3(.29,.307,.313)*(.65+.54*spray),bare);
       pigment*=1.-.35*melt;
       rough=mix(.65+.13*(spray-.5)-.32*melt,.375+.12*(run-.5),bare);
       float cutter=ax16mfField(vec2(v*28.0,t*2.4)+vec2(1.7,1.2))-.5;
       lift=(.00041*cutter*bare+.00023*grainSoft)*(1.-.65*melt)*neargrain;
     }else{
       // Actual hardware: plated nut flats, washer seat, darker exposed
       // fastener ends. Six flats and current contact silhouettes are mesh.
       bare=(threadEnd?.32:nut?.64:.55)*(.77+.23*panel);
       pigment=mix(vec3(.063,.065,.065),vec3(.221,.219,.205),bare);
       rough=.48+.15*(spray-.5)-.08*bare;
       lift=.0002*neargrain*grainSoft;
     }
     diffuseColor.rgb=${flatAlbedo?'(web||endWall?coilMean:(cap||shim||sole?vec3(.092,.096,.099):vec3(.140,.139,.132)))':'pigment'};
     roughnessFactor=${flatRough?'(web||endWall?.675:cap||shim||sole?.58:.47)':'clamp(rough,.29,.89)'};
     metalnessFactor=mix(.012,.83,bare);
     vec3 bodyNormal=normalize(mix(normal,nonPerturbedNormal,.82));
     normal=${flatNormal?'bodyNormal':'ax16mfRelief(bodyNormal,lift,ax16dx,ax16dy,.078)'};
    }
   }
 `;
 }
 return prefix+`
   bool ax16pad=ax16foot&&${eq(T,'#99958a')},ax16grout=ax16foot&&${eq(T,'#787369')};
   if(ax16pad||ax16grout){
    // Exposed cut perimeter and dry non-shrink grout are dielectrics.
    // Contact shadow is evaluated by the light pass, never painted here.
    float up=smoothstep(.71,.965,vMasonry.y);
    float splash=(1.-smoothstep(2.31,2.60+.055*(grime.r-.5),ax16y))*(1.-up);
    vec3 aggregate=vec3(.260,.247,.222)*(1.+.10*(wear.a-.5)+.06*(grime.g-.5));
    vec3 bed=vec3(.157,.148,.130)*(1.+.065*(wear.b-.5));
    diffuseColor.rgb=mix(aggregate,bed,float(ax16grout))*(1.-.24*splash);
    roughnessFactor=.817-.165*splash+.045*(grain-.5);
    metalnessFactor=.005; normal=normalize(mix(normal,nonPerturbedNormal,.66));
   }

   // The pad and giant form have different charts. World-normal orientation
   // selects a side; roughness/height reflect real manufactured relief.
   if((ax16pad||ax16grout)&& ax16FormReady>.5){
    vec3 N=normalize(nonPerturbedNormal*mat3(viewMatrix));
    float shortFace=clamp(abs(dot(N.xz,vec2(-.627,.7790193))),0.,1.);
    float a=clamp(.28+ax16t-24.49,0.,4.88);
    float b=clamp(5.23+ax16v-6.3,4.90,11.72);
    float outward=dot(N.xz,vec2(-.7790193,-.627));
    a=clamp(a+4.28*step(outward,-.27),.12,8.97);
    b=clamp(b+2.80*step(N.z,.08),.26,11.84);
    float h=clamp((ax16y-2.215)/.575,0.,1.);
    vec2 U=vec2(mix(a,b,smoothstep(.61,.89,shortFace))/12.,(556.5+h*203.)/768.);
    // Reuse the genuine world y-coordinate for the vertical face; on the
    // 35mm eased top arris, reduce the relief so it doesn't read chipped.
    vec4 C=texture2D(ax16FormAtlas,U);
    float face=1.-smoothstep(.47,.93,abs(N.y));
    float f=face*(ax16grout?.55:1.);
    float dryGain=max(.55,1.+1.46*(C.r-.5));
    float damp=clamp((C.a-.72)/.28,0.,1.);
    vec3 dye=mix(vec3(1.035,1.020,.973),vec3(.936,.967,1.008),damp*.73);
    diffuseColor.rgb*=mix(vec3(1.),dryGain*dye,ax16FormColor*f);
    float rr=clamp(.775+.51*(C.g-.5)-.15*damp,.539,.96);
    roughnessFactor=mix(roughnessFactor,rr,ax16FormNormal*(.4+.6*face));
    float height=(C.b-.5)*.0120*face*(1.-smoothstep(.029,.103,ax16px))*ax16FormNormal;
    normal=ax16mfRelief(normal,height,ax16dx,ax16dy,.19);
   }
   // Exact primary casting pigment. Accurate run/across selects the outer
   // member from its paired inner member even where their XY bounds overlap.
   if(ax16west&&ax16t>10.9&&ax16t<29.01&&${eq(T,'#bcb6a9')}){
    float t=ax16t,y=ax16y;
    float up=clamp(vMasonry.y,0.,1.);
    float wall=1.-smoothstep(.19,.51,abs(vMasonry.y));
    float local=smoothstep(10.9,13.52,t);
    float cap=22.135-(.776*max(0.,t-12.596));
    float drop=max(0.,cap-y);
    // Three individually formed pours. Their butt joints coincide with the
    // measured stations in plantOuterBearing. Shutter sheets run inside
    // each pour, stagger in height, and terminate at the true outer profile.
    float s0=t-12.596,s1=t-18.244,s2=t-23.903;
    float seam=min(abs(s0),min(abs(s1),abs(s2)));
    float lift=t<18.244?0.:(t<23.903?1.:2.);
    float first=t<18.244?12.596:(t<23.903?18.244:23.903);
    float bay=(t-first)/1.88567;
    float xPanel=(fract(bay+.5)-.5)*1.88567;
    float yPanel=(fract((y-.234-.132*lift)/1.22+.5)-.5)*1.22;
    float hideTop=smoothstep(.16,.44,drop);
    float lumber=ax16mfLine(xPanel,.0064,ax16px)+ax16mfLine(yPanel,.0052,ax16px);
    lumber=min(lumber,1.)*wall*hideTop;
    float band=ax16mfLine(seam,.014,ax16px)*wall;
    float refinish=.038*(ax16mfHash(vec2(lift,3.7))-.45)+.017*(ax16mfHash(vec2(floor(bay),floor((y-.234-.132*lift)/1.22)))-.5);
    refinish*=wall;
    // Two measured lip breaks are discrete sources. With increasing
    // drop the capillary band widens and loses concentration. No vertical
    // noise stripes across dry panels and no arbitrary circular dirt decal.
    float field=ax16mfField(vec2((t+1.37)*1.31,y*.51));
    float drift=.062*(field-.5)*min(drop,2.);
    float runoff=(exp(-ax16mfSq((s1+drift)/(.172+.037*drop)))*.72+
                  exp(-ax16mfSq((s2+drift)/(.25+.062*drop)))*.84)*exp(-.31*drop)*wall;
    runoff=clamp(runoff*(.74+.35*wear.g),0.,.95);
    // 28 mm plugged form ties on accessible vertical cheeks. Only resolved
    // at near range. A plugged cone is depressed; it is NOT a painted disc.
    vec2 tie=vec2((fract(bay*2.+.5-.53)-.5)*.942835,
                  (fract((y-.234-.132*lift)/1.22+.5-.51)-.5)*1.22);
    float tieCut=(1.-smoothstep(.006,.018+ax16px*.35,length(tie)))*wall*hideTop*(1.-smoothstep(.018,.07,ax16px));
    float close=1.-smoothstep(.038,.28,ax16px);
    // ACES input is scene-linear. Slightly shifted batch reflectance, not
    // coloured illumination; ordinary concrete is not a conductor.
    float paste=.91+refinish+.075*(ax16mfField(vec2(t*.56,y*.39))-.5)+.041*(wear.a-.5);
    vec3 calm=vec3(.365,.342,.306)*paste;
    calm*=1.-.305*runoff-.028*lumber-.083*band-.047*tieCut;
    vec3 ax16Cement=mix(diffuseColor.rgb,calm,(.80+.12*wall)*(1.-.72*smoothstep(.48,.86,up)));
    diffuseColor.rgb=mix(diffuseColor.rgb,ax16Cement,local);
    float r=.818-.233*runoff+.044*(wear.g-.5)+.027*band;
    roughnessFactor=mix(roughnessFactor,r,local*(.94-.50*up));
    metalnessFactor=mix(metalnessFactor,.004,local);
    vec3 form=normalize(mix(normal,nonPerturbedNormal,.78*local*(1.-.5*up)));
    float height=local*(close*(-.0023*lumber-.0044*band-.0048*tieCut)+.00072*(grime.g-.5));

    normal=ax16mfRelief(form,height,ax16dx,ax16dy,.091);
    if(ax16FormReady>.5){
     vec2 U=vec2(clamp((t-10.5)/20.,.008,.996),
       (8.5+531.*clamp((y-6.20)/18.4,0.,1.))/768.);
     vec4 C=texture2D(ax16FormAtlas,U);
     float f=local*(.27+.73*wall);
     C.a=clamp((C.a-.72)/.28,0.,1.);
     float lime=smoothstep(.57,.75,C.r)*(1.-smoothstep(.10,.38,C.a));
     // This subtle paste shift is in reflectance, not in the light term.
     vec3 colorGain=(1.+1.83*(C.r-.5))*mix(vec3(1.),vec3(1.037,1.024,1.0),lime);
     diffuseColor.rgb*=mix(vec3(1.),colorGain,ax16FormColor*f);
     float rr=clamp(.779+.53*(C.g-.5)-.23*C.a,.497,.948);
     roughnessFactor=mix(roughnessFactor,rr,ax16FormNormal*f);
     float h2=(C.b-.5)*.032*f*(1.-smoothstep(.145,.395,ax16px))*ax16FormNormal;
     normal=ax16mfRelief(normal,h2,ax16dx,ax16dy,.17);
    }

   }
 `;
}
export function installShoeFinish(ctx){
 if(!ctx?.renderer||ctx.renderer.isSoftwareRenderer)return [];

 const done=[];
 const search=new URLSearchParams(globalThis.location?.search||"");
 const formReady={value:0};
 const t=ctx.THREE;
 const raw=new t.DataTexture(null,768,768,t.RGBAFormat,t.UnsignedByteType);
 raw.source.dataReady=false; // Immutable WebGL storage: wait on data, never resize a resident texture.
 raw.generateMipmaps=true; raw.needsUpdate=true;
 const manager=t.DefaultLoadingManager,tag='foundry09://sw-formwork-metric';
 if(typeof DecompressionStream==='function'){
   manager.itemStart(tag);
   (async()=>{
     const packed=Uint8Array.from(atob(formAtlas),c=>c.charCodeAt(0));
     const buffer=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
     if(buffer.byteLength!==768*768*4)throw Error('Bad Foundry-09 concrete surface atlas');
     raw.image.data=new Uint8Array(buffer);raw.source.dataReady=true;
     raw.needsUpdate=true;formReady.value=1;
   })().catch(e=>{console.warn(e);manager.itemError(tag);}).finally(()=>manager.itemEnd(tag));
 }
 raw.name="F09 R3 | concrete R albedo G rough B relief A damp";
 raw.colorSpace=t.NoColorSpace; raw.flipY=false;
 raw.anisotropy=Math.min(8,ctx.renderer.capabilities?.getMaxAnisotropy?.()||1);
 raw.wrapS=raw.wrapT=t.ClampToEdgeWrapping;
 raw.minFilter=t.LinearMipmapLinearFilter;raw.magFilter=t.LinearFilter;
 const formUniforms={
   ax16FormAtlas:{value:raw},ax16FormReady:formReady,
   ax16FormColor:{value:search.get("concretealbedo")==="0"?0:1},
   ax16FormNormal:{value:search.get("concretenormal")==="0"?0:1}
 };

 for(const [kind,steel] of [['concrete',false],['metal',true]]){
  const p=ctx.scene.getObjectByName('Citadel / '+kind),m=p?.material;
  if(!m?.isMeshStandardMaterial||!m.map||p.userData.ax16footFinish)continue;
  const earlier=m.onBeforeCompile, key=m.customProgramCacheKey(),body=treatment(ctx.THREE,steel);
  m.customProgramCacheKey=()=>key+(steel?'':'|F09-R3-concrete-scan-v2-data')+(steel?'|AX16-SW-rolled-stock-v3b|'+body.length:'|AX16-SW-foot-physical-v2');
  m.onBeforeCompile=function(shader,renderer){
   earlier.call(this,shader,renderer);
   const anchor='#include <lights_physical_fragment>';
   if(!shader.fragmentShader.includes(anchor)||!shader.fragmentShader.includes('varying vec4 vMasonry'))return;
   if(!steel)Object.assign(shader.uniforms,formUniforms);
   const formPars=steel?"":"uniform sampler2D ax16FormAtlas;\n uniform float ax16FormReady, ax16FormColor, ax16FormNormal;\n";
   shader.fragmentShader=formPars+pars+shader.fragmentShader.replace(anchor,body+'\n'+anchor);
  };
  m.needsUpdate=true;p.userData.ax16footFinish=true;done.push(kind);
 }
 return done;
}
