import {CR19_FILTER,CR19_MASS,CR19_COLOUR} from './crown-runoff-d1.js';
// Full-scale drum formwork. All dimensions and distances are in metres.
// The U coordinate is the local arclength around each archive cylinder.
// Snow cross-section exposed above the 760 mm bevel. The buried returns
// do not contribute to the area of water available to the facade.
export function shoulderSnow(row,y){
  let sum=0;
  for(let i=1;i<row.length;i++){
    const [a,b]=row[i-1],[c,d]=row[i],r=10.976;
    const e=b-y+Math.max(0,a-r),f=d-y+Math.max(0,c-r);
    if(e<=0&&f<=0)continue;
    const area=e*f<0?Math.max(e,f)**2/Math.abs(e-f):e+f;
    sum+=Math.abs(c-a)*.5*area;
  }
  return Math.min(1,sum/.073);
}
// Integrate four rim samples per wall segment into a continuous scalar
// field on the formwork. The wet footprint widens at a falling drip edge.
// The compact path has only a thin, continuous strip of snow on its cap.
export function seatDrips(output,line,count,high,low){
  const read=k=>line.length ? line[Math.max(0,Math.min(line.length-1,k))] : .13;
  const retained=i=>(read(i-2)+2*read(i-1)+3*read(i)+2*read(i+1)+read(i+2))/9;
  const col=j=>{
    const k=j*4,l=retained(k-4),m=retained(k),r=retained(k+4);
    return [high,low,.18*l+.64*m+.18*r,Math.max(0.,l-m,.52*(r-m))];
  };
  let a=col(0);
  for(let j=1;j<=count;j++){
    const b=col(j);
    output.push(...a,...b,...b,...a);
    a=b;
  }
}
export const DRUM_FILTER=`
    ${CR19_FILTER}
    varying vec4 v09Drip;
    // Exact 1D pixel integral: constant line energy at any zoom.
    float drumCoverage(float offset,float width,float footprint){
      float pix=max(.0002,footprint),h=.5*width,r=.5*pix;
      return max(0.,min(offset+h,r)-max(offset-h,-r))/pix;
    }
    // Joints at the foundations of the coping. The first two drain directly
    // above the public façade, the second pair towards the service yards.
    float drumLiner(float idx,float fracX,float lift,float wing,float blend){
      vec2 key=vec2(idx+2.43*wing,4.82*lift+11.76);
      float current=hdHash(key);
      current=mix(current,hdHash(key-vec2(1.,0.)),.5*(1.-smoothstep(0.,blend,fracX)));
      return mix(current,hdHash(key+vec2(1.,0.)),.5*smoothstep(1.-blend,1.,fracX));
    }
    float drumStation(float a,float b,float c,float d,vec3 pos){
      vec2 p=mix(vec2(c,d),vec2(a,b),step(0.,pos.z));
      return mix(p.x,p.y,step(0.,pos.x));
    }
    // Short runoff derives from breaks in the coping; a wide salt halo remains
    // after evaporation. Narrow wet lines dry before the next horizontal course.
    vec3 drumDrain(float s,float drop,float seed,vec3 pos,float px){
      float s0=drumStation(10.53,3.34,5.16,12.35,pos);
      float s1=drumStation(5.05,8.79,7.66,14.40,pos);
      float s2=drumStation(7.87,4.12,13.96,2.04,pos);
      float s3=drumStation(-2.12,-3.32,-4.14,1.26,pos);
      float turbulence=.036*(hdNoise(vec2(s*1.72+seed,drop*2.76))-.5);
      float a=s+turbulence;
      float streak0=hdBell((a-s0-.03*drop)/(.33+.106*drop));
      float streak1=hdBell((a-s1+.045*drop)/(.43+.089*drop));
      float streak2=hdBell((a-s2-.018*drop)/(.193+.021*drop));
      float band=hdNoise(vec2(5.78*s+5.15*seed,drop*.64))-.5;
      // The longest streaks are more concentrated along their upwind edge.
      float mott=1.+band*(1.-smoothstep(.080,.211,px))*.83;
      float run=clamp(streak0*exp(-.302*drop)*1.74+streak1*exp(-.634*drop)*1.28+
                      streak2*exp(-1.465*drop)*1.19,0.,1.38);
      float wet=clamp(run*mott,0.,1.);
      float rust=clamp((streak1*.72+streak2*.21)*exp(-.44*drop)*mott,0.,1.);
      float sealed=hdBell((a-s3)/(.157+.075*drop))*exp(-.235*drop);
      return vec3(wet,rust,sealed);
    }
`;
export const DRUM_CAST=`
    float d09U=arc,d09Y=dp.y;
    float d09Drop=max(0.,v09Drip.x-d09Y),d09Toe=max(.0,d09Y-v09Drip.y);
    float d09PxU=max(.0001,fwidth(d09U)),d09PxY=max(.0001,fwidth(d09Y));
    float d09V0=drumStation(-2.12,-3.32,-4.14,1.26,dp);
    float d09JointU=mod(d09U-d09V0+6.785,13.57)-6.785;
    // Different storey heights on the two exposed shells; always level.
    float d09Mid=drumStation(43.007,43.543,43.215,43.215,dp);
    float d09Lower=drumStation(41.031,41.782,41.405,41.405,dp);
    float d09UpperLift=drumStation(45.247,45.851,45.455,45.455,dp);
    float d09JointV=d09Y-(d09Y<d09Mid-.887?d09Lower:
                   (d09Y<d09Mid+1.117?d09Mid:d09UpperLift));
    float d09V=drumCoverage(d09JointU,.035,d09PxU);
    float d09H=drumCoverage(d09JointV,.029,d09PxY);
    float d09Mould=drumCoverage(mod(d09JointU+1.357,2.714)-1.357,.0118,d09PxU);
    float d09Seam=max(d09V,d09H);
    float d09Lip=drumCoverage(d09JointV+.049,.032,d09PxY);
    float d09Edge=drumCoverage(d09JointU-.062,.043,d09PxU);
    float d09Clamp=drumCoverage(d09JointU,.208,d09PxU)*drumCoverage(d09JointV,.179,d09PxY);
    float d09Cavity=drumCoverage(d09JointU,.109,d09PxU)*drumCoverage(d09JointV,.086,d09PxY);
    vec3 d09Drain=drumDrain(d09U,d09Drop,wingID,dp,d09PxU);
    float d09Drip=hdBell((d09JointU+.041)/(.109+.073*abs(d09JointV)))*exp(-2.*abs(d09JointV));
    float d09Body=hdNoise(vec2(d09U*.231+wingID*1.52,d09Y*.409)+vec2(4.41,.72));
    float d09Mineral=clamp(.47+.73*(normalCast.g-.98)+.245*(d09Body-.5),.0,.86);
    // True runoff from the pitched coping. A broad drift feeds the
    // wet edge; most narrow tracks disappear by the first form joint.
    float d09Upper=exp(-.91*d09Drop);
    float d09Mass=clamp(v09Drip.z*1.46,0.,1.), d09Thaw=clamp(v09Drip.w*2.16,0.,1.);
    ${CR19_MASS}
    float d09Quiet=1.-smoothstep(.084,.35,d09PxU);
    float d09Thread=mix(.5,hdNoise(vec2(d09U*6.38+wingID,d09Drop*.72)),d09Quiet);
    float d09Head=(.15*d09Mass+.48*d09Thaw)*d09Upper*(.56+1.02*d09Thread);
    float d09Seal=exp(-max(0.,d09Toe-.021)*2.66)*(.72+.45*d09Thread);
    float d09CapLine=hdBell((d09Drop-.087)/.273)*(.24+.37*d09Body+.46*d09Mass);
    float d09Wet=clamp(.84*d09Drain.x+.18*d09Drain.z+.195*d09Drip+.11*d09CapLine+
                      .53*d09Head+.42*d09Seal,0.,1.);
    // The short cold return above the east mullion sits in a mineral
    // bloom. Water slips down either edge, not over its frozen centre.
    float d09West=(1.-step(0.,dp.x))*step(0.,dp.z);
    float d09Spine=hdNoise(vec2(d09U*1.74+wingID,d09Drop*.82));
    float d09EdgeBreak=(d09Thread-.5)*.27+(d09Spine-.5)*.33;
    float d09ColdX=d09EdgeBreak+d09U-drumStation(-.55,5.82,14.34,1.85,dp)-.061*d09Drop;
    float d09Cold=exp(-pow2(d09ColdX/(1.13+.157*d09Drop))-.18*d09Drop);
    float d09East=step(0.,dp.x)*step(0.,dp.z);
    float d09Shade=clamp(.44+.21*d09Mineral+.63*d09Mass+.283*d09Thread+.24*d09Spine,0.,1.15);
    float d09Ice=d09Cold*mix(.43,1.21,d09East)*d09Shade*(1.-smoothstep(2.58,4.11,d09Drop));
    float d09Curtain=hdBell((d09U-8.73+d09EdgeBreak)/1.94)*d09Mass*d09West;
    d09Curtain*=smoothstep(.27,.98,d09Drop)*(1.-smoothstep(1.85,3.7,d09Drop));
    float d09Fan=hdBell((d09U-(6.75-.17*d09Drop)+d09EdgeBreak)/1.68)*d09East;
    float d09Flank=hdBell((d09U+2.44+d09EdgeBreak)/1.36)*d09East;
    d09Ice+=.48*d09Curtain+.28*d09Flank*exp(-.32*d09Drop)+.237*d09Fan;
    d09Ice=clamp(d09Ice,0.,1.11);
    float d09Shield=smoothstep(.64,1.01,d09Body)*d09Upper*(.21+.81*d09Mass);
    float d09Chalk=clamp(.09*d09CapLine+.046*d09Drain.z+.13*d09Shield,0.,.36);
    float d09Salt=(.56+.54*d09Mineral)*drumCoverage(d09JointV+.039,.044+.023*d09Body,d09PxY)
                      *smoothstep(.51,.81,hdNoise(vec2(d09U*.47+wingID,d09Y*.62)));
    // A smooth film is bordered by a granular mineral fringe. It
    // retains the grain of the original pour, even where frozen.
    float d09Branch=clamp(.87+.94*d09EdgeBreak+.324*(d09Mineral-.5),.51,1.29);
    float d09Frost=clamp(.946*d09Ice*d09Branch+.76*d09Salt+.41*d09Shield,0.,.938);
    d09Wet=max(d09Wet,.67*cr19Trace);
    d09Wet*=1.-.92*d09Frost;
    // Surveyed discharge points on the casing. A short mineral fan
    // builds above each blocked joint; a second streak wets the
    // glazing head where the collected fines finally leave the wall.
    float d09Port=d09JointU+1.49;
    float d09PortY=d09Y-d09Mid;
    float d09Bleed=hdBell((d09Port+.046*(d09Thread-.5))/(.18+.182*hdBell((d09PortY-.078)/.403)))*
                   hdBell((d09PortY-.145)/.574);
    float d09Deposit=hdBell((d09Port-.051*(d09Spine-.5))/(.309+.118*d09West))*
        hdBell((d09PortY-.033)/(.667+.147*d09West))*(.75+.38*d09Thread+.17*d09Body);
    float d09PortCover=drumCoverage(d09Port,.109,d09PxU)*drumCoverage(d09PortY-.035,.118,d09PxY);
    float d09Yaw=(d09U-drumStation(.78,-1.03,-9.66,12.34,dp));
    float d09ToeRun=hdBell(d09Yaw/(.55+.23*d09Toe))*hdBell((d09Toe-.45)/.47);
    float d09Under=hdBell((d09U-drumStation(10.54,9.26,14.29,9.87,dp))/.46)*hdBell((d09Toe-.77)/.75);
    float d09Rust=clamp((d09ToeRun+d09Under)*(.543+.83*d09Thread),0.,1.);
    d09Wet=clamp(d09Wet+.39*d09Rust+.56*d09Bleed,0.,1.);
    // The broad tracking scan includes shadows around the old
    // form-ties. Their large-radius penumbra is not a diffuse stain.
    vec3 d09Wash=max(sampledDiffuseColor.rgb,vec3(.12));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.866)/d09Wash,.77);
    float d09ColdSlot=d09East*(1.-smoothstep(-11.45,-9.87,d09U));
    diffuseColor.rgb*=1.-.29*d09ColdSlot*(.44+.59*exp(-.36*d09Drop));
    float d09Age=1.012+.092*(d09Body-.5)+.053*(hdMicro.b-.5)*hdNear;
    diffuseColor.rgb*=d09Age*(1.-.47*d09Wet-.053*d09Mould);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.875,.596,.435),.48*d09Drain.y);
    diffuseColor.rgb*=1.-.087*d09Seal;
    diffuseColor.rgb*=1.-d09Deposit*(.25+.232*d09West);
    // The leeward shell has a short protected return just below its lip.
    diffuseColor.rgb*=1.+d09West*(.023+.13*d09Mass*exp(-.67*d09Drop));

    diffuseColor.rgb*=mix(vec3(1.),vec3(.89,.676,.455),.71*d09Rust);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.091,1.058,.983)+vec3(.062,.061,.057),d09Chalk);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.836,.847,.854)*(.91+.091*d09Body+.101*d09Mineral)*(1.+.23*(hdMicro.b-.5)*hdNear),d09Frost);
    ${CR19_COLOUR}
    diffuseColor.rgb*=1.-.67*d09Seam-.18*d09Clamp+.113*d09Lip+.051*d09Edge;
    diffuseColor.rgb*=1.-.67*max(d09Cavity,d09PortCover);
    float hdKey=smoothstep(.07,.61,dot(dn,normalize(vec3(.555,.656,.512))));
    diffuseColor.rgb*=mix(vec3(.975,.985,.982),vec3(.995,1.056,1.096),hdKey);
    // Thin films partially fill pores. Keep millimetre relief in
    // close views but attenuate the normal before it becomes subpixel.
    hdH=(hdMicro.r-.5)*(.0058+.0031*hdBoost)*hdDetail*(1.-.68*d09Wet)+
        (.0021*d09Lip-.0049*d09Seam-.0073*max(d09Cavity,d09PortCover)-.0018*d09Mould+
         .0018*d09Salt+.0041*d09Frost-.00061*d09Wet)*hdNear;
    newR=clamp(.834-.534*d09Wet+.139*(hdMicro.g-.5)*hdDetail+.059*d09Chalk+
               .103*d09Seam-.489*d09Frost+.061*d09Salt,.293,.96);
    // Same formwork datums as the cut joints above. Separate lifts record
    // different days of curing; every five cassette widths is an actual
    // structural construction seam. Board width and row remain world metres.
    const float d09PanelPitch=2.714;
    float d09FX=(d09U-d09V0)/d09PanelPitch;
    float d09Column=floor(d09FX);
    float d09XIn=fract(d09FX);
    float d09Lift=step(d09Lower,d09Y)+step(d09Mid,d09Y)+step(d09UpperLift,d09Y);
    float d09BlendX=min(.46,max(.016,.55*d09PxU/d09PanelPitch));
    float d09BlendY=min(.42,max(.025,.61*d09PxY));
    float d09NearSeam=abs(d09JointV);
    float d09Board=drumLiner(d09Column,d09XIn,d09Lift,wingID,d09BlendX);
    if(d09NearSeam<d09BlendY){
      float d09OtherLift=d09Lift+1.-2.*step(0.,d09JointV);
      d09Board=mix(d09Board,drumLiner(d09Column,d09XIn,d09OtherLift,wingID,d09BlendX),
          .5*(1.-smoothstep(.0,d09BlendY,d09NearSeam)));
    }
    float d09ContinuousLift=smoothstep(d09Lower-d09BlendY,d09Lower+d09BlendY,d09Y)+
      smoothstep(d09Mid-d09BlendY,d09Mid+d09BlendY,d09Y)+
      smoothstep(d09UpperLift-d09BlendY,d09UpperLift+d09BlendY,d09Y);
    float d09TargetLift=d09Lift<1.?d09Lower:(d09Lift<2.?d09Mid:d09UpperLift);
    // Faded lift witness along existing joins. The modest under-line is
    // curing/albedo, not cast shadow or a decal. Preserve real runoff.
    float d09UnderLift=1.-smoothstep(.13,.51+.14*d09Body,abs(d09JointV));
    float d09LiftTone=.068*(d09ContinuousLift-1.48)/1.52+
                      .118*(d09Board-.5)+.048*(d09Body-.5);
    float d09Footprint=1.-smoothstep(.53,1.11,max(d09PxU,d09PxY));
    float d09Field=(1.-smoothstep(.17,.37,abs(dn.y)))*d09Footprint*
        smoothstep(.04,.39,d09Drop)*smoothstep(.08,.36,d09Toe)*
        (1.-.76*d09Frost)*(1.-.76*d09Wet);
    // Recessed grout plugs close the form-tie points about 0.43m below
    // the active lift line. Their patch surrounds are wider, nearly flush.
    // The true 54mm circular seat vanishes with the footprint, not a blinking dot.
    vec2 d09TiePos=vec2((d09XIn-.50)*d09PanelPitch,d09Y-d09TargetLift+.43);
    float d09TieDist=length(d09TiePos);
    float d09TieFoot=max(d09PxU,d09PxY);
    float d09Resolved=1.-smoothstep(.087,.282,d09TieFoot);
    float d09Seat=(1.-smoothstep(.027-.42*d09TieFoot,.027+.48*d09TieFoot,d09TieDist))*
        min(1.,.054/max(.014,d09TieFoot))*d09Resolved;
    float d09Patch=(1.-smoothstep(.043,.106+.26*d09TieFoot,d09TieDist))*
        min(1.,.172/max(.038,d09TieFoot))*d09Resolved;
    float d09Repair=mix(.28,.83,d09Board);
    float d09CureLine=.063*d09UnderLift*(.66+.34*d09Board);
    diffuseColor.rgb*=1.+d09Field*(d09LiftTone-d09CureLine-.26*d09Seat+
        (.068+.086*d09Repair)*max(0.,d09Patch-d09Seat));
    newR=clamp(newR+d09Field*(.091*(d09Board-.5)+.07*d09Patch-.048*d09UnderLift),.293,.967);
    hdH+=d09Field*hdNear*(.00072*d09Patch-.0031*d09Seat-.00046*d09UnderLift);
    metal=0.;
`;
