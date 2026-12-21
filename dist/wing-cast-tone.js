import {installCourtSurvey,COURT_PARS,COURT_EVAL} from './court-return.js';
// Four inclined concrete pairs. Frames match the bearing and toe stations in
// structure.js. Re-project only the ribs; the tower and walking deck are separate.
function castProjection(geometry,base){
 const p=geometry?.attributes.position,uv=geometry?.attributes.uv,
       col=geometry?.attributes.color,N=geometry?.attributes.normal;
 if(!p||!uv||!col||!N||geometry.index)return false;
 const ring=new Map(),tris=[];
 // Profiles are not symmetric: west and east have different bearing seats.
 // Recover each true upper edge from the source ring, not a fitted plane.
 for(let i=0;i<p.count;i+=3){
  if(Math.abs(col.getX(i)-base.r)+Math.abs(col.getY(i)-base.g)+Math.abs(col.getZ(i)-base.b)>.00012)continue;
  const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;
  const sx=x<0?-1:1,sz=z<0?-1:1;
  const key=4*(sx>0)+2*(sz>0)+(.7790193*(sx*x-30.5)-.627*(sz*z-11.7)>0);
  const upper=Math.abs(N.getY(i))>.53;
  const end=Math.abs(.627*N.getX(i)*sx+.7790193*N.getZ(i)*sz)>.87;
  for(let j=i;j<i+3;j++){
   const a=sx*p.getX(j)-30.5,b=sz*p.getZ(j)-11.7,h=p.getY(j);
   const run=.627*a+.7790193*b,lateral=.7790193*a-.627*b;
   const id=key*1000000+Math.round(run*100);
   let r=ring.get(id);
   if(!r){r={cap:h,low:h};ring.set(id,r)}
   r.cap=Math.max(r.cap,h);r.low=Math.min(r.low,h);
   tris.push({r,j,sx,sz,upper,end,h,run,lateral});
  }
 }
 for(const {r,j,sx,sz,upper,end,h,run,lateral} of tris){
   // Keep the scan's top runoff directly against the true crest. It never
   // restarts halfway down a face. Width wraps exactly at the 19.21 m join.
   const sideBand=(lateral<0?-1:1),u0=sx*sz*sideBand;
   // Both handed castings now share the west bearing, drainage and charts.
   const eastReturn=sz>0&&lateral>0.; // paired front outer casting
   const measured=eastReturn?(run>12.596?Math.hypot(run-12.596,Math.max(0,22.135-r.cap)):run-12.596):(run>12.24?Math.hypot(run-12.24,Math.max(0,22.02-r.cap)):run-12.24);
   const drop=Math.max(0,r.cap-h),full=Math.max(10.03,r.cap-r.low+.08);
   const topAlong=u0*(measured-(eastReturn?0:Math.hypot(6.97,6.49)))/15;
   const rearWest=sz<0&&lateral>0;
   const faceU=end?(lateral/15+.31):u0*(run-(rearWest?12.35:eastReturn?12.596:19.21))/15;
   const topAcross=.523+sideBand*(Math.abs(lateral)-8.25)/10;
   uv.setXY(j,upper?topAlong:faceU,upper?topAcross:.998-drop/full);
 }
 uv.needsUpdate=true;
 return true;
}

