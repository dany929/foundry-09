import {HALL_JOINTS,LOCK_JOINTS,STEEL} from './interior-joints.js';

// Unroll small constant sets rather than introducing a uniform array/sampler.
// min(abs(...)) uses actual, irregular as-built z values even on negative tiles.
function courseDistances(values){
  return values.map(z=>'abs(mfdP.z-('+z.toFixed(5)+'))').reduce((a,b)=>'min('+a+','+b+')');
}

import {makeDialSheet,DIAL_DECL,DIAL_BODY} from './interior-instruments.js';

import { boardCast, poreField, boardMean } from './interior-cast.js';

export function createInteriorMaterials(T,{renderer,vertexColors=false}={}){
  const spec={
    board:   [0xa7a49d,.87,.00,0],
    floor:   [0x777168,.78,.01,1],
    paint:   [0x777c71,.62,.02,2],
    castface:[0x959788,.62,.02,2],
    iron:    [0x525552,.59,.48,3],
    glaze:   [0x323936,.28,.00,4],
    traction:[0x505352,.67,.28,5],
    safety:  [0xa48345,.73,.01,6],
    touch:   [0x958d80,.45,.55,7],
    brass:   [0x776951,.55,.50,3],
    rubber:  [0x363735,.90,.00,8],
    ceramic: [0xb7b1a1,.53,.00,9],
    machined:[0x85867c,.32,.74,10]
  };
  const useful=typeof document!=='undefined'&&!renderer?.isSoftwareRenderer;
  const aniso=Math.min(renderer?.capabilities?.getMaxAnisotropy?.()||1,8);
  function tex(src,colorSpace){
    if(!useful)return null;
    const t=new T.TextureLoader().load(src);
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.colorSpace=colorSpace;t.anisotropy=aniso;
    return t;
  }
  const atlas=tex(boardCast,T.SRGBColorSpace),bump=tex(poreField,T.NoColorSpace);
  const mean=new T.Vector3(...boardMean);
  const handAngles=new T.Vector2(1.17,1.61);
  let sheet;
  const cache=new Map();
  const pars=`
    varying vec3 mfdWp,mfdWn;
    uniform sampler2D mfdCast,mfdPores;
    uniform vec3 mfdMean;
    float mfdHash(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.10787));
      q+=dot(q,q.yzx+22.37);
      return fract((q.x+q.y)*q.z);
    }
    float mfdNoise(vec2 p){
      vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
      float n00=mfdHash(a),n10=mfdHash(a+vec2(1.,0.));
      float n01=mfdHash(a+vec2(0.,1.)),n11=mfdHash(a+1.);
      return mix(mix(n00,n10,b.x),mix(n01,n11,b.x),b.y);
    }
    float mfdFilter(float px,float f){return 1.-smoothstep(.29,1.31,px*f);}
    float mfdFine(vec2 p,float px,float f){
      return .5+(mfdNoise(p)-.5)*mfdFilter(px,f);
    }
    #ifdef MFD_TURNED_COAT
    // Interpolating projected coordinates bends the grain on curved
    // castings (up to ~20x compression along a normal transition). Sample
    // two adjacent slices of a continuous metric field instead. Integer
    // slice offsets give matching values and C1 slopes at both ends.
    float mfdVolume(vec3 p){
      const vec2 k=vec2(17.,-23.);
      vec2 uv=p.xy+floor(p.z)*k;
      float t=fract(p.z);t=t*t*(3.-2.*t);
      return mix(mfdNoise(uv),mfdNoise(uv+k),t);
    }
    float mfdFinish(vec3 p,float px,float f){
      return .5+(mfdVolume(p)-.5)*mfdFilter(px,f);
    }
    #endif
    float mfdBell(float x){return exp(-x*x);}
    vec3 mfdRelief(vec3 viewP,vec3 vn,float relief){
      vec3 dX=dFdx(viewP),dY=dFdy(viewP);
      vec3 a=cross(dY,vn),b=cross(vn,dX);
      float d=dot(dX,a);
      vec3 grad=sign(d)*vec3(dFdx(relief)*a+dFdy(relief)*b)/max(abs(d),.0000005);
      return normalize(vn-grad*min(1.,.25/max(.001,length(grad))));
    }
    vec4 mfdBoard(vec2 p,float px,vec2 salt){
      float r=floor((p.y+.077)/.304);
      float b0=r*.304+.116*(mfdHash(vec2(r,salt.x))-.5);
      if(p.y<b0)r-=1.;
      else if(p.y>((r+1.)*.304+.116*(mfdHash(vec2(r+1.,salt.x))-.5)))r+=1.;
      b0=r*.304+.116*(mfdHash(vec2(r,salt.x))-.5);
      float b1=(r+1.)*.304+.116*(mfdHash(vec2(r+1.,salt.x))-.5);
      float grain=mfdFine(p*vec2(3.44,111.9)+salt,px,111.9);
      float ripple=mfdFine(p*vec2(.91,18.4)+salt,px,18.4);
      float warp=.00093*(mfdNoise(vec2(p.x*.63,r*.119)+salt)-.5);
      float d=min(abs(p.y-b0-warp),abs(p.y-b1-warp));
      float f=1.-smoothstep(.003,.032,px);
      float seam=(1.-smoothstep(.0006+px*.12,.0042+px*.54,d))*f;
      float seamShoulder=(1.-smoothstep(.0028,.0171,d))*mfdFilter(px,49.);
      float boardV=mfdHash(vec2(r,salt.y));
      float run=3.46+.66*mfdHash(vec2(r,salt.y+.939));
      float head=abs(fract((p.x/run)+2.9*mfdHash(vec2(r,salt.x+.41)))-.5)*run;
      float scarf=(1.-smoothstep(.010+.24*px,.021+.46*px,head))*(.48+.34*ripple)*
                  (1.-smoothstep(.002,.025,abs(d-.012))*.65)*f;
      float rails=sin((p.y-b0)*22.+.08*salt.x+1.7*ripple);
      float height=.00155*(grain-.5)+.00096*rails-.00205*seam-.00051*scarf;
      float clr=.983+.044*(boardV-.5)+.033*(ripple-.5)-.115*seam-.031*scarf-.035*seamShoulder;
      return vec4(clr,height,seam,grain);
    }
  `;
  const main=`
    vec3 mfdP=mfdWp,mfdN=normalize(mfdWn);
    vec3 mfdA=abs(mfdN);
    float mfdPx=max(.0001,max(length(dFdx(mfdP)),length(dFdy(mfdP))));
    float mfdU=smoothstep(.38,.84,mfdA.y);
    float mfdX=smoothstep(.23,.76,mfdA.x/max(.001,mfdA.x+mfdA.z));
    vec2 mfdWall=mix(mfdP.xy,mfdP.zy,mfdX);
    vec2 mfdUV=mix(mfdWall,mfdP.xz,mfdU);
    #ifdef MFD_TURNED_COAT
    // Register layer zero on the front pressure plate (or the turned
    // journal end). Preserve the original planar marks on these two faces.
    vec3 mfdH=vec3(mfdP.xy,mfdP.z-MFD_TURNED_COAT);
    float mfdLo=mfdVolume(mfdH*vec3(.719,.597,.668)+vec3(8.461,8.461,0.));
    float mfdMa=mfdVolume(mfdH*3.82+vec3(14.34,7.905,0.));
    float mfdHi=mfdFinish(mfdH*27.62+vec3(6.14,.21,0.),mfdPx,27.62);
    float mfdVe=mfdFinish(mfdH*146.3+vec3(.173,1.24,0.),mfdPx,146.3);
    #else
    float mfdLo=mfdNoise(mfdUV*vec2(.719,.597)+8.461);
    float mfdMa=mfdNoise(mfdUV*3.82+vec2(14.34,7.905));
    float mfdHi=mfdFine(mfdUV*27.62+vec2(6.14,.21),mfdPx,27.62);
    float mfdVe=mfdFine(mfdUV*146.3+vec2(.173,1.24),mfdPx,146.3);
    #endif
    float mfdHeight=0.,mfdRough=.76,mfdMetal=.015;
  `;
  const roles=[
  // Board print contributes relief separately from the direction-free diffuse map.
  `
    vec2 mfdPlan=mfdP.xz*vec2(.187,.191)+vec2(.12,.305);
    vec2 mfdTilt=mix(mfdWall*vec2(.194,.268)+vec2(.673,.139),mfdPlan,mfdU);
    vec2 mfdOffset=-mfdTilt*vec2(.74,-.89)+vec2(.513,.437);
    vec3 mfdClayA=texture2D(mfdCast,mfdTilt).rgb/mfdMean;
    vec3 mfdClayB=texture2D(mfdCast,mfdOffset).rgb/mfdMean;
    vec3 mfdClay=mix(mfdClayA,mfdClayB,smoothstep(.25,.80,mfdLo));
    vec3 mfdMicro=texture2D(mfdPores,mfdTilt*1.53+vec2(.23,.049)).rgb;
    vec4 mfdBX=mfdBoard(mfdP.zy,mfdPx,vec2(5.712,4.11));
    vec4 mfdBZ=mfdBoard(mfdP.xy,mfdPx,vec2(3.062,1.23));
    vec4 mfdSlat=mix(mfdBZ,mfdBX,mfdX);
    float mfdDamp=(1.-smoothstep(.025,.638,mfdP.y-10.+.195*(mfdLo-.5)))*
                 smoothstep(.15,.62,.67*mfdLo+.33*mfdMa);
    float mfdDrip=smoothstep(.45,.81,mfdFine(mfdWall*vec2(4.25,.38)+vec2(.13,9.72),mfdPx,4.25));
    float mfdPatina=.86+.205*mfdLo+.052*mfdMa+.042*(mfdHi-.5);
    float mfdSeal=clamp(1.-.076*mfdDamp-.095*mfdDrip*(.38+.38*mfdDamp),.81,1.01);
    diffuseColor.rgb*=vec3(1.16,1.161,1.169)*mix(vec3(1.),mfdClay,.93)*mfdPatina*mfdSeal;
    diffuseColor.rgb*=mix(mfdSlat.x,1.,mfdU)*(1.+.082*(mfdMicro.b-.5));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.917,.934,.939),mfdDamp);
    mfdHeight=(mfdMicro.r-.5)*.0063*mfdFilter(mfdPx,94.)+
             mfdSlat.y*(1.-mfdU)+.00024*(mfdHi-.5);
    mfdRough=.845+.129*(mfdMicro.g-.5)+.053*(mfdLo-.5)-.16*mfdDamp+.092*mfdSlat.z*(1.-mfdU);
    mfdMetal=.0;
  `,
  // Low sheen where the route has been burnished by boots, dampness at machine seat.
  `
    vec2 mfdST=mfdP.xz*.196+vec2(.47,.841);
    vec3 mfdFloorTone=texture2D(mfdCast,mfdST).rgb/mfdMean;
    vec3 mfdFP=texture2D(mfdPores,mfdST*1.225+vec2(.97,.16)).rgb;
    // Cut the slab at the actual landings of the iron expansion strips.
    // The 4.18 m longitudinal saw cuts continue through the machine slab;
    // x=4.41 is the painted aisle edge and is intentionally not a saw cut.
    float mfdLock=step(7.85,mfdP.z);
    float mfdCross=mix(${courseDistances(HALL_JOINTS)},${courseDistances(LOCK_JOINTS)},mfdLock);
    float mfdLong=abs(fract(mfdP.x/4.18+.5)-.5)*4.18;
    vec2 mfdW=max(fwidth(mfdP.xz),vec2(.0035));
    float mfdIronX=abs(abs(mfdP.x)-${STEEL.hallOffset.toFixed(5)})-${(STEEL.hallSpan*.5).toFixed(5)};
    float mfdBacker=1.-smoothstep(-.5*mfdW.x,.5*mfdW.x,
                    mix(mfdIronX,abs(mfdP.x)-${(STEEL.lockSpan*.5).toFixed(5)},mfdLock));
    float mfdStrip=mfdBacker*mix(${(STEEL.hallWidth*.5).toFixed(5)},${(STEEL.lockWidth*.5).toFixed(5)},mfdLock);
    // Coverage cannot exceed width / pixel footprint. Only the edges of
    // the gasket read beside the raised strip; the bare kerf is 11 mm.
    vec2 mfdR=vec2(.0055,.0055+mfdStrip);
    vec2 mfdKerf=clamp((mfdR-vec2(mfdLong,mfdCross))/mfdW+.5,vec2(0.),min(vec2(1.),2.*mfdR/mfdW));
    float mfdGap=max(mfdKerf.x,mfdKerf.y);
    float mfdMargin=(1.-smoothstep(.006,.041+.026*mfdMa,mfdCross-mfdStrip))*
                    mfdBacker*(.54+.46*mfdHi)*mfdFilter(mfdW.y,7.);
    float mfdPolish=mfdMargin*smoothstep(.33,.83,.59*mfdFP.r+.41*mfdMa);
    float mfdAisles=1.-smoothstep(.36,2.22,abs(abs(mfdP.x)-5.43));
    float mfdApron=(1.-smoothstep(.26,2.46,abs(mfdP.x)))*smoothstep(1.9,7.85,mfdP.z)*(1.-smoothstep(9.3,16.5,mfdP.z));
    float mfdSeat=(1.-smoothstep(2.8,4.8,abs(mfdP.x)))*(1.-smoothstep(-.65,2.73,mfdP.z))*smoothstep(-11.7,-7.7,mfdP.z);
    float mfdDamp=mfdSeat*smoothstep(.40,.79,.30*mfdLo+.7*mfdMa);
    float mfdWalk=clamp(mfdAisles*.78+mfdApron*.82,0.,1.)*(.81+.19*mfdMa);
    diffuseColor.rgb*=mix(vec3(1.),mfdFloorTone,.49)*(.88+.183*mfdLo+.062*mfdHi)*
                (1.-.276*mfdDamp-.225*mfdGap+.096*mfdWalk-.107*mfdMargin);
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.023,.963,.929),mfdDamp);
    // Brine settles just beyond the concrete footprint; no damp rectangle
    // painted beneath the walking route or the entire wall.
    vec2 mfdCorner=abs(mfdP.xz-vec2(0.,-3.672))-vec2(3.215,6.055);
    float mfdPerimeter=length(max(mfdCorner,vec2(0.)));
    float mfdBleed=(1.-smoothstep(.019,.36+.23*mfdMa,mfdPerimeter))*
                    smoothstep(.29,.72,.38*mfdLo+.23*mfdHi+.26*mfdFP.r+.13*mfdMa);
    float mfdSalt=mfdBell((mfdPerimeter-.096-.145*mfdLo)/.048)*
                  smoothstep(.47,.71,mfdMa*.41+mfdFP.g*.59);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.603,.560,.492),mfdBleed)*(1.+.192*mfdSalt);
    mfdDamp=clamp(mfdDamp+.54*mfdBleed-.13*mfdSalt,0.,1.);
    mfdHeight=.00184*(mfdFP.r-.5)*mfdFilter(mfdPx,54.)+(mfdHi-.5)*.00073-.00186*mfdGap-.00052*mfdMargin;
    mfdRough=.851-.235*mfdWalk-.347*mfdDamp+.095*(mfdFP.g-.5)-.114*mfdPolish;
    #ifdef F09_WALK_FINISH
    // Ground-up compaction is local to the active aisles and the approach.
    // Follow the same 2.40 m tyre centres as the thaw bake. These broad
    // margins are years of polish, not another albedo stripe on the floor.
    float mfdSide=mfdP.x<0.?-1.:1.;
    float mfdWeft=.087*sin(1.55*mfdP.z+1.2*mfdSide)+.060*sin(.62*mfdP.z-1.65*mfdSide);
    float mfdWheel=1.-smoothstep(.044,.268,abs(mfdP.x-1.20*mfdSide-mfdWeft));
    float mfdBoot=(1.-smoothstep(.82,1.85,abs(mfdP.x)))*smoothstep(6.20,9.12,mfdP.z)*
                    (1.-smoothstep(13.20,14.38,mfdP.z));
    float mfdRoute=(1.-smoothstep(.10,1.14,abs(abs(mfdP.x)-5.34+.21*(mfdLo-.5))))*
                   smoothstep(-11.12,-8.71,mfdP.z)*(1.-smoothstep(3.78,7.20,mfdP.z));
    float mfdDrag=mfdFine(mfdP.xz*vec2(8.8,.77)+vec2(1.55,6.23),mfdPx,8.8);
    float mfdPatina=.49+.92*smoothstep(.23,.73,.36*mfdLo+.23*mfdFP.g+.13*mfdMa+.28*mfdDrag);
    float mfdWear=clamp((.216*mfdRoute+(.232+.147*mfdWheel)*mfdBoot)*mfdPatina,0.,.40)*
                  (1.-.93*mfdGap)*f09FloorEnabled*uF09Practical;
    diffuseColor.rgb*=1.-(.119+.114*(1.-mfdDrag))*mfdWear;
    mfdRough=max(.325,mfdRough-mfdWear);
    mfdHeight*=1.-.36*mfdWear;
    #endif
    mfdMetal=.0;
  `,
  // Enamel preserves its broad bright read; only exposed joint lines acquire steel.
  `
    vec2 mfdCradle=mfdP.xy-vec2(0.,13.47);
    float mfdRing=length(mfdCradle);
    float mfdFr=smoothstep(1.58,1.73,mfdP.z)*(1.-smoothstep(1.81,1.87,mfdP.z));
    #ifdef MFD_TURNED_COAT
    float mfdGS=mfdFinish(mfdH*vec3(69.,12.6,69.)+vec3(.13,.712,0.),mfdPx,69.);
    #else
    float mfdGS=mfdFine(mfdUV*vec2(69.,12.6)+vec2(.13,.712),mfdPx,69.);
    #endif
    float mfdS=mfdBell((mfdP.y-13.454)/.074)*smoothstep(2.03,2.58,abs(mfdP.x))*
             step(-5.4,mfdP.z)*step(mfdP.z,1.1);
    float mfdLip=mfdFr*max(.94*mfdBell((mfdRing-2.354)/.081),.72*mfdBell((mfdRing-.859)/.103));
    float mfdPat=smoothstep(.625,.894,.49*mfdLo+.31*mfdMa+.20*mfdHi);
    float mfdPatches=clamp(.65*mfdPat+.75*mfdLip+.72*mfdS,0.,1.);
    float mfdPrimer=smoothstep(.30,.83,mfdPatches*(.42+.70*mfdGS));
    float mfdChip=mfdPrimer*smoothstep(.57,.86,.56*mfdHi+.44*mfdGS);
    float mfdUnder=mfdPrimer*(1.-.81*mfdChip);
    float mfdLeakA=mfdBell((mfdP.x-1.820-.074*(14.83-mfdP.y))/.138)*
          exp(-1.96*max(0.,14.83-mfdP.y))*smoothstep(-.04,.077,14.83-mfdP.y);
    float mfdLeakB=mfdBell((mfdP.x+.441+.011*(15.66-mfdP.y))/.054)*
          exp(-2.96*max(0.,15.66-mfdP.y))*smoothstep(-.026,.063,15.66-mfdP.y);
    float mfdWet=clamp(mfdFr*(.58*mfdLeakA+.38*mfdLeakB)*(.31+.63*mfdMa)+.29*mfdS,0.,.70);
    // Wrench arcs sit on the real 26-bolt pitch circle. A deposit can
    // accumulate below a washer, never above it or all over the casting.
    float mfdSurface=mfdFr*(1.-smoothstep(.065,.168,mfdPx));
    float mfdAngle=atan(mfdCradle.x,mfdCradle.y+.000001);
    float mfdIndex=floor((mfdAngle-.036)*4.1380285+.5);
    float mfdTheta=.036+.241660974*mfdIndex;
    float mfdBay=mfdHash(vec2(mod(mfdIndex,26.),17.81));
    vec2 mfdLocal=mfdCradle-2.267*vec2(sin(mfdTheta),cos(mfdTheta));
    float mfdGapBolt=length(mfdLocal)-.12222;
    float mfdCrescent=smoothstep(-.092,.072,dot(mfdLocal,vec2(.69,-.72)));
    float mfdWick=mfdSurface*(1.-smoothstep(.004,.055+.058*mfdBay+.019*(mfdHi-.5),mfdGapBolt))*
                   (.19+.42*mfdCrescent+.19*mfdBay)*(.54+.88*mfdMa);
    float mfdTool=mfdSurface*mfdBell((mfdGapBolt-.013-.011*mfdBay)/(.0049+.53*mfdPx))*
      smoothstep(.39,.67,mfdBay*.35+.33*mfdGS+.32*mfdHi)*mfdFilter(mfdPx,43.);
    float mfdSweep=.392699+.785398*floor((mfdAngle-.392699)*1.2732395+.5);
    vec2 mfdWeb=vec2(abs(sin(mfdSweep-mfdAngle)),cos(mfdSweep-mfdAngle))*mfdRing;
    float mfdZone=smoothstep(.91,.98,mfdWeb.y)*(1.-smoothstep(1.96,2.15,mfdWeb.y));
    float mfdRidge=mfdZone*mfdSurface*mfdBell((mfdWeb.x-.099-.023*(mfdWeb.y-.98))/.048);
    // Two representative washer seats feed actual downhill flow lines.
    vec2 mfdOilTop=mfdCradle-2.267*vec2(sin(1.0026439),cos(1.0026439));
    vec2 mfdOilB=mfdCradle-2.267*vec2(sin(-.20566097),cos(-.20566097));
    float mfdFlowA=mfdBell((mfdOilTop.x+.012*(mfdMa-.5)-.022*mfdOilTop.y)/.043)*
                smoothstep(.09,.134,-mfdOilTop.y)*exp(-3.56*max(0.,-mfdOilTop.y-.10));
    float mfdFlowB=mfdBell((mfdOilB.x-.005-.014*(mfdHi-.5))/.025)*
                smoothstep(.095,.141,-mfdOilB.y)*exp(-2.72*max(0.,-mfdOilB.y-.095));
    float mfdFillet=mfdRidge*(.17+.49*mfdMa+.21*mfdHi);
    mfdWet=clamp(mfdWet+.68*mfdWick+.36*mfdFillet+
               mfdSurface*(.61*mfdFlowA+.52*mfdFlowB)*(.48+.35*mfdHi+.23*mfdGS),0.,.81);
    mfdChip=max(mfdChip,mfdTool*.83);
    mfdUnder=max(mfdUnder,.45*mfdRidge*smoothstep(.45,.74,.29*mfdHi+.38*mfdGS+.33*mfdMa));
    vec3 mfdPrimerClr=vec3(.319,.287,.206)*(.90+.21*mfdMa);
    vec3 mfdDarkSteel=vec3(.224,.225,.211)*(.87+.22*mfdLo);
    vec3 mfdEnamel=diffuseColor.rgb*(.908+.156*mfdLo+.056*mfdMa+.020*(mfdHi-.5));
    diffuseColor.rgb=mix(mix(mfdEnamel,mfdPrimerClr,mfdUnder*.43),mfdDarkSteel,mfdChip*.89);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.520,.377,.257),mfdWet);
    diffuseColor.rgb*=1.+mfdSurface*(.153*(mfdLo-.5)+.071*(mfdMa-.5));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.607,.534,.446),.48*mfdFillet);
    mfdHeight=(.00091*(mfdHi-.5)+.00049*(mfdVe-.5))*(1.-.45*mfdChip)-mfdPrimer*.00051-mfdChip*.00100;
    mfdRough=.599+.098*(mfdMa-.5)-.162*mfdChip-.215*mfdWet;
    mfdMetal=.029+.62*mfdChip+.04*mfdWet;
    #ifdef MFD_CAST_FACE
    // Different age/finish on the service-facing annulus and its returned
    // shoulders, from the actual casting axes. Don't paint in illumination.
    float mfdOpenFlat=mfdFr*smoothstep(.44,.94,mfdN.z)*
      smoothstep(.89,1.04,mfdRing)*(1.-smoothstep(2.13,2.31,mfdRing));
    float mfdFaceShell=smoothstep(1.151,1.213,mfdP.z)*(1.-smoothstep(1.841,1.848,mfdP.z));
    float mfdSettled=mfdFaceShell*smoothstep(.29,.79,mfdN.y)*
      (.53+.31*mfdMa+.14*mfdGS)*(1.-.61*mfdWet);
    float mfdHandled=mfdOpenFlat*(.55+.28*mfdLo+.14*mfdMa)*
      (1.-clamp(.72*mfdUnder+.59*mfdWick+.28*mfdFillet,0.,.86));
    float mfdOxide=mfdOpenFlat*smoothstep(.57,.86,.76*mfdLo+.24*mfdMa);
    // Satin enamel still has dielectric Fresnel. The practicals lobe comes
    // from the installed inspection strip and shutter in interior-light.js.
    diffuseColor.rgb*=1.-(.126*mfdHandled+.060*mfdSettled+.082*mfdOxide);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.065,1.005,.909),.50*mfdSettled);
    mfdRough+=.135*mfdSettled-.218*mfdHandled;
    mfdHeight*=1.-.410*mfdHandled;
    #endif
  `,
  `
    #ifdef MFD_TURNED_COAT
    float mfdWear=mfdFinish(mfdH*vec3(141.,4.83,141.)+vec3(.21,2.2,0.),mfdPx,141.);
    #else
    float mfdWear=mfdFine(mfdUV*vec2(141.,4.83)+vec2(.21,2.2),mfdPx,141.);
    #endif
    float mfdOx=smoothstep(.55,.89,.49*mfdLo+.37*mfdMa+.14*mfdHi);
    diffuseColor.rgb*=.91+.19*mfdLo+.082*mfdMa+.054*(mfdWear-.5);
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.109,.831,.658),mfdOx*.63);
    mfdHeight=.00092*(mfdHi-.5)+.00041*(mfdWear-.5)+.00019*(mfdVe-.5);
    // Service-line oxide is localized by the real five saddle positions,
    // with a narrow brighter polished lip only where the clamp was moved.
    vec2 mfdService=vec2(abs(mfdP.x)-2.901,mfdP.y-11.014);
    float mfdLine=1.-smoothstep(.160,.224,length(mfdService));
    float mfdPitch=clamp(floor((-.43-mfdP.z)/1.124+.5),0.,4.);
    float mfdPin=abs(mfdP.z+.43+1.124*mfdPitch);
    float mfdJaw=mfdLine*mfdBell((mfdPin-.049)/.067);
    float mfdSlip=mfdLine*mfdBell((mfdPin-.073)/(.009+.23*mfdPx))*mfdFilter(mfdPx,35.);
    float mfdSpill=mfdJaw*(.38+.55*mfdMa+.32*mfdHi)*(.68-.22*clamp(mfdService.y*8.,-1.,1.));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.866,.645,.502),min(1.,mfdSpill));
    diffuseColor.rgb*=1.+.152*mfdSlip;
    mfdOx=clamp(mfdOx+.39*mfdSpill-.27*mfdSlip,0.,1.);
    mfdRough=.535+.085*(mfdMa-.5)+.244*mfdOx;
    mfdMetal=.59-.37*mfdOx;
  `,
  // Glass is a dielectric. Lighting supplies Fresnel from real fixture position;
  // material only changes surface contamination and light transmission tint.
  `
    float mfdDrop=mfdFine(mfdWall*vec2(23.3,1.33)+vec2(7.11,12.63),mfdPx,23.3);
    float mfdDust=smoothstep(.38,.83,.57*mfdLo+.31*mfdMa+.12*mfdDrop);
    diffuseColor.rgb*=.82+.299*mfdDust;
    mfdHeight=.00046*(mfdDrop-.5)*mfdDust+.00015*(mfdVe-.5);
    mfdRough=.201+.328*mfdDust;
    mfdMetal=.0;
  `,
  // Stamped checker lands alternate at 45 degrees. Their long axis is
  // only 32 mm; filter before half-pixel rather than leaving dotted bands
  // on the risers or the unpressed underside of the pans.
  `
    vec2 mfdT=mfdP.xz*20.+vec2(.195,.51);
    vec2 mfdCell=fract(mfdT)-.5;
    float mfdFlip=1.-2.*mod(floor(mfdT.x)+floor(mfdT.y),2.);
    vec2 mfdLocal=abs(mat2(.707,.707,-.707*mfdFlip,.707*mfdFlip)*mfdCell);
    float mfdSdf=length(vec2(max(0.,mfdLocal.x-.229),mfdLocal.y));
    float mfdAA=clamp(mfdPx*11.,.023,.133);
    float mfdTop=smoothstep(.71,.94,mfdN.y);
    float mfdAtt=mfdTop*mfdFilter(mfdPx,59.);
    float mfdRaised=(1.-smoothstep(.088-mfdAA,.088+mfdAA,mfdSdf))*mfdAtt;
    float mfdTrack=mfdTop*(1.-smoothstep(.23,.93,abs(mfdP.x+7.47+.18*(mfdLo-.5))));
    float mfdRub=mfdTrack*(.26+.51*mfdMa+.23*mfdHi);
    diffuseColor.rgb*=.902+.136*mfdLo+.053*mfdHi+.101*mfdRaised+.066*mfdRub;
    mfdRough=.742+.089*mfdMa-.223*mfdRaised-.164*mfdRub;
    mfdHeight=.00041*(mfdHi-.5)+.00128*mfdRaised*(1.-.29*mfdRub);
    mfdMetal=.272+.162*mfdRaised+.085*mfdRub;
  `,
  `
    float mfdTear=smoothstep(.67,.89,.43*mfdLo+.28*mfdMa+.29*mfdHi);
    diffuseColor.rgb*=.91+.192*mfdLo+.052*mfdVe;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.148,.122,.078),.59*mfdTear);
    mfdHeight=.00084*(mfdVe-.5)+.00041*(mfdHi-.5)-.00146*mfdTear;
    mfdMetal=.035+.16*mfdTear;
    mfdRough=.72+.126*mfdLo-.131*mfdTear;
  `,
  `
    #ifdef MFD_TURNED_COAT
    float mfdBrush=mfdFinish(mfdH*vec3(91.,4.1,91.),mfdPx,91.);
    #else
    float mfdBrush=mfdFine(mfdUV*vec2(91.,4.1),mfdPx,91.);
    #endif
    diffuseColor.rgb*=.965+.173*mfdLo+.101*mfdBrush+.064*mfdHi;
    mfdHeight=.00033*(mfdVe-.5)+.00051*(mfdBrush-.5);
    mfdMetal=.63; mfdRough=.402+.153*mfdMa-.12*smoothstep(.51,.82,mfdBrush);
  `,
  `
    diffuseColor.rgb*=.943+.103*mfdMa+.066*mfdHi;
    mfdHeight=.00071*(mfdVe-.5)+.00040*(mfdHi-.5);
    mfdMetal=.0;mfdRough=.883+.078*mfdMa;
  `,
  `
    diffuseColor.rgb*=.939+.112*mfdLo+.042*mfdMa;
    mfdHeight=.00026*(mfdVe-.5);
    mfdMetal=.0;mfdRough=.51+.1*mfdMa;
  `,
  // Circumferential marks on the actual shaft axis, not triplanar scratches.
  `
    vec2 mfdAx=mfdP.xy-vec2(0.,13.47);
    float mfdRadius=length(mfdAx);
    float mfdLap=mfdFine(vec2(mfdRadius*97.54,1.17*mfdP.z),mfdPx,97.54);
    float mfdTurn=mfdFine(vec2(mfdRadius*269.75,mfdP.z*.369),mfdPx,269.75);
    #ifdef MFD_TURNED_COAT
    float mfdRidge=mfdFinish(mfdH*vec3(22.31,3.82,22.31)+vec3(.81,.731,0.),mfdPx,22.31);
    #else
    float mfdRidge=mfdFine(mfdUV*vec2(22.31,3.82)+vec2(.81,.731),mfdPx,22.31);
    #endif
    float mfdScore=smoothstep(.50,.81,.61*mfdLap+.27*mfdTurn+.12*mfdRidge);
    float mfdOx=smoothstep(.52,.82,.44*mfdLo+.32*mfdMa+.24*mfdRidge);
    vec3 mfdC=normalize(vec3(-mfdAx.y,mfdAx.x,.00003));
    vec3 mfdV=normalize((isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition))*mat3(viewMatrix));
    vec3 mfdVT=mfdV-mfdN*dot(mfdV,mfdN);
    float mfdAz=abs(dot(mfdC,mfdVT));
    diffuseColor.rgb*=1.27+.39*mfdLo+.102*mfdLap+.096*mfdRidge-.17*mfdOx;
    mfdHeight=.00057*(mfdLap-.5)+.00027*(mfdTurn-.5)+.00022*(mfdVe-.5);
    mfdRough=(.29+.102*mfdMa+.11*mfdOx-.098*mfdScore)*(.96+.29*mfdAz);
    mfdMetal=.77-.31*mfdOx;
  `
  ];
  function get(role,tint){
    if(role==='concrete')role='board';
    const [base,roughness,metalness,type]=spec[role]||spec.iron;
    const clr=new T.Color(tint??base),key=role+':'+clr.getHexString();
    if(cache.has(key))return cache.get(key);
    const mat=new T.MeshStandardMaterial({name:'Foundry / '+(role==='castface'?'paint':role),color:clr,roughness,metalness,vertexColors});
    cache.set(key,mat);
    if(!atlas)return mat;
    const dial=(type===9&&!vertexColors)?(sheet??=makeDialSheet(T)):null;
    const front=role==='castface';
    mat.customProgramCacheKey=()=>`foundry-surface-v11-${type}${dial?'-dial':''}${front?'-case-satin':''}`;
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{mfdCast:{value:atlas},mfdPores:{value:bump},mfdMean:{value:mean}});
      shader.vertexShader='varying vec3 mfdWp,mfdWn;\n'+shader.vertexShader
        .replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\nmfdWn=normalize(transformedNormal*mat3(viewMatrix));')
        .replace('#include <project_vertex>','#include <project_vertex>\nmfdWp=mvPosition.xyz*mat3(viewMatrix)+cameraPosition;');
      if(dial)Object.assign(shader.uniforms,{mfdHands:{value:handAngles},mfdEngraving:{value:dial}});
      const curved=(type===2||type===3||type===7||type===10);
      const datum=type===10?'2.320':'1.730';
      const metal=curved?'#if !defined(USE_COLOR) && !defined(USE_COLOR_ALPHA)\n#define MFD_TURNED_COAT '+datum+'\n#endif\n':'';
      shader.fragmentShader=(front?'#define MFD_CAST_FACE\n':'')+metal+(dial?DIAL_DECL:'')+pars+shader.fragmentShader
        .replace('#include <color_fragment>','#include <color_fragment>\n'+main+roles[type]+(dial?DIAL_BODY:''))
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(mfdRough,.14,.98);')
        .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=clamp(mfdMetal,0.,.91);')
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=mfdRelief(-vViewPosition,normal,mfdHeight);');
    };
    return mat;
  }
  const out={get,atlas,bump,handAngles};
  for(const key of Object.keys(spec))out[key]=get(key);
  return out;
}
export default createInteriorMaterials;
