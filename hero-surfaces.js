import { ARCHIVE_VIEW, ARCHIVE_TAP } from './archive-interior.js';
import {archiveGLSL} from './archive-datum.js';
import {axisGLSL,deckHeightGLSL,SERVICE_DECK} from './roof-terraces.js';
import {DRUM_FILTER,DRUM_CAST} from './dawn-joints.js';
import { roofBehavior } from './hero-weather-maps.js';
import { poreField } from './interior-cast.js';

// Bridges using the existing day renderer: physical masks are fixed in metres,
// source photos drive grain only, lights stay live. No camera-space tile overlays.
export function createHeroSurfaces(ctx){
  const {THREE:T,renderer}=ctx;
  const active=ctx.cinemaState?.strength??{value:0};
  if(renderer?.isSoftwareRenderer||typeof document==='undefined')return null;
  const anisotropy=Math.min(renderer?.capabilities?.getMaxAnisotropy?.()||1,ctx.compact?2:8);
  const load=(uri,name,wrap)=>{
    const m=new T.TextureLoader().load(uri);
    m.name=name;m.colorSpace=T.NoColorSpace;
    m.wrapS=m.wrapT=wrap?T.RepeatWrapping:T.ClampToEdgeWrapping;m.anisotropy=anisotropy;
    return m;
  };
  const roof=load(roofBehavior,'F09 | roof freeze / wetness / crust',false);
  const fine=ctx.interiorMaterials?.bump||load(poreField,'F09 | pore / capillary tuning',true);
  const fPars=`
    uniform sampler2D uHdRoof,uHdPore;
    uniform float uHdMode;
    float hdBell(float x){return exp(-x*x);}
    float hdHash(vec2 p){
      vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1059,.1153));
      v+=dot(v,v.yzx+22.37);return fract((v.x+v.y)*v.z);
    }
    float hdNoise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hdHash(i),hdHash(i+vec2(1.,0.)),f.x),mix(hdHash(i+vec2(0.,1.)),hdHash(i+1.),f.x),f.y);
    }
    vec3 hdRelief(vec3 p,vec3 n,float h){
      vec3 a=dFdx(p),b=dFdy(p),u=cross(b,n),v=cross(n,a);
      float d=dot(a,u);
      vec3 g=sign(d)*(dFdx(h)*u+dFdy(h)*v)/max(abs(d),.00000015);
      return normalize(n-g*min(1.,.187/max(.0001,length(g))));
    }
  `;
  const init=`
    // Shared sampling only; screen derivatives attenuate impulses before they
    // can strobe under a continuous approach or rapid orbit.
    float hdPx=max(.0001,max(length(dFdx(dp)),length(dFdy(dp))));
    float hdDetail=1.-smoothstep(.011,.069,hdPx);
    float hdNear=1.-smoothstep(.025,.27,hdPx);
    float hdBoost=clamp(uHdMode,0.,1.);
    float hdFace=smoothstep(.47,.81,abs(dn.x)/(abs(dn.x)+abs(dn.z)+.0005));
    vec2 hdXZ=dp.xz;
    vec2 hdFront=mix(dp.xy,dp.zy,hdFace);
    vec2 hdUV=mix(hdFront,hdXZ,upWeight);
    float hdH=0.;
    vec3 hdMicro=vec3(.5);
    vec2 hdScale=mix(hdUV,vec2(arc,dp.y)+dripTurn*(1.-cladding),horizontal);
    vec2 hdPoreUV=hdScale*vec2(.58,.472)+vec2(wingID*.23,.072);
    vec2 hdDx=dFdx(hdPoreUV),hdDz=dFdy(hdPoreUV);
    if(hdNear>.001)
      hdMicro=textureGrad(uHdPore,hdPoreUV,hdDx,hdDz).rgb;
  `;
  const cap=DRUM_CAST;
  const frost=`
    float hdUpper=step(52.70,dp.y);
    vec2 hdRoofUV=vec2((hdUpper+dp.x/88.+.5)*.5,.5+dp.z/48.);
    vec3 hdRF=texture2D(uHdRoof,hdRoofUV).rgb;
    float hdRoofDatum=mix(${SERVICE_DECK}, ${deckHeightGLSL('dp')},step(21.49,abs(dp.x))*step(3.495,abs(dp.z)));
    float hdPlate=smoothstep(hdRoofDatum+.024,hdRoofDatum+.079,dp.y)*(1.-step(52.67,dp.y))+step(53.076,dp.y);
    float hdRoofMineral=hdNoise(hdXZ*.484+vec2(7.672,9.81));
    float hdSaw=hdNoise(hdXZ*vec2(3.81,5.32)+vec2(.337,12.54));
    // Actual continuous raised service terrace. Use its existing cast weather
    // field rather than reading the whole slab as alternating dark pavers.
    // Side fascia, raised equipment and lower archive decks keep their finish.
    float hdTerrace=(1.-smoothstep(.011,.042,abs(dp.y-52.75)))*smoothstep(.915,.99,dn.y);
    float hdSlabShade=(hdHash(floor(hdXZ/vec2(3.03,2.94)))-.5)*(1.-.83*hdTerrace);
    float hdRoughEdge=(.141*(hdSaw-.5)+.079*(hdMicro.b-.5))*hdNear;
    float hdSnow=smoothstep(.029,.53,hdRF.r*1.57+hdRoughEdge)*(1.-.90*hdPlate);
    float hdFilm=smoothstep(.115,.69,hdRF.g*(.56+.45*hdRoofMineral))*(1.-.83*hdSnow);
    float hdIce=hdFilm*(.67+.33*hdRF.b);
    float hdJointDist=min(abs(fract(dp.x/3.03+.5)-.5)*3.03,abs(fract(dp.z/2.94+.5)-.5)*2.94);
    float hdGrout=(1.-smoothstep(.005+hdPx*.18,.033+hdPx*.61,hdJointDist))*(1.-hdPlate);
    // Saw cuts retain a small real tonal witness. Damp grain around an
    // existing seam survives, but dry joints do not paint a tiled checker.
    hdGrout*=mix(1.,.22+.30*hdFilm,hdTerrace);
    float hdStoneMicro=(hdMicro.b-.5)*hdNear;
    vec3 hdConcrete=mix(vec3(.459,.438,.391),vec3(.479,.455,.402),step(0.,dp.x));
    hdConcrete=mix(hdConcrete,vec3(.505,.491,.463),hdUpper*.86);
    vec3 hdGray=hdConcrete*(.925+.171*hdRF.b+.057*hdStoneMicro+.093*hdSlabShade+
              .176*(hdRoofMineral-.5)+.061*(hdSaw-.5)*hdNear);
    // Use the current atlas mineral and damp channels. No new pooled water
    // or snow is inferred from the concept image; exposed dry salt broadens
    // reflectance variance, and the old damp field still darkens the stone.
    float hdMineralField=clamp((hdRF.b-.544)*.69,-.175,.182);
    float hdWetStoneEq=hdTerrace*(1.-hdSnow)*(.51+.49*hdRoofMineral);
    hdGray*=1.-.147*hdFilm-.145*hdGrout*(1.-.93*hdSnow);
    hdGray*=1.+hdWetStoneEq*(hdMineralField*(1.-.75*hdFilm)-.144*hdFilm);
    vec3 hdFrost=vec3(.866,.883,.902)*(1.-.153*hdIce+.089*(hdRF.b-.5)+.041*(hdSaw-.5)*hdNear);
    vec3 hdDeck=mix(hdGray,hdFrost,hdSnow);
    float hdContact=max(.1,1.-.23*narrow*apron-.31*fan-.28*(dishFoot+holderFoot));
    diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb*hdDeck*hdContact,.92);
    newR=clamp(.758-.359*hdIce+.146*hdSnow+.081*hdGrout+.033*(hdMicro.g-.5)*hdNear
        +hdWetStoneEq*(.14*(hdRF.b-.54)-.11*hdFilm),.28,.958);
    hdH=.0038*(hdRF.b-.5)*hdSnow*hdDetail+.0039*(hdMicro.r-.5)*(1.-.78*hdSnow)*hdDetail-
        .00196*hdGrout*(1.-.98*hdSnow);
    metal=0.;
  `;
  const mixed=`
    float hdDrum=horizontal*(1.-step(40.58-1.70*lowRear,dp.y));
    vec3 hdDatum=${archiveGLSL('dp')};
    float hdBand=hdDatum.x;
    float hdDown=min(1.91,mod(hdBand-dp.y+6.*hdDatum.y,hdDatum.y));
    float hdClock=arc-4.67+.53*sin(courseShade*9.0+wingID*.91);
    float hdBolt=abs(fract(hdClock/7.34+.5)-.5)*7.34;
    float hdBlood=hdBell(hdBolt/(.37+.35*hdDown))*
            exp(-(.73+.41*courseShade)*hdDown)*hdDrum*maskBrick*(1.-maskSnow);
    float hdSecond=hdBell((arc-(11.06+1.81*wingID))/(1.38+.084*hdDown))*exp(-.82*hdDown);
    float hdTargetLeft=hdBell((arc-9.03)/(1.77+.36*hdDown))*.98+
                 .61*hdBell((arc-3.49)/1.21)+.43*hdBell((arc+7.96)/1.34);
    float hdTargetRight=hdBell((arc-6.82)/(1.64+.28*hdDown))*1.31+
                 .41*hdBell((arc-3.29)/1.26);
    float hdTarget=mix(hdTargetLeft,hdTargetRight,step(0.,dp.x))*
        hdDrum*maskBrick*step(0.,dp.z)*(1.-maskSnow)*exp(-.63*hdDown);
    hdBlood=clamp(hdBlood*.68+hdSecond*hdDrum*maskBrick*.37+hdTarget*.46,0.,.92);
    float hdSpall=hdNoise(vec2(arc*.51+course*3.76,dp.y*.78));
    float hdWet=clamp(hdBlood*.77+hdDrum*.173*wet,0.,.87);
    float hdSalt=maskSnow*hdNear*hdNoise(hdXZ*.87+vec2(12.3,2.44));
    float hdDarkSteel=(1.-maskBrick)*(1.-maskSnow);
    float hdPaintWear=hdDarkSteel*smoothstep(.64,.92,.52*hdMicro.b+.48*oxide);
    float hdFilament=hdDarkSteel*smoothstep(.30,.63,wet);
    // Bare gray oxide mat, not coloured metallic pigment. Where moisture
    // hides pores the remaining thin film reflects the real sky.
    diffuseColor.rgb*=mix(vec3(1.),vec3(.945,.452,.229),hdBlood*.647+.13*hdPaintWear);
    float hdDryLit=hdDrum*maskBrick*
                 smoothstep(.11,.82,dot(dn,normalize(vec3(.555,.656,.512))))*(1.-hdWet);
    float hdReflectance=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
    float hdSillCorrect=hdDryLit*(1.-.83*upWeight)*(1.-smoothstep(.248,.432,hdReflectance));
    diffuseColor.rgb*=1.-.15*hdWet+.063*hdSalt+.027*(hdSpall-.5)*hdDrum+.087*hdDryLit;
    diffuseColor.rgb*=vec3(1.)+vec3(.462,.617,.702)*hdSillCorrect;
    metal=mix(metal,.47+.23*hdPaintWear,hdDarkSteel*.78)*(1.-.54*hdWet);
    metal*=1.-.93*maskSnow;
    newR=clamp(mix(newR,.678-.22*hdPaintWear-.115*hdFilament,hdDarkSteel*.76)
                 +.066*(hdMicro.g-.5)*hdNear-.29*hdWet+.032*hdSalt,.34,.963);
    hdH=(hdMicro.r-.5)*(.0036*maskBrick+.0021*hdDarkSteel+.0029*maskSnow)*hdDetail-
        .00092*hdPaintWear+.00152*hdSalt;
    // The exposed outer post drops iron-rich thaw onto the casting.
    // The middle course was repaired: retained lime, less rust staining.
    // Everything is evaluated in metres on the shell; never in image UVs.
    float shelfRow=clamp(floor((dp.y-hdBand)/hdDatum.y+.5),0.,2.);
    float drop=hdBand+shelfRow*hdDatum.y-dp.y;
    float fascia=hdDrum*step(0.,dp.z)*maskBrick*(1.-maskSnow)*(1.-upWeight)*
       smoothstep(11.46,11.62,rho)*smoothstep(.026,.32,drop)*(1.-smoothstep(1.72,1.8,drop));
    if(fascia>.001){
      float east=step(0.,dp.x),repair=1.-abs(shelfRow-1.),top=step(1.5,shelfRow);
      float outpost=mix(10.068,8.23,east);
      float bend=arc-outpost;
      float porosity=clamp(.69+.51*wet+.37*grime+.19*(hdSpall-.5)+.13*oxide,.53,1.09);
      float cut=bend+.27*(grime-.3)+.46*(hdSpall-.5)-.09*drop;
      float load=smoothstep(-2.76,-.96,cut)*(1.-smoothstep(1.96,3.72,cut));
      float track=abs(abs(bend)-.261);
      float seam=hdBell(track/(.105+.115*drop+.42*hdPx))*exp(-.68*drop);
      float bleed=clamp(load*((.78+.31*top-.44*repair)*porosity+
         .12*(1.-drop)+.27*seam),0.,1.);
      float rain=hdBell((arc-3.92)/(.89+.45*drop))*(1.-.77*repair)*
                 (1.-.68*east)*(.6+.66*top)*porosity;
      float deposit=hdBell((arc+1.45)/4.22)*(1.-.87*top)*(.81+.25*hdSpall);
      deposit+=(1.-east)*(.81+.41*hdSpall)*(.82-.47*top)*hdBell((bend+3.27)/1.55);
      float spare=repair*(1.-east)*smoothstep(-.29,.65,cut)*(1.-smoothstep(1.83,3.13,cut));
      deposit+=spare*.99;
      float seep=clamp(.68*bleed+.23*rain+.095*grime,0.,1.);
      vec3 iron=mix(vec3(.727,.423,.293),vec3(.37,.183,.101),east);
      vec3 patina=mix(vec3(1.),iron,bleed)*mix(vec3(1.),vec3(.91,.786,.654),.68*rain);
      patina*=1.+vec3(.214,.325,.41)*deposit;
      diffuseColor.rgb*=mix(vec3(1.),patina,fascia);
      newR=mix(newR,clamp(.83-.31*seep+.045*deposit-.137*wet,.377,.92),fascia*.82);
      hdH+=fascia*(.00026*deposit-.00035*seep)*hdDetail;
    }

  `;
  function coat(shader,mode){
    Object.assign(shader.uniforms,{uHdRoof:{value:roof},uHdPore:{value:fine},uHdMode:active});
    const chain=mode===1?cap:mode===2?frost:mixed;
    shader.fragmentShader=fPars+(mode===1?DRUM_FILTER:'')+shader.fragmentShader
      .replace('// NEXT_HERO_WEATHER',init+chain)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=hdRelief(-vViewPosition,normal,hdH);');
  }
  function glazing(glass){
    const prior=glass.onBeforeCompile;
    glass.customProgramCacheKey=()=> 'f09-hero-dielectric-glass-late-sun-v6';
    glass.metalness=0.;
    glass.onBeforeCompile=function(shader,r){
      prior.call(this,shader,r);
      shader.uniforms.uHdGlassMode=active;
      shader.uniforms.uF09LatePane=ctx.sunsetWeather?.uniforms?.s09SunMode??{value:0};
      shader.fragmentShader=ARCHIVE_VIEW+'uniform float uF09LatePane; uniform float uHdGlassMode;\n'+shader.fragmentShader
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          vec3 duskDatum=${archiveGLSL('vWindowPos')};
          float duskGlazeHeight=duskDatum.x,duskPitch=duskDatum.y,duskPaneH=duskDatum.z;
          float duskRelY=mod(vWindowPos.y-duskGlazeHeight,duskPitch);
          float duskLegacy=(1.-step(0.,vWindowPos.x))*step(0.,vWindowPos.z);
          duskRelY-=.487; duskPaneH-=.487;
          if(vWindowPos.y>51.5){duskRelY=vWindowPos.y-51.63;duskPaneH=.8;duskLegacy=1.;}
          vec2 duskRing=abs(vWindowPos.xz)-vec2(${axisGLSL('vWindowPos')},11.7);
          // 100 segments per ring: always recover the same split facet.
          float duskU=atan(duskRing.x,duskRing.y)*15.9154943092;
          float duskPane=floor(duskU)+7.7*step(0.,vWindowPos.x)+15.7*step(0.,vWindowPos.z);
          float duskPaneAge=fract(sin(duskPane*12.983)*43758.54);
          float duskSeal=1.-smoothstep(.035,.175,min(duskRelY,duskPaneH-duskRelY));
          vec2 duskPanel=2.*vec2(fract(duskU),duskRelY/duskPaneH)-1.;
          float duskPanes=1.-step(51.5,vWindowPos.y);
          float duskFoot=fwidth(duskU);
          float duskFilter=1.-smoothstep(.14,.79,duskFoot);
          float duskEdge=smoothstep(.32,.95,abs(duskPanel.x))*duskFilter;
          float duskFilm=smoothstep(.11,.91,abs(duskPanel.y))*duskFilter;
          // Gaskets collect old frost under the bottom seal. A faint
          // irregular edge catches light from both sides as the eye moves.
          float wickRow=floor((vWindowPos.y-duskGlazeHeight)/duskPitch);
          float wickOrigin=7.04*duskPane+13.16*wickRow;
          float wickU=wickOrigin+duskPanel.x*2.18;
          float wickHead=.026*f09Salt(wickU)+.012*f09Salt(wickU*3.86)*
                         (1.-smoothstep(.018,.11,duskFoot));
          float track=sin(duskPane*8.77+duskPanel.y*2.94)*.5+.5;
          float duskPlume=.061*(.5-track)+wickHead;
          float duskVSeal=max(-duskPanel.y+.078,duskPanel.y-.068);
          float duskCold=max(duskVSeal,.972*abs(duskPanel.x));
          float duskCrust=smoothstep(.56,.865,duskCold+duskPlume)*duskFilter;
          float duskOld=1.-smoothstep(31.,39.3,vWindowPos.y);
          float duskGlass=clamp(.061+.009*duskPaneAge+.020*duskFilm+.013*duskEdge+.042*duskSeal+
               .008*duskOld+.33*duskCrust,.056,.448);
          // GGX + real attenuated sun. A wider lobe bounds subpixel glitter.
          float duskMicro=sqrt(duskGlass*duskGlass+
                   .0014*smoothstep(.031,.62,duskFoot));
          // The same surface reflects both suns. Keep the higher flat
          // lantern's coarse finish; only the drum glass is insulated.
          float duskFlat=clamp(.134+.053*duskPaneAge+.132*duskSeal,.131,.345);
          roughnessFactor=mix(mix(roughnessFactor,duskFlat,uF09LatePane),duskMicro,duskPanes);
        `)
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          // Insulating glass bows 3–4 mm between gaskets, not a mirror ball.
          // The derivative of h = sag*(1-u²)*(1-v²) is a metric slope;
          // the faceted normal above is unchanged at each pane's centre.
          float duskSag=.00327+.00085*duskPaneAge;
          vec2 duskSlope=4.*duskSag*duskPanel*(1.-duskPanel.yx*duskPanel.yx)
                       /vec2(.6909,duskPaneH);
          vec3 duskN=normalize(normal*mat3(viewMatrix));
          vec3 duskT=normalize(vec3(duskN.z,0.,-duskN.x));
          vec3 duskV=cross(duskN,duskT);
          vec3 duskTilt=duskT*duskSlope.x*sign(vWindowPos.x*vWindowPos.z)+duskV*duskSlope.y;
          normal=normalize(normal+mat3(viewMatrix)*duskTilt*(duskPanes*duskFilter));
        `)
        .replace('float horizon=smoothstep(-.79,.58,wr.y);',`
          ${ARCHIVE_TAP}
          // Fresnel approaches unity only at the glass silhouette; the
          // surrounding drum hides the lower horizon from the recessed pane.
          float horizon=smoothstep(-.45,.57,wr.y);
          float hdDirt=smoothstep(.019,.51,relY)*.56+.44;
          float hdBaseF=mix(.0305,.042,duskLegacy);
          float hdF=hdBaseF+(1.-hdBaseF)*pow(1.-clamp(facing,0.,1.),5.);
          float hdCold=horizon*horizon;
          float hdGasket=(1.-smoothstep(.026,.11,relY))+.57*smoothstep(1.35,1.645,relY);
          float hdFrost=1.-.32*hdGasket;
          hdFrost*=1.-.21*duskCrust*duskPanes;
        `)
        .replace('vec3 reflection=mix(vec3(.0062,.0068,.0070),vec3(.047,.055,.074),horizon)*glassGain;',`
          vec3 hdSky=mix(vec3(.104,.109,.112),vec3(.221,.288,.371),hdCold);
          #ifdef S09_GLAZE
            if(s09Sheet.a>.0)hdSky=mix(hdSky,s09Sheet.rgb,s09Sheet.a);
          #endif
          vec3 reflection=hdSky*hdF*(1.78-.45*hdDirt)*hdFrost;
          reflection+=vec3(.0019,.0022,.0023)*duskCrust*duskPanes;
          interior*=1.-.31*duskCrust*duskPanes;
          // Keep legacy daytime fill byte-for-byte in Day. In the late look
          // the real direct sun below the moving cloud supplies the only lobe.
          vec3 hdDirectional=vec3(.039,.044,.052)*
              smoothstep(-.1,.28,wr.y)*pow(max(0.,dot(normalize(vec3(.45,.62,.64)),wr)),7.);
          reflection+=hdDirectional*hdF*(.38+.31*uHdGlassMode)*(1.-uF09LatePane);
        `)
        .replace('float roomX=fract(hit.x*.2817);',`
          float roomX=fract(hit.x*.2817);
          float hdGlazePx=max(length(dFdx(hit)),length(dFdy(hit)));
        `)
        .replace('interior*incidence+reflection','interior*incidence*(1.-.38*uF09LatePane)*mix(.75,1.,duskLegacy)+reflection')
        .replace('float strip=(1.-smoothstep(.024,.086,abs(hit.y-1.32)))*step(.78,cell)*duct;',`
          float strip=(1.-smoothstep(.024+.33*hdGlazePx,.086+.69*hdGlazePx,abs(hit.y-1.32)))*
                      smoothstep(.79,.91,cell)*duct*(1.-smoothstep(.083,.53,hdGlazePx));
        `);
    };
  }
  function mode(on){if(!ctx.cinemaState)active.value=on?1:0;}
  return {coat,glazing,mode,fine,roof};
}