export function installWingCastTone(ctx) {
 const {THREE:T,scene,renderer}=ctx;
 const part=scene.getObjectByName('Citadel / concrete');
 if(!part?.material?.isMeshStandardMaterial||renderer?.isSoftwareRenderer)return false;
 const bridge=new T.Color('#c2bbaa'),body=new T.Color('#bcb6a9');
 if(!castProjection(part.geometry,body))return false;
 const pore=ctx.interiorMaterials?.bump;
 const court=installCourtSurvey(ctx);
 const pierCap=new T.Color('#b5b1a8'),pierToe=new T.Color('#878580');
 // A full slab-height source starts at each physical coping, not world y=0.
 const {position:pos,normal:nor,color:col,uv}=part.geometry.attributes;
 for(let i=0;i<pos.count;i+=3){
   const centreX=(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3;
   if(Math.abs(col.getX(i)-bridge.r)+Math.abs(col.getY(i)-bridge.g)+Math.abs(col.getZ(i)-bridge.b)<.00012&&centreX>7.92&&centreX<18.9&&pos.getY(i)>32.15&&pos.getZ(i)>16.12){
     const crown=Math.abs(nor.getY(i))>.72,side=Math.abs(nor.getX(i))>.65;
     const pier=(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3>43.237;
     const height=pier?(centreX<11.72?46.065:49.817):43.18;
     for(let j=i;j<i+3;j++){
       const x=pos.getX(j),h=pos.getY(j),z=pos.getZ(j);
       const course=(x-(pier?.069*(h-43.248)+.135*(z-18.305):0.));
       const u=side?.417+(z-17.2)/15:.127+(course-8.16)/15;
       uv.setXY(j,u,crown?.521+(z-17.2)/10:.993-(height-h)/(pier?10.03:11.49));
     }
     continue;
   }
   if(Math.abs(Math.abs(centreX)-8.94)>2.45||Math.abs(nor.getY(i))>.15)continue;
   const match=t=>Math.abs(col.getX(i)-t.r)+Math.abs(col.getY(i)-t.g)+Math.abs(col.getZ(i)-t.b)<.00012;
   const high=match(pierCap);if(!high&&!match(pierToe))continue;
   let good=true;
   for(let j=i;j<i+3;j++)if(pos.getZ(j)<27.89||pos.getZ(j)>33.43||pos.getY(j)<9.99||pos.getY(j)>14.995)good=false;
   if(!good)continue;
   const zAxis=Math.abs(nor.getX(i))>.84,west=centreX<0;
   for(let j=i;j<i+3;j++){
    const along=zAxis?pos.getZ(j)-30.64:pos.getX(j)-Math.sign(centreX)*8.94;
    const u0=high?(west?.648:.357):(west?.784:.222);
    uv.setXY(j,u0+along/15,.996+(pos.getY(j)-(high?14.97:12.87))/10);
   }
 }
 uv.needsUpdate=true;
 const orig=part.material,mat=orig.clone(),pc=orig.onBeforeCompile,key=orig.customProgramCacheKey();
 mat.customProgramCacheKey=()=>key+'|f09-shaped-cast-v9'+(court?'|court-return-v1':'|none');
 mat.onBeforeCompile=function(s,r){
  pc.call(this,s,r);
  if(court)s.uniforms.p09Court=court;
  s.uniforms.f09PaleCast={value:body};s.uniforms.a09Arch={value:bridge};
  Object.assign(s.uniforms,{p09Pore:{value:pore},p09High:{value:pierCap},p09Low:{value:pierToe}});
  s.fragmentShader=(court?COURT_PARS:'')+'uniform sampler2D p09Pore; uniform vec3 p09High,p09Low,f09PaleCast,a09Arch;\n'+s.fragmentShader
    .replace('#include <normal_fragment_begin>',`
      // A dry mineral-rich cheek is much brighter than the same material
      // below a transverse collector. Runoff starts at a measured upstand.
      float d09WingHeight=0.,d09RailOcclusion=0.,p09Seat=0.;
      float springCap=0.,springSoffit=0.;
      float d09CastPx=max(.00001,max(length(dFdx(f09SRaw)),length(dFdy(f09SRaw))));
      if(distance(vColor.rgb,f09PaleCast)<.001){
        vec3 d09P=f09SRaw,d09N=normalize(f09SNormal)*(gl_FrontFacing?1.:-1.);
        vec2 d09Frame=abs(d09P.xz)-vec2(30.5,11.7);
        float d09Run=dot(d09Frame,vec2(.627,.7790193));
        float d09Across=dot(d09Frame,vec2(.7790193,-.627));
        float d09T=d09Run;
        float d09Along=dot(d09N.xz*sign(d09P.xz),vec2(.627,.7790193));
        float d09Wall=(1.-smoothstep(.17,.58,abs(d09N.y)))*(1.-smoothstep(.58,.91,abs(d09Along)));
        float d09Top=smoothstep(.38,.68,d09N.y);
        float d09Base=abs(d09Across)-8.25;
        float d09Sun=smoothstep(-.42,.49,d09N.x+.14*d09N.z);
        // Only the inside cheeks face the dark steel guide. The aperture
        // opens with actual height above the rail; the sun remains dynamic.
        float d09Lateral=dot(d09N.xz*sign(d09P.xz),vec2(.7790193,-.627))*sign(d09Across);
        float d09Channel=d09Wall*(1.-smoothstep(-.82,-.29,d09Lateral));
        float d09Rail=mix(19.04,11.17,clamp((d09T-12.21)/8.78,0.,1.));
        d09Rail-=6.18*clamp((d09T-20.99)/8.95,0.,1.);
        float d09Aperture=1.-smoothstep(.48,3.63,d09P.y-d09Rail);
        float d09Spill=smoothstep(10.55,13.94,d09T)*(1.-smoothstep(25.1,27.4,d09T));
        d09RailOcclusion=d09Channel*d09Aperture*d09Spill;
        float d09Upper=22.02-min(0.,d09T-12.24)*.17-max(0.,d09T-12.24)*.931345;
        float d09Fall=max(0.,d09Upper-d09P.y);
        float d09Fold=exp(-pow2((d09T-12.48)/2.54));
        float d09Taper=1.-smoothstep(22.56,26.55,d09T);
        float d09Zone=smoothstep(2.3,7.8,d09T)*d09Taper;
        float d09Source=abs(d09T-12.48)<abs(d09T-19.21)?d09T-12.48:d09T-19.21;
        float d09Trickle=exp(-pow2(d09Source/(.107+.069*d09Fall))-.761*d09Fall);
        float d09Washed=clamp(.73*(d09Fold*(1.-d09Sun))+.39*d09Trickle,0.,1.);
        float d09Lee=(1.-d09Sun)*(1.-smoothstep(12.24,16.70,d09T));
        float d09Dry=d09Wall*d09Zone*(1.-d09Washed)*(1.12-.17*d09Sun)*(1.-.59*d09Lee)*(1.-.92*d09Channel*(1.-d09Sun));
        float d09Shadow=d09Wall*(1.-smoothstep(1.,7.82,d09T))*(1.-d09Sun);
        float d09Tooth=smoothstep(.32,.71,wear.b*.83+.17*grime.g);
        float d09Bleed=d09Wall*(.26+.58*d09Tooth)*d09Trickle;
        float d09Brow=d09Top*exp(-pow2((d09T-11.86)/4.94));
        float d09Flake=smoothstep(.39,.84,.57*wear.g+.23*grime.r+.20*wear.a);
        float d09Felt=smoothstep(.28,.91,.37*grime.g+.63*wear.a);
        // The stone behind a true upstand retains a thin drift. The
        // unprotected 42 degree return sheds it, except a narrow fringe.
        float d09Lip=1.-smoothstep(.057,.474,abs(abs(d09Base)-1.54));
        float d09Crest=exp(-pow2((d09T-10.4)/3.25));
        float d09Wind=f09SNoise(vec2(d09Across*1.59+.41,d09T*.842)+sign(d09P.x)*vec2(.63,7.89));
        float d09Leeward=clamp((.17+.43*d09Lip+.48*smoothstep(.84,.99,d09N.y))*
                          d09Crest+.33*d09Fold*d09Lip,0.,1.);
        float d09Powder=smoothstep(.54,.872,d09Wind*.46+d09Felt*.23+d09Leeward*.53);
        float d09Ice=d09Brow*d09Flake*smoothstep(.23,.88,d09N.y)*(.22+.25*d09Felt);
        d09Ice=clamp(d09Ice+.97*d09Top*d09Leeward*d09Powder,0.,.96);
        // The steel compression shoe wicks thaw water up the base of the
        // short end face. The held face is rough above the foot, never glossy.
        float d09Collar=smoothstep(25.92,27.1,d09T)*smoothstep(.45,.84,abs(d09Along));
        float d09JointLine=exp(-pow2((abs(d09Base)-1.07)/.079));
        float d09Wick=exp(-max(0.,d09P.y-5.53)*1.96);
        float d09Shoe=d09Collar*(d09Wick*(.42+.54*d09Tooth)+.27*d09JointLine);
        float d09Freeze=d09Crest*d09Wall*exp(-pow2((d09Fall-.41)/.46))*
              smoothstep(.58,.8,d09Wind*.65+d09Felt*.35);
        d09Ice=max(d09Ice,d09Freeze*.81);
        float d09Bright=smoothstep(.40,.62,d09N.y)*(1.-smoothstep(.82,.99,d09N.y));
        float d09DryEast=smoothstep(36.4,43.7,abs(d09P.x))*(1.-smoothstep(54.4,59.9,abs(d09P.x)))*
          smoothstep(17.1,21.1,d09P.z)*(1.-smoothstep(30.3,35.27,d09P.z))*
          smoothstep(5.7,8.45,d09P.y)*(1.-smoothstep(24.95,32.89,d09P.y))*d09Bright*step(0.,d09P.x);
        vec3 d09Pale=vec3(1.)+vec3(.176,.278,.338)*d09DryEast;
        d09Pale+=vec3(.333,.422,.531)*d09Dry+vec3(.113,.141,.141)*d09Brow;
        d09Pale*=1.-.31*d09Shadow-.24*d09Bleed-.034*d09Wall*d09Lee;
        float d09Toe=smoothstep(15.8,19.2,d09T)*(1.-smoothstep(23.,26.8,d09T));
        d09Pale*=1.-.029*d09DryEast*d09Toe;
        d09Pale*=1.-.134*d09Fold*d09Wall*(1.-d09Sun);
        d09Pale*=1.-.055*d09Fold*d09Wall*d09Sun;
        d09Pale*=1.-.018*d09Bright*d09Toe*(1.-step(0.,d09P.x));
        d09Pale*=1.-d09Shoe*vec3(.402,.51,.615);
        d09Pale*=1.+.034*d09Wall*(d09Wind-.5);
        // Only the back-west return has the flared foot. The two scuppers
        // above it cast a wet tongue, interrupted by the joints in each pour.
        bool d09Return=d09P.x<0.&&d09P.z<0.&&d09Across>0.;
        float d09Runoff=0.;
        if(d09Return){
          float a=d09T,h=d09P.y;
          float e=21.07-min(0.,a-12.35)*.0746-max(0.,a-12.35)*1.177;
          float drop=max(0.,e-h);
          float ledge=1.-smoothstep(7.34,7.76,h);
          float outFace=smoothstep(.56,.94,d09Lateral);
          float high=smoothstep(7.34,8.52,a);
          float atEdge=exp(-drop*1.36);
          float iron=f09SNoise(vec2(a*3.45+.63,h*.588));
          float flow=a+.16*(iron-.5);
          float catchment=exp(-pow2((flow-9.87)/(.94+.089*drop)))*
                            exp(-.106*drop);
          float endFlow=exp(-pow2((flow-21.67)/(.58+.08*drop))-.41*drop);
          d09Runoff=clamp((catchment*.87+endFlow*.73+
                        (.23+.21*iron)*atEdge)*(.75+.62*wear.g),0.,.99);
          float soak=outFace*(1.-smoothstep(.22,.48,d09N.y));
          float chamfer=smoothstep(.142,.29,-d09N.y);
          float exposed=smoothstep(.65,.93,d09Lateral);
          float toe=exp(-max(0.,h-5.20)*1.39);
          vec3 lime=mix(vec3(1.49,1.62,1.78),vec3(.939,.974,1.052),high);
          lime*=1.-.427*d09Runoff;
          lime*=mix(vec3(1.),vec3(.902,.816,.736),endFlow);
          lime*=1.-.42*chamfer*high;
          lime*=1.-(.334+.046*iron)*ledge-.091*toe;
          lime*=1.+.033*(iron-.5);
          d09Pale=mix(d09Pale,lime,max(soak,exposed*.35));
          d09Ice*=1.-.89*smoothstep(7.9,10.43,a);
        }
        // The forward-east cheek is one long sloped casting, not two sides
        // of a vertical prismatic beam. Melt leaves the break in slope, runs
        // across the diagonal joint, then drains down the face and around
        // the pressed identification plate. All distances are surface metres.
        if(d09P.x>0.&&d09P.z>0.&&d09Across<0.){
          float a=d09Run,h=d09P.y;
          float high=22.39-.1433*min(0.,a-15.16)-.934*max(a-15.16,0.);
          float drop=max(0.,high-h);
          float outward=smoothstep(.72,.94,d09Lateral);
          float wall=outward*(1.-smoothstep(.244,.523,abs(d09N.y)));
          float rise=smoothstep(.41,.69,d09N.y);
          float exposed=smoothstep(.12,1.1,a);
          float edgeNoise=f09SNoise(vec2(2.91*a+.92,.61*h));
          float fault=a+.29*(edgeNoise-.5);
          float braid=.53*wear.g+.47*grime.r;
          float supply=exp(-pow2((fault-13.74)/(1.84+.067*drop))-.112*drop);
          float catchment=exp(-pow2((fault-18.01)/(3.19+.11*drop))-.077*drop);
          float splice=exp(-pow2((fault-6.76+.31*drop)/1.93)-.28*drop);
          float seam=abs(a-6.94+.593*drop);
          float draw=max(0.,13.489-h);
          float boltGap=abs(abs(a-20.49+.129*(edgeNoise-.5)) - 1.835);
          float streak=exp(-pow2(boltGap/(.076+.041*draw))-.22*draw)*(1.-smoothstep(13.51,13.646,h));
          float runnels=(.215+.36*edgeNoise+.354*braid)*exp(-.64*drop);
          float flux=.482*supply+.489*catchment+.273*splice+.628*runnels;
          float damp=clamp(flux*(.687+.42*braid+.21*edgeNoise)+.249*streak,0.,.94);
          float e09Active=wall*exposed;
          float tab=max(abs(h-14.717)-1.228,abs(abs(a-20.49)-1.835)-.116);
          float xi=max(0.,tab);
          float seal=.5*(1.-xi*inversesqrt(xi*xi+.00168));
          d09RailOcclusion=max(d09RailOcclusion,e09Active*seal*1.66);
          float joint=exp(-pow2(seam/.077))*(1.-smoothstep(2.42,2.66,drop));
          vec3 concrete=vec3(.977,1.,1.045);
          concrete*=1.-.644*damp-.263*joint;
          concrete*=mix(vec3(1.),vec3(.939,.783,.701),streak);
          d09Pale*=mix(vec3(1.),concrete,e09Active);
          float bevel=smoothstep(.29,.47,d09Lateral)*smoothstep(.428,.574,d09N.y);
          // At the socket the shallow coping ponds melt every thaw, unlike
          // the fast-draining pitched face. The flared gutter is darkest
          // on either side of its joint and dries out at the slope break.
          float opening=smoothstep(6.5,15.16,a);
          float gutter=bevel*(1.-opening)*smoothstep(-2.3,1.16,a);
          float inlet=exp(-pow2((a-3.06)/3.27))*wall*smoothstep(19.3,21.1,h);
          d09Pale+=vec3(.271,.367,.426)*bevel*smoothstep(13.93,19.93,a);
          d09Pale*=1.-.401*gutter-.275*inlet;
          d09Pale+=vec3(.079,.101,.131)*rise*smoothstep(20.8,28.4,a);
          float drift=exp(-pow2((a-6.96)/1.57));
          float pocket=exp(-pow2((d09Across+10.38)/1.57))*drift;
          float rim=exp(-pow2((high+.44-h)/.341))*bevel;
          float snow=smoothstep(.46,.889,.45*d09Wind+.38*d09Felt+.6*pocket+.213*rim);
          d09Ice=mix(d09Ice,clamp(snow*(.98*pocket+.189*rim)+.175*rise*d09Flake,0.,1.),exposed);
          d09Ice*=1.-.96*gutter;
          float castShade=(1.-smoothstep(1.4,5.46,a))*(1.-smoothstep(25.8,31.7,h));
          d09Pale*=1.-.231*castShade;
          d09Runoff=max(e09Active*damp,.633*gutter);
          d09Trickle=e09Active*streak;
          d09Bleed=e09Active*joint;
          d09Washed=.21*e09Active;
          // Two faded oxide checks on the casting before the inspection
          // frame. Filter their edges in metric units during a distant pan.
          float aa=max(.002,.8*d09CastPx);
          float u=a-17.74+.993*(h-13.197);
          float st=max(abs(h-13.197)-.392,abs(abs(u)-.375)-.225);
          float paint=e09Active*(1.-smoothstep(-aa,aa,st))*smoothstep(.25,.725,braid)*.882;
          d09Pale=mix(d09Pale,d09Pale*vec3(.93,.419,.46),paint);
          // The inboard flared casting is bedded into a dark, folded zinc
          // weathering apron. Its 420 mm folded edge runs from the pressure
          // shoe to the coping; the lower bearing sits over the exchanger.
          if(a<7.72&&h>20.6&&d09P.x<25.24){
            vec3 inletP=d09P-vec3(16.665,32.842,21.231);
            float across=dot(inletP,vec3(.782,.001,-.623));
            float downhill=dot(inletP,vec3(.375,-.799,.469));
            float zinc=smoothstep(.958,.994,dot(d09N,vec3(.490,.605,.628)))*smoothstep(27.72,28.26,h);
            float lip=1.-smoothstep(.332-aa,.508+aa,across);
            // Dry mineral bloom along the raised fold. The recessed side
            // carries a darker film down to the re-entrant corner.
            float foldTrail=1.-smoothstep(.297,2.269,across-.24*smoothstep(4.1,5.4,downhill)+.16*(braid-.5));
            float fleck=.66*wear.b+.34*grime.g;
            float dampFilm=smoothstep(.047,.927,.35*braid+.38*fleck+.19*edgeNoise+.13*smoothstep(3.,5.35,downhill));
            float bead=exp(-pow2((across-.52)/(.027+.52*aa)));
            springCap=zinc*(1.-lip)*(1.-.36*foldTrail);
            d09Pale*=mix(vec3(1.),mix(vec3(.115,.136,.159)*(1.+2.45*foldTrail),vec3(1.044,1.092,1.171),lip)*(1.+.311*(fleck-.5)-.31*bead),zinc);
            d09Ice*=1.-.94*zinc;
            d09Runoff=mix(d09Runoff,.23+.58*dampFilm,zinc);
            // The upper stone is unpainted below the catchment. Wind leaves
            // a thin roll of salt along the crest, not a white blanket.
            float shelf=smoothstep(.952,.98,d09N.y)*smoothstep(27.48,27.7,h)*(1.-smoothstep(28.75,29.,h));
            vec3 shelfP=d09P-vec3(18.644,28.621,23.709);
            float drip=dot(shelfP,vec3(.636,-.058,-.770));
            float crest=1.-smoothstep(.089,.462,drip+.162*(fleck-.5));
            float leePocket=1.-smoothstep(.12,2.31,length(vec2(.75*dot(shelfP,vec3(.754,-.164,.636))-.706,drip-.676)));
            float crust=shelf*max(crest*.36,leePocket*.79)*smoothstep(.39,.755,.58*d09Wind+.42*braid);
            float scupper=smoothstep(1.18,2.61,drip-.88*smoothstep(2.61,5.10,dot(shelfP,vec3(.754,-.164,.636)))+.30*(fleck-.5));
            d09Pale*=1.-shelf*(.175+.167*dampFilm+.581*scupper);
            d09Ice=max(crust*.63,d09Ice*(1.-shelf*.92));
            d09Runoff=max(d09Runoff,shelf*(.16+.42*dampFilm+.31*scupper));
            // The inclined mineral return retains a dry shoulder and a
            // narrow drip line; only the trapped underside loses skylight.
            float bearing=smoothstep(.966,.997,dot(d09N,vec3(-.454,.278,.847)))*smoothstep(27.5,28.1,h);
            d09Pale*=1.+bearing*(.423-.243*smoothstep(4.21,5.32,downhill));
            springSoffit=smoothstep(.97,.992,dot(d09N,vec3(-.617,-.448,.647)))*smoothstep(21.86,22.58,h);
            d09Pale*=1.-.278*springSoffit;
            // Melt crosses the near edge of the beam. A narrow oxide stain
            // follows gravity down the face, fed by the two low points.
            float underLip=28.10-.155*(a+1.03)-h;
            float web=smoothstep(.991,.998,dot(d09N,vec3(-.617,.154,.772)))*
                     smoothstep(-1.27,-.91,a)*(1.-smoothstep(6.28,6.91,a));
            float course=max(0.,underLip);
            float wetEdge=exp(-pow2((course-.353)/(.286+.24*fleck)));
            float runA=exp(-pow2((a-4.73+.17*(edgeNoise-.5))/(.87+.26*course)));
            float oxide=wetEdge*(.192+.596*runA+.213*edgeNoise)*web;
            d09Pale*=1.+web*(.331*inlet+.129*smoothstep(1.39,2.38,course));
            d09Pale*=mix(vec3(1.),vec3(.665,.510,.388),oxide);
            d09Runoff=max(d09Runoff,oxide*.82);
          }

        }
        if(d09P.x>0.&&d09P.z>0.){
          // The closer carriage has a higher continuous edge beam than
          // the rear assembly. Occlude sky only within its real channel.
          float a09Rail=20.14-.828*max(d09Run-14.96,0.);
          d09RailOcclusion=d09Channel*d09Spill*.765*(1.-smoothstep(.27,2.93,d09P.y-a09Rail));
        }
        if(d09P.z>0.&&d09Across>0.){
            // Same cast crown on both sides; the nearer machine's actual
            // rail edge sits at 3.012m, the wider one at 5.63m. A wide
            // maintenance gap admits more indirect sky to the fixed frame.
            float railGap=max(.0,d09Across-(d09P.x>0.?3.012:5.63));
            d09RailOcclusion*=inversesqrt(1.+railGap*railGap/.49);
            float a09Crown=22.135-.776*max(0.,d09Run-12.596);
            float a09Drop=max(0.,a09Crown-d09P.y);
            float a09Band=smoothstep(.23,.68,d09N.y);
            float a09Valley=exp(-pow2((d09Run-16.283)/3.74));
            float a09Heel=smoothstep(26.36,28.85,d09Run);
            float a09Crust=exp(-pow2((d09P.y-6.714)/.518))*a09Heel;
            float a09Ridge=exp(-pow2((d09Run-12.596)/.643));
            float a09Edge=smoothstep(.68,.98,-d09Lateral);
            float a09Stain=a09Ridge*a09Edge*exp(-max(0.,a09Drop-.14)*.46);
            float a09Wind=d09Wind*.34+.46*wear.g+.20*grime.a;
            d09Pale*=1.-(.043+.057*a09Valley)*a09Band-.13*a09Stain;
            d09Pale*=1.-a09Crust*(.15+.29*a09Wind);
            d09Ice*=1.-.77*a09Band*smoothstep(12.12,14.81,d09Run);
        }
        d09WingHeight=.014*d09Ice+.0018*d09Trickle;
        diffuseColor.rgb=min(vec3(.818),diffuseColor.rgb*d09Pale);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.793,.816,.855),d09Ice);
        roughnessFactor=clamp(.806+.14*(grain-.5)+.071*d09Ice-.25*d09Bleed-.105*d09Washed-.17*d09Shoe-.269*d09Runoff,.41,.958);
        metalnessFactor=.49*springCap;
        d09RailOcclusion=max(d09RailOcclusion,.92*springSoffit);
      }
      // The three fluted pistons drain to the second casting's forward lip.
      // A dark heel comes from contact at grade, not from a global dust layer.
      float p09X=abs(f09SRaw.x)-8.94;
      vec3 p09SX=dFdx(f09SRaw),p09SY=dFdy(f09SRaw);
      if(abs(p09X)<2.45 && f09SRaw.z>27.89 && f09SRaw.z<33.43 &&
         f09SRaw.y>=9.99 && f09SRaw.y<14.984 && abs(f09SNormal.y)<.25){
        float p09Cap=1.-step(.0005,distance(vColor.rgb,p09High));
        float p09Base=1.-step(.0005,distance(vColor.rgb,p09Low));
        if(p09Cap+p09Base>.5){
          bool p09Side=abs(f09SNormal.x)>.84;
          float p09Front=smoothstep(.51,.93,normalize(f09SNormal).z*(gl_FrontFacing?1.:-1.));
          float p09Y=f09SRaw.y;
          float p09Drop=max(0.,mix(12.87,14.97,p09Cap)-p09Y);
          float p09Foot=1.-smoothstep(.036,.68,p09Y-10.);
          float p09Prox=${pore?'1.-smoothstep(.005,.047,d09CastPx)':'0.'};
          vec2 p09UV=(p09Side?f09SRaw.zy:f09SRaw.xy)*vec2(.414,.617);
          vec3 p09Pores=vec3(.506,.522,.494);
          if(p09Prox>.0)p09Pores=textureGrad(p09Pore,p09UV,
                  (p09Side?p09SX.zy:p09SX.xy)*vec2(.414,.617),
                  (p09Side?p09SY.zy:p09SY.xy)*vec2(.414,.617)).rgb;
          vec2 p09Local=vec2(p09X,p09Y)+sign(f09SRaw.x)*vec2(4.27,.19);
          float p09Break=f09SNoise(p09Local*vec2(5.34,1.38));
          float p09Trace=.54*p09Break+.46*wear.a;
          float p09Flow=p09X+.067*(p09Break-.5);
          float p09Main=exp(-pow2(p09Flow/(.165+.068*p09Drop)));
          float p09Stems=exp(-pow2((abs(p09Flow)-.88)/(.072+.047*p09Drop)));
          float p09End=exp(-pow2((abs(p09Flow)-1.829)/(.141+.029*p09Drop)));
          float p09Rill=(p09Main*.94+p09Stems*.33+p09End*.59)*p09Front*exp(-.49*p09Drop);
          float p09Drip=(.52+1.18*p09Trace)*p09Rill;
          // 42mm from the backing to the front of the base channels. Analytic
          // occlusion from those folded sections and the small upper rebate.
          if (p09Base>.5){
            float p09Return=abs(abs(p09X)-1.73)-.0635;
            float p09BaseSlot=length(max(vec2(p09Return,abs(p09Y-11.42)-1.38),0.));
            float p09Sill=length(max(vec2(abs(p09X)-1.725,abs(p09Y-10.14)-.08),0.));
            p09Seat=exp(-min(p09BaseSlot,p09Sill)*31.)*.62*p09Front
                      +.46*exp(-p09Drop*7.78);
            float p09Rust=exp(-pow2((abs(p09Flow)-1.73)/.115))*(1.-smoothstep(12.48,12.63,p09Y));
            p09Drip+=p09Front*p09Rust*(.15+.37*p09Trace);
          }else if (p09Front>.92 && abs(p09X)<.82 && p09Prox>0.) {
            // The 17 mm raised metal cuts the diffuse sky solid angle. These
            // are prism distances in the same metre frame as the real letter.
            float X=(f09SRaw.x-sign(f09SRaw.x)*8.94),u=(abs(X)-.338)/.965;
            float v=(p09Y-13.55)/.965,a=abs(u),b=min(v,.994-v);
            float p09D=max(max(a-.277,max(-b,b-.453)),max(a-b-.206,min(.175-a,min(b-.099,b+.049-a))));
            if (X>0.) {
              float h=abs(v-.722);
              float ring=max(max(max(a-.277,h-.272),a+h-.478),min(min(.175-a,.173-h),.321-a-h));
              float tail=max(max(max(u-.277,-u-.209),max(-v,v-.491)),max(u-v-.206,min(.175-u,min(v-.099,v+.049-u))));
              p09D=min(ring,tail);
            }
            float gap=max(0.,p09D*.965);
            p09Seat=.49*(1.-gap*inversesqrt(gap*gap+.000289))*p09Prox;
          }
          float p09Wet=clamp(p09Drip+.53*exp(-p09Drop*4.54)+.31*p09Foot,.0,.97);
          float p09Oxide=clamp(p09Drip*(.36+.68*p09Break)+.21*p09Base*(1.-wear.r),.0,.83);
          vec3 p09Reflect=mix(mix(vec3(1.723,1.638,1.487),vec3(2.219,2.145,2.018),p09Front),vec3(1.24,1.242,1.231),p09Cap);
          p09Reflect*=1.-.343*p09Wet;
          p09Reflect*=mix(vec3(1.),vec3(.882,.611,.425),p09Oxide);
          p09Reflect*=1.+.321*(p09Pores.b-.494)*p09Prox;
          diffuseColor.rgb=min(vec3(.79),diffuseColor.rgb*p09Reflect);
          roughnessFactor=clamp(.81-.328*p09Wet+.076*p09Oxide+
                  .27*(p09Pores.g-.522)*p09Prox+.092*(grain-.5),.395,.948);
          metalnessFactor=0.;
          d09WingHeight=.0051*(p09Pores.r-.506)*p09Prox*(1.-.57*p09Wet);
        }
      }
      if(distance(vColor.rgb,a09Arch)<.001&&f09SRaw.x>7.92&&f09SRaw.z>16.12&&f09SRaw.y>32.15){
        // Four rain paths originate at the actual outlets: the inner
        // transom, centre seal, expansion recess and end of the cap.
        vec3 f=f09SRaw;
        float pier=step(43.237,f.y);
        float mould=f.x-.069*(f.y-43.248)-.135*(f.z-18.305);
        float heel=1.-smoothstep(11.65,11.74,mould);
        float head=mix(43.18,mix(49.817,46.059,heel),pier);
        float drop=max(0.,head-f.y);
        float fresh=exp(-1.82*drop);
        float thread=.69*wear.b+.31*grime.b;
        float path=mix(f.x,mould,pier)+.085*(wear.g-.5);
        float stream=exp(-pow2((path-11.765)/(.119+.04*drop))-.17*drop)
          +.43*exp(-pow2((path-13.289)/(.12+.068*drop))-.22*drop)
          +.94*exp(-pow2((path-15.842)/(.48+.094*drop))-.26*drop)
          +.37*exp(-pow2((path-18.216)/(.171+.032*drop))-.39*drop);
        float film=clamp(stream*(.49+.67*thread)+fresh*(.29+.42*wear.g),0.,1.);
        vec3 archTone=mix(vec3(.934,1.026,1.241),vec3(1.035,1.139,1.303),pier);
        vec3 face=texture2D(map,vMapUv).rgb*vec3(2.104,2.381,2.787);
        face=clamp(face,vec3(.48),vec3(1.33));
        float swept=smoothstep(.75,.916,.45*thread+.55*wear.g);
        vec3 skin=vColor.rgb*archTone*mix(face,vec3(1.),.27);
        skin*=1.+.239*(grain-.5)+.078*(wear.a-.5);
        // The upper arch carries two real open scuppers. Loss of fines
        // cools the wall below them, while the centre joint downslope
        // dries more slowly behind the adjoining gallery drum.
        float wick=exp(-pow2((path-12.486)/(.36+.161*drop))-.49*drop);
        float wick2=exp(-pow2((path-15.841)/(.228+.079*drop))-.38*drop);
        float lee=smoothstep(17.295,18.366,path);
        float brace=exp(-pow2((path-15.24)/(.446+.024*drop))-.168*drop);
        vec3 grainTone=vec3(1.)-.42*wick*vec3(1.07,1.03,.95)-.35*wick2;
        vec3 shadow=mix(grainTone,vec3(1.-.427*brace),pier);
        shadow*=1.-(.373-.254*pier)*lee-.135*exp(-.355*drop);
        float filmEdge=smoothstep(.029,.186,thread-.45)*fresh;
        skin*=vec3(1.)-vec3(.206,.177,.137)*film-.096*swept-.103*filmEdge;
        skin*=shadow*(1.-.15*exp(-max(0.,f.y-32.17)*.926));
        float shelf=step(43.13,f.y)*(1.-step(43.26,f.y));
        float crest=smoothstep(49.19,49.38,f.y);
        float crush=smoothstep(.41,.86,.77*stream+.29*wear.g+.22*grime.g);
        float capN=smoothstep(.567,.851,abs(normalize(f09SNormal).y));
        float frost=clamp((shelf+.31*crest)*(.26+.81*crush)+.15*fresh*crush+
                    .628*capN*crest+.61*exp(-pow2((drop-.034)/.192))*crush,0.,.88);
        // The pitched head sheds wet snow. A strip of ice remains
        // where the concrete meets the inset ledge or standing seam.
        float slope=smoothstep(.087,.59,capN)*crest;
        float edge=exp(-pow2((f.z-16.18)/.196))+.48*stream;
        float ice=smoothstep(.36,.88,edge+.65*(wear.g-.48));
        float line=exp(-abs(f.y-(49.54+.021*(mould-13.3)))*1.09)*pier;
        skin*=1.-.399*line*(1.-slope)*(.53+.78*thread);
        skin=mix(skin,vec3(.421,.394,.336)*mix(face,vec3(1.),.21)*(.73+.56*grain),slope);
        frost=mix(frost*(1.-.93*crest),.139+.615*ice,slope);
        diffuseColor.rgb=mix(skin,vec3(.782,.814,.841),frost);
        d09WingHeight=.0086*frost;
        roughnessFactor=clamp(.814+.156*(grain-.5)-.223*film+.091*frost,.44,.939);
      }
      #include <normal_fragment_begin>
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Centimetres of frost affect the local lobe, not the silhouette.
      vec3 d09Dx=dFdx(-vViewPosition),d09Dy=dFdy(-vViewPosition);
      vec3 d09CrX=cross(d09Dy,normal),d09CrY=cross(normal,d09Dx);
      float d09Det=dot(d09Dx,d09CrX);
      vec3 d09Tilt=(dFdx(d09WingHeight)*d09CrX+dFdy(d09WingHeight)*d09CrY)*sign(d09Det)
                    /max(abs(d09Det),.00000015);
      normal=normalize(normal-d09Tilt*min(1.,.139/max(length(d09Tilt),.0001))*(1.-smoothstep(.12,.53,d09CastPx)));
    `).replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      ${court?COURT_EVAL:""}
      reflectedLight.indirectDiffuse*=1.-.31*d09RailOcclusion-min(.68,p09Seat);
      reflectedLight.indirectSpecular*=1.-.22*d09RailOcclusion-min(.53,.84*p09Seat);
    `);
 };
 part.material=mat;return true;
}
