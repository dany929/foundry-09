// On only the accessible southern archive crowns, separate cured between-sheet
// paste from metre-scale repeated mottling. Do not alter actual narrow grain,
// panel means, warm-vs-cool hue, stock roughness, joint normals or cast shadow.
export const CR19_CURED=`
 if(p.z>0.){
   float dry=(1.-.30*smoothstep(.24,.86,d09Wet))*(1.-smoothstep(.13,.68,d09Frost));
   float uv=abs(d09JointU),vv=abs(d09JointV);
   float below=smoothstep(.44,1.31,d09Drop)*smoothstep(.21,.70,d09Toe);
   // Protection is at actual poured seam datums, not artificial tile edges.
   // Focus on broad useful stamped face; leave the butt/bridge behind the drums.
   float corners=smoothstep(.055,.24,uv)*smoothstep(.052,.20,vv);
   float lo=smoothstep(-9.15,-6.7,d09U)*(1.-smoothstep(10.85,14.73,d09U));
   float cal=below*corners*lo*dry*mix(.61,.94,step(0.,p.x));
   if(cal>.001){
     vec2 xy=coord/2.5+phase+.46*vec2(n19Field(coord*.094+seed),n19Field(coord*.109+seed+7.3));
     mat2 rot=mat2(.8,.6,-.6,.8);float blend=smoothstep(.18,.83,n19Field(coord*.23+seed*.71));
     // 2.5 m/1024 at mip 7.10: integrate ~0.34 m of physical surface, not
     // 0.20 screen pixels. The difference to the original sample retains the
     // actual grain, narrow pinholes and high-frequency colour across mips.
     float low=mix(textureLod(n19Gen,vec3(xy,0.),7.10).r,
           textureLod(n19Gen,vec3(rot*xy+.371,0.),7.10).r,blend);
     float lowF=clamp((low-.5)/2.4,-.19,.20);
     signal-=cal*(3.18*lowF+.457*(batch-.5)+.219*(flow-.5)+.13*(streak-.5)+.106*(dryPaint-.5));
     // Measured lit west fine-scale contrast was already at the target
     // before calming broad paste. Recover the genuine narrow donor pigment
     // around its own metre-anchored filtered average, not a generic noise.
     // East remains exactly E2; its fine scale was already higher than owner.
     if(p.x<0.){
       // The target isn't sharp sand at 2mm. Restore only the measured
       // eight-to-twenty-five-centimetre photographic band of the *same*
       // pigment and original shutter print. This remains finite and matte
       // when inspected at arm's length.
       float detail=mix(textureLod(n19Gen,vec3(xy,0.),5.02).r,
               textureLod(n19Gen,vec3(rot*xy+.371,0.),5.02).r,blend);
       float kPhoto=(detail-low)/2.4;
       vec2 key=vec2(d09Column,d09Lift+21.);
       float j=floor(4.*n19Hash(key+vec2(7.73*(wingID+2.),13.1)));
       float flip=step(.5,n19Hash(key+vec2(3.8,5.11*(wingID+2.))));
       float sb=d09Lift<.5?v09Drip.y:(d09Lift<1.5?d09Lower:(d09Lift<2.5?d09Mid:d09UpperLift));
       float st=d09Lift<.5?d09Lower:(d09Lift<1.5?d09Mid:(d09Lift<2.5?d09UpperLift:v09Drip.x));
       vec2 local=clamp(vec2(d09XIn,(p.y-sb)/max(.25,st-sb)),0.,1.);
       local.x=mix(local.x,1.-local.x,flip);local.y=1.-local.y;
       vec2 prm=(vec2(mod(j,2.),floor(j*.5))+.025+.95*local)*.5;
       // Genuine cropped donor averaged at ~0.09 and ~0.31m assuming the
       // actual 2.714m form face, not screen sharpened detail.
       float kForm=textureLod(n19Gen,vec3(prm,1.),4.2).r-textureLod(n19Gen,vec3(prm,1.),5.99).r;
       signal+=cal*(5.45*kPhoto+1.44*donorMix*kForm);
     }
     macroWeight*=1.-.71*cal;
     // Exact mean of each registered donor quadrant, including gutter. Keep
     // its characteristic cured colour; attenuate only the texture around it.
     float panel=floor(4.*n19Hash(vec2(d09Column,d09Lift+21.)+vec2(7.73*(wingID+2.),13.1)));
     float sheetMean=panel<.5?-.10283881:panel<1.5?.0907855:panel<2.5?-.02138829:.01405822;
     // Five mould boards share one 13.57m cast. They leave different form
     // prints, but they did not magically pour five different cement mixes.
     // Retain modest contact/oil-tooled and actual precast bulk-lift
     // differences rather than repeating donor's full DC bias per board.
     // This is diffuse ONLY: don't alter roughness, height or warm/cool hue.
     float within=formDonor.x-sheetMean;
     float keepMean=mix(.50,.235,step(0.,p.x));
     float keepPrint=mix(.49,.30,step(0.,p.x));
     signal-=cal*1.55*donorMix*((1.-keepMean)*sheetMean+(1.-keepPrint)*within);
   }
 }`;
