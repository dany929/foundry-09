import {flue,tankElbow} from './plant-mounts.js';
// Foundry 09 / evening. Only the condensing vapour: no sprite cards, fill
// lights, global haze, network asset, new geometry or independent time source.
// Targets are the rims of already-modeled outlets, in authored world metres.
export const steamSources=Object.freeze([
  // x, y, z, max rise, bend, base radius, density per meter, source variation
  [...flue, 26.5, 13.94, .157, .160,  .93], // west checkpoint flue
  [-102.22,10.258,-27.67, 34.2, 14.54, .226, .293, -.52], // west service roof, first heat exchanger
  [84.03,  9.158, -21.73, 33.4,  9.60, .230, .167, 1.93], // east service roof vent
  [89.195, 8.458,  -9.89, 29.6,  8.46, .187, .158, 2.64], // adjoining maintenance shed
  [...tankElbow, 20.6,  8.96, .161, .129, 3.91], // heat storage outlet elbow
].map(Object.freeze));

function real(n) {return Number.isInteger(n) ? n+'.0' : String(n);}
const args=s=>`vec3(${s.slice(0,3).map(real)}),vec4(${s.slice(3,7).map(real)}),${real(s[7])}`;

// The parent ray-marches the *combined* droplet + snow medium in front of each
// actual opaque depth. Extinction, building and cloud shadows therefore use
// the same integration, and silhouettes remain crisp rather than stencil masks.
export const SUNSET_STEAM_GLSL=`
const vec2 sb09Wind=vec2(-.932,-.362);
const vec2 sb09Cross=vec2(.362,-.932);
float sb09Plume(vec3 w,vec3 mouth,vec4 source,float seed,float stepLen){
  vec3 q=w-mouth;
  float h=q.y;
  if(h<=.01||h>=source.x)return 0.;
  // Wider relief mouths feed a higher-volume plume. Hot vapour close to
  // the lip stays transparent; ice nuclei condense in the entrained air.
  float supply=smoothstep(.161,.212,source.z);
  float wet=supply*smoothstep(1.8,10.,h);
  float width=4.10+(.46+.77*supply)*h;
  float displacement=source.y*h/source.x;
  if(abs(q.z)>displacement*.40+width||abs(q.x)>displacement+width)return 0.;
  float t=h/source.x;
  float bend=source.y*t*(.24+.76*t);
  float gust=sin(cClock*.31+seed-h*.151);
  float helical=sin(cClock*.52+.7*seed-h*.76);
  vec2 reach=q.xz-sb09Wind*(bend+gust*t*.74)-sb09Cross*((helical*.48+gust*.65)*sqrt(t));
  vec2 ac=vec2(dot(reach,sb09Wind),dot(reach,sb09Cross));
  // The hot jet is initially almost invisible. It picks up moisture, slows
  // and entrains surrounding air; the full plume widens as it becomes patchy.
  float r=source.z+mix(.148,.117,step(0.,seed))*h+.00082*h*h
          +.132*wet*max(0.,h-2.);
  // Coherent displacement with height; no camera-facing extrusion.
  ac.y-=.085*r*helical*wet;
  float stagger=r*(1.+.32*t);
  vec2 rh=vec2(stagger*stagger,r*r);
  float pre=.065*stepLen*stepLen;
  vec2 convolved=rh+vec2(pre);
  float rr=dot(ac*ac,1./convolved);
  if(rr>13.4)return 0.;
  // Age is a monotone flight-time approximation. Adding clock as a positive
  // translation would make dense knots fall back toward the outlet.
  float age=h*(.42+.0095*h);
  float freq=mix(.089,.052,wet);
  vec3 coords=vec3(ac.x*freq,(age-cClock)*.061,ac.y*freq*1.09)+vec3(.463,.17,.291)*seed;
  coords+=vec3(-age*.009+cClock*.0042,ac.x*.009,.004*age-cClock*.0027);
  coords.xz=mat2(.901,.434,-.434,.901)*coords.xz;
  vec2 eddy=textureLod(cAerosol,coords,0.).rg;
  // Lateral first-order roll in the rising shear layer. Resolve broad
  // droplets and fine filaments in the same advected parcel frame.
  // The lifting plume periodically entrains cold air. A second, coarser
  // parcel field controls the thermal puffs; its smoothly sheared phase
  // prevents a cyclic stack of identical rings on long static views.
  vec2 breath=textureLod(cAerosol,vec3(ac.x*.011+seed*.71+cClock*.0024,
                  (age-cClock)*.048,ac.y*.016-.35*seed),0.).rg-.5;
  vec2 swirl=eddy-.5;
  vec2 cell=ac+r*((.21+.58*wet)*vec2(swirl.y+swirl.x*.23,-swirl.x+swirl.y*.18)
                 +wet*.71*breath);
  rr=dot(cell*cell,1./convolved);
  if(rr>5.7)return 0.;
  vec2 fine=textureLod(cAerosol,coords*2.63+vec3(.14,.38,.52),0.).rg;
  float tuft=.46*eddy.r+.29*eddy.g+.18*fine.r+.07*fine.g;
  float clear=1.-smoothstep(.51,.986,t);
  float detailGain=1.-smoothstep(.9,3.4,stepLen);
  float roll=smoothstep(.359,.653,tuft+wet*(.32*breath.x+.23*breath.y));
  float lump=mix(.63,.057+1.89*roll,.76+.24*detailGain);
  // The broad weak lobe models entrainment at the boundary, rather than a
  // hard core with a truncated alpha card. Radius broadening conserves mass.
  float section=(.85*exp(-.91*rr)+.15*exp(-.42*rr)*(1.-smoothstep(4.2,5.7,rr)));
  float condense=smoothstep(.023,.69+.28*supply,h)*(1.08+.06*wet);
  float dilute=1./(1.+.035*h+.0068*h*h);
  return source.w*section*sqrt((rh.x*rh.y)/(convolved.x*convolved.y))*
         condense*clear*dilute*lump;
}
// Integrate only the short intervals which cut an actual thermal column.
// The second value is the first moment along the ray. It keeps hard-surface
// occlusion attached to the vapour, not to the centre of a broad air bin.
vec2 sb09Segment(vec3 p,vec3 lip,vec4 src,float seed,float stepLen,vec3 ray){
  vec3 d=p-lip;
  float halfStep=.5*stepLen;
  if(d.y+halfStep<.01||d.y-halfStep>=src.x)return vec2(0.);
  float h=clamp(d.y+abs(ray.y)*halfStep,0.,src.x);
  // Conservative conical skip for the whole subinterval, including
  // advective swing, the widest filter footprint and oblique rays.
  float margin=4.10+(.46+.77*smoothstep(.161,.212,src.z))*h+halfStep;
  float shift=src.y*h/src.x;
  if(abs(d.z)>.40*shift+margin||abs(d.x)>shift+margin)return vec2(0.);
  // The first metres of a jet subtend less than a conventional air
  // step. Resolve them where necessary, without marching the open sky.
  // Paired quadrature points coalesce continuously; an abrupt tap
  // change at a given height would make a horizontal line during flight.
  float split=1.-smoothstep(4.4,8.2,d.y-abs(ray.y)*halfStep);
  int bins=cSteps<30?2:3;
  float stride=stepLen/float(bins);
  bool doubled=split>0.;
  if(doubled)bins*=2;
  float dx=stride*sqrt(1.-.75*split*split);
  vec2 pq=vec2(0.);
  for(int i=0;i<6;i++){
    if(i>=bins)break;
    int j=doubled?i/2:i;
    float tap=doubled?((i&1)==0?-.25:.25)*split:0.;
    float offset=(float(j)+.5+tap)*stride-halfStep;
    float density=sb09Plume(p+ray*offset,lip,src,seed,dx);
    pq+=density*vec2(1.,offset);
  }
  return pq/float(bins);
}
vec2 sunsetSteam(vec3 p,float stepLen,vec3 ray){
  // Survey bounds of all five plumes, including the full 22-step
  // compact interval footprint. This rejects the busy approach lanes.
  if(p.z>26.||p.z< -77.||p.x>119.||p.y+.5*stepLen<6.30||p.y-.5*stepLen>44.5)return vec2(0.);
  if(p.x < -53.)
    return sb09Segment(p,${args(steamSources[0])},stepLen,ray)
          +sb09Segment(p,${args(steamSources[1])},stepLen,ray);
  if(p.x > 32.)
    return sb09Segment(p,${args(steamSources[2])},stepLen,ray)
          +sb09Segment(p,${args(steamSources[3])},stepLen,ray)
          +sb09Segment(p,${args(steamSources[4])},stepLen,ray);
  return vec2(0.);
}
`;