export function installCineThresholdMaterial(ctx){
 const {THREE:T,scene,renderer}=ctx;
 const targets=['Citadel / concrete','Citadel / gate','Citadel / metal']
    .map(k=>scene.getObjectByName(k)).filter(m=>m?.material?.isMeshStandardMaterial);
 if(!targets.length||renderer?.isSoftwareRenderer||typeof document==='undefined')return false;
 const strength=ctx.cinemaState?.strength??{value:1};
 for(const part of targets){
   const base=part.material,door=part.name.endsWith('/ gate'),iron=door||part.name.endsWith('/ metal');
   const mat=base.clone();
   const old=base.onBeforeCompile,key=base.customProgramCacheKey();
   mat.onBeforeCompile=function(s,r){
     old.call(this,s,r);
     s.uniforms.uF09Smelt={value:strength.value===0&&!ctx.cinemaState?1:strength.value};
     if(ctx.cinemaState)s.uniforms.uF09Smelt=strength;
     s.vertexShader='varying vec3 f09SPos,f09SRaw,f09SNormal;\n'+s.vertexShader
       .replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\nf09SNormal=normalize(transformedNormal*mat3(viewMatrix));')
       .replace('#include <project_vertex>','#include <project_vertex>\nf09SRaw=position;f09SPos=mvPosition.xyz*mat3(viewMatrix)+cameraPosition;');
     const head=`
       uniform float uF09Smelt;
       varying vec3 f09SPos,f09SRaw,f09SNormal;
       float f09SBell(float x){return exp(-x*x);}
       float f09SHash(vec2 p){
         vec3 v=fract(vec3(p.xyx)*vec3(.1042,.1193,.13787));
         v+=dot(v,v.yzx+27.86);return fract((v.x+v.y)*v.z);
       }
       float f09SNoise(vec2 p){
         vec2 a=floor(p),t=fract(p);t=t*t*(3.-2.*t);
         return mix(mix(f09SHash(a),f09SHash(a+vec2(1.,0.)),t.x),
                    mix(f09SHash(a+vec2(0.,1.)),f09SHash(a+1.),t.x),t.y);
       }
     `;
     s.fragmentShader=head+s.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       vec3 f09SD=f09SPos;
       float f09Y=${door?'f09SRaw.y':'f09SD.y'}-10.0;
       float f09Central=smoothstep(13.73,14.38,f09SD.z)*(1.-smoothstep(18.92,20.3,f09SD.z))*
                  (1.-smoothstep(6.96,9.14,abs(f09SD.x)))*(1.-smoothstep(7.9,9.8,f09Y))*smoothstep(-.36,-.032,f09Y);
       float f09Pier=smoothstep(27.59,28.45,f09SD.z)*(1.-smoothstep(33.72,34.3,f09SD.z))*
                 (1.-smoothstep(1.77,2.62,abs(abs(f09SD.x)-8.94)))*
                 (1.-smoothstep(4.1,5.0,f09Y))*smoothstep(-.2,.028,f09Y);
       float f09SStrength=clamp(.72+.28*uF09Smelt,0.,1.)*max(f09Central,f09Pier);
       float f09SHeight=length(vec2(dFdx(f09Y),dFdy(f09Y)));
       float f09SPass=1.-smoothstep(.025,.085,f09SHeight);
       float f09SCrystal=0.,f09SRunoff=0.,f09SScope=0.,f09SGrain=.5;
       if(f09SStrength>.001){
       float f09SMott=f09SNoise(vec2(f09SD.x*1.21+f09SD.z*.31,f09Y*.81));
       f09SGrain=f09SNoise(vec2(f09SD.x*6.97+f09SD.z*3.62,f09Y*1.93)+vec2(.79,8.93));
       float f09SRadius=abs(abs(f09SD.x)-3.915);
       float f09SFromJamb=f09SBell((f09SRadius-.042)/(.153+.09*f09SMott));
       float f09SDip=1.-smoothstep(.061,.527+.21*(f09SMott-.5),f09Y);
       float f09SPierEdge=min(abs(abs(f09SD.x)-7.21),abs(abs(f09SD.x)-10.67));
       float f09SOSrc=f09SBell(f09SPierEdge/(.099+.075*f09SGrain))*f09Pier;
       float f09SInCore=f09SBell((f09SD.z-14.23)/.36)+.19*f09SBell((f09SD.z-17.70)/1.77);
       float f09SMelt=clamp((.37+.23*f09SMott)*f09SDip
                           +.399*f09SFromJamb*f09SInCore*exp(-max(0.,f09Y)*.65),0.,.92);
       f09SCrystal=clamp(f09SBell((f09Y-(.21+.229*f09SMott)-.114*f09SGrain)/.169)*
                         smoothstep(.11,.93,f09SGrain)*(.57+.43*f09SInCore),0.,.97);
       f09SRunoff=f09SOSrc*(.58*f09SBell((f09Y-.27)/.369)+.27*f09SBell((f09Y-2.02)/.349));
       f09SScope=f09SMelt*f09SStrength;
       }
     `);
     s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
       f09SScope*=.82+.18*clamp(1.-abs(normalize(f09SNormal).y),0.,1.);
       diffuseColor.rgb*=mix(vec3(1.),vec3(.77,.755,.725),f09SScope*(.79+.21*f09SGrain));
       diffuseColor.rgb*=mix(vec3(1.),vec3(.72,.529,.388),f09SRunoff*f09SStrength*.68);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${iron?'.37,.355,.324':'.551,.546,.517'}),
                                        f09SCrystal*f09SStrength*(${iron?'.081':'.236'}+.062*f09SPass));
       #include <roughnessmap_fragment>
     `);
     // Apply after original metal/rock roughness changes, not before them.
     s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>',`
       roughnessFactor=clamp(roughnessFactor-.346*f09SScope+.128*f09SCrystal*f09SStrength,.285,.979);
       #include <metalnessmap_fragment>
       metalnessFactor*=1.-.66*f09SScope;
     `);
     s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',
           '#include <normal_fragment_begin>\nvec3 f09BaseN=normal;')
       .replace('#include <normal_fragment_maps>',
           '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,f09BaseN,f09SStrength*(.28+.43*f09SScope)));');
   };
   mat.customProgramCacheKey=()=>key+'.f09-threshold-snowmelt-r2-'+part.name;
   part.material=mat;
 }
 return true;
}
