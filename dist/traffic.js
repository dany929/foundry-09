/*
 * Moving scale cues. World units are metres. Representation is deliberately
 * modest: all of one type share a mesh; only instance matrices move. None of
 * these transforms enter the cached architectural shadow map.
 */
import { SUNSET_CLOUD_GLSL } from './sunset-clouds.js';
import { belt } from './environment.js';
import {BRIDGE_FRAME_GLSL} from './bridge-registration.js';
import {APRON_RIM_GLSL} from './apron-rim.js';
import {preparePath,stepShift,outfitLegs,bend} from './snow-gait.js';

const tau = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const dist = (p,q) => Math.hypot(q[0]-p[0], q[1]-p[1]);
const mix = (a,b,t) => [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];

// Round the survey polyline only near its corners. General splines between
// the widely-spaced control points would push the long straights off the road.
function trafficLane(sign) {
  const path = dist(belt[0],belt.at(-1)) < .01 ? belt.slice(0,-1) : belt.slice();
  if (sign < 0) path.reverse();
  const n=path.length, line=[];
  path.forEach((b,i)=>{
    const a=path[(i+n-1)%n], c=path[(i+1)%n];
    const r=Math.min(4.8,.43*dist(a,b),.43*dist(b,c));
    const p=mix(b,a,r/dist(a,b)),q=mix(b,c,r/dist(b,c));
    for(let k=0;k<=24;k++){
      const t=k/24;
      line.push(mix(mix(p,b,t),mix(b,q,t),t));
    }
  });
  const centre = line.map((p,i)=>{
    const prev=line[(i+line.length-1)%line.length],next=line[(i+1)%line.length];
    const s=1.46/dist(prev,next);
    return [p[0]-(next[1]-prev[1])*s,p[1]+(next[0]-prev[0])*s];
  });
  centre.push(centre[0]);
  const length=[0];
  for(let i=1;i<centre.length;i++)length.push(length.at(-1)+dist(centre[i-1],centre[i]));
  const circumference=length.at(-1);
  function at(s,out) {
    s=(s%circumference+circumference)%circumference;
    let a=0,b=length.length-1;
    while(b>a+1){const k=(a+b)>>1; if(length[k]<s)a=k;else b=k;}
    const t=(s-length[a])/(length[b]-length[a]);
    out.x=centre[a][0]+(centre[b][0]-centre[a][0])*t;
    out.z=centre[a][1]+(centre[b][1]-centre[a][1])*t;
    return out;
  }
  function nearest(x,z) {
    const p={};let best=Infinity, index=0;
    for(let s=0;s<circumference;s+=.5){
      at(s,p); const d=(p.x-x)**2+(p.z-z)**2;
      if(d<best){index=s; best=d;}
    }
    return index;
  }
  return {at,nearest,circumference};
}

// Simple, reusable lofts, cut edges and turned parts; modelled directly in
// local metres, looking along +Z. A single geometry per moving component.
function kit(T,style="truck") {
  const paintIDs=[],smoothAt=[];
  const points=[], colors=[], palette=new Map();
  const tint=(c)=>{ if(!palette.has(c))palette.set(c,new T.Color(c));return palette.get(c); };
  function tri(a,b,c,paint,shade=1) {
    points.push(...a,...b,...c); paintIDs.push(paint,paint,paint);
    const {r,g,b:blue}=tint(paint);
    for(let i=0;i<3;i++)colors.push(shade*r,shade*g,shade*blue);
  }
  const quad=(a,b,c,d,k,sh)=>{tri(a,b,c,k,sh);tri(c,d,a,k,sh);};
  function shell(rings,c) {
    const lower=rings[0],upper=rings.at(-1),n=lower.length;
    for(let k=0;k<n;k++){
      const j=(k+1)%n;
      for(let h=1;h<rings.length;h++)
        quad(rings[h-1][k],rings[h][k],rings[h][j],rings[h-1][j],c);
      if(k>0&&k<n-1){tri(lower[0],lower[k],lower[j],c,.62);tri(upper[0],upper[j],upper[k],c);}
    }
  }
  function profile(x,z,levels,c){
    shell(levels.map(([y,w,d,cut=.03,shift=0,side=0])=>{
      const a=w/2,b=d/2,k=Math.min(cut,w*.46,d*.46);
      const shape=k>0?[[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]]:[[-a,-b],[a,-b],[a,b],[-a,b]];
      return shape.map(([u,v])=>[x+u+side,y,z+v+shift]);
    }),c);
  }
  function box(x,y,z,w,h,d,c,cut=0) {
    profile(x,z,[[y-h*.5,w,d,cut],[y+h*.5,w,d,cut]],c);
  }
  function roller(x,y,z,w,r,c,n=12) {
    const ring=(u)=>Array.from({length:n},(_,i)=>[u,y+r*Math.cos(i*tau/n),z+r*Math.sin(i*tau/n)]);
    const a=ring(x-w*.5),b=ring(x+w*.5);
    for(let k=0;k<n;k++){
      const j=(k+1)%n;
      quad(a[k],a[j],b[j],b[k],c,.92);
      if(k>0&&k<n-1){tri(a[0],a[j],a[k],c);tri(b[0],b[k],b[j],c);}
    }
  }
  // Soft lofts for insulated clothing. Normals are shared along the ring,
  // while hard hardware and piping deliberately keep their own edges.
  function puff(levels,c,n=12,b=0){
    const rings=levels.map(([y,w,d,z=0,x=0],j)=>Array.from({length:n},(_,i)=>{
      const a=i*tau/n;
      const r=1+b*Math.cos(3*a+j*.923)+b*.43*Math.sin(5*a-j*.781);
      return [x+w*.5*r*Math.cos(a),y+.1*b*Math.sin(2*a+j*.63),z+d*.5*r*Math.sin(a)];
    }));
    const start=points.length;
    shell(rings,c);
    const smooth=new Map();
    for(let j=0;j<rings.length;j++) for(let i=0;i<n;i++){
      const a=rings[j][(i+n-1)%n], b=rings[j][(i+1)%n], s=rings[Math.max(j-1,0)][i], t=rings[Math.min(j+1,rings.length-1)][i];
      const v=new T.Vector3().subVectors(new T.Vector3(...t),new T.Vector3(...s));
      v.cross(new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a))).normalize();
      smooth.set(rings[j][i].join(','),v);
    }
    for(let k=start;k<points.length;k+=3){
      const v=smooth.get(points.slice(k,k+3).join(','));
      if(v)smoothAt.push([k/3,v.x,v.y,v.z]);
    }
  }
  function bar(a,b,width,height,c) {
    const d=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const u=new T.Vector3(0,Math.abs(d.y)>.96?0:1,Math.abs(d.y)>.96?1:0).cross(d).normalize();
    const v=d.clone().cross(u);
    const path=(point)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([m,n])=>new T.Vector3(...point).addScaledVector(u,m*width*.5).addScaledVector(v,n*height*.5).toArray());
    shell([path(a),path(b)],c);
  }

  function geometry(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    const normal=geo.attributes.normal;
    const uv=[],surface=[],isCloth=style==='cloth';
    const sz=isCloth?.642:2.11;
    for(let i=0;i<normal.count;i++) {
      const x=points[i*3],y=points[i*3+1],z=points[i*3+2];
      const ax=Math.abs(normal.getX(i)),ay=Math.abs(normal.getY(i)),az=Math.abs(normal.getZ(i));
      if(ay>ax&&ay>az)uv.push(x/sz,z/sz);
      else if(ax>az)uv.push(z/sz,y/sz);else uv.push(x/sz,y/sz);
      const paint=paintIDs[i], lamp=paint===0xffe9b5?1:0;
      const glass=paint===0x37434b||paint===0x3c4d57||paint===0x677885?1:0;
      const gloss=glass?1:isCloth?.08:.45;
      const dry=isCloth?clamp((-y-.46)*1.31,0,.52):style==='wheel'?.17:clamp((1.31-y)*.65,0,.67);
      surface.push(gloss,glass,lamp,dry);
    }
    for(const [k,x,y,z] of smoothAt)normal.setXYZ(k,x,y,z);
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('fleetSurface',new T.Float32BufferAttribute(surface,4));
    geo.computeBoundingSphere();
    return geo;
  }
  return {profile,box,roller,puff,bar,geometry};
}

// The bridge is walked at eye height. At close range a faceted silhouette is
// replaced with a down parka, winter overtrousers, snow goggles and mitts.
function nearCitizen(T,component) {
  const {box:b,profile:p,puff:f,bar,geometry}=kit(T,'cloth');
  const wool=0x676b70,coat=0x68747a,shade=0x464f57,soles=0x282b2d,trim=0x373d41,strap=0x525658,
        lining=0x778182,silver=0x938f7d,leather=0x403e3f,glass=0x3c4d57,orange=0xd48b49;
  if(component==='coat') {
    // Layered shell, shadow seam at each stitch line, slightly hunched stance.
    f([[.693,.411,.302],[.716,.488,.354],[.745,.497,.369],[.837,.482,.367],[.854,.453,.346],[.862,.48,.365],[.954,.458,.35],[1.02,.436,.350,.008],[1.035,.419,.341,.011],[1.06,.445,.360,.014],[1.135,.475,.389,.017],[1.19,.468,.38,.023],[1.20,.458,.367,.026],[1.218,.466,.39,.025],[1.301,.482,.366,.025],[1.348,.480,.342,.022],[1.377,.449,.319,.026],[1.412,.406,.301,.039],[1.447,.332,.275,.050]],coat,16,.035);
    f([[.711,.482,.352],[.716,.488,.362],[.737,.5,.374]],trim,12,.014);
    f([[.853,.479,.358],[.862,.477,.354]],shade,12,.015);
    f([[1.031,.427,.348,.011],[1.045,.432,.350,.013],[1.066,.449,.360,.015]],0x59646a,12,.015);
    f([[1.197,.476,.383,.025],[1.209,.471,.385,.025]],shade,12,.015);
    b(0,1.043,.197,.069,.038,.015,lining,.005);
    for(const s of [-1,1]){
      bar([.075*s,.847,.191],[.188*s,.970,.108],.023,.013,trim);
      bar([.071*s,.853,.196],[.186*s,.976,.113],.012,.011,lining);
      bar([.139*s,1.23,.205],[.18*s,1.385,.087],.053,.028,trim);
      bar([.138*s,1.38,.11],[.142*s,1.41,-.131],.048,.041,trim);
      bar([.114*s,1.05,.187],[.139*s,1.233,.205],.033,.017,strap);
      b(.132*s,1.171,.21,.045,.066,.021,lining);
    }
    bar([0,.727,.187],[0,.89,.192],.022,.013,shade);
    bar([0,.89,.192],[0,1.053,.197],.021,.011,shade);
    bar([0,1.062,.204],[0,1.24,.234],.023,.012,trim);
    bar([0,1.24,.232],[0,1.421,.226],.019,.011,trim);
    b(.067,1.275,.217,.083,.026,.013,orange);
    b(.07,1.260,.219,.081,.009,.014,silver);
    // Compact unframed canvas shift bag: softly rounded loaded profile.
    // Webbing follows the contour instead of sitting on a hard front plate.
    f([[.976,.221,.077,-.171],[1.003,.265,.121,-.183],
       [1.068,.296,.147,-.197],[1.17,.315,.154,-.199],
       [1.267,.284,.132,-.187],[1.307,.231,.102,-.168]],0x4e585d,14,.048);
    f([[1.228,.301,.142,-.197],[1.252,.303,.148,-.194],
       [1.276,.282,.133,-.182],[1.301,.247,.107,-.170],
       [1.321,.216,.081,-.157]],0x5b6469,14,.029);
    f([[1.016,.211,.109,-.202],[1.047,.251,.142,-.219],[1.108,.248,.159,-.223],
       [1.156,.218,.137,-.232]],0x525b60,12,.043);
    bar([-.084,1.213,-.269],[.084,1.213,-.269],.016,.008,0x858b84);
    for(const s of [-1,1]){
      bar([s*.093,1.293,-.222],[s*.10,1.221,-.272],.020,.012,trim);
      bar([s*.10,1.221,-.272],[s*.084,1.152,-.295],.020,.009,trim);
      b(s*.089,1.173,-.296,.026,.023,.013,0x5f6261,.003);
    }
    // A windproof hood wrapping a head rather than a bare cylinder.
    f([[1.395,.29,.263,.051],[1.475,.335,.346,.041],[1.571,.329,.340,.049],[1.635,.310,.330,.056],[1.704,.282,.298,.064],[1.75,.201,.220,.063],[1.779,.093,.107,.061],[1.788,.042,.046,.062]],shade,16,.032);
    f([[1.404,.333,.296,.052],[1.431,.367,.339,.059],[1.454,.356,.348,.064],[1.477,.350,.330,.072],[1.5,.341,.342,.078],[1.534,.302,.322,.084]],wool,14,.041);
    f([[1.48,.159,.075,.213],[1.535,.204,.086,.222],[1.606,.199,.093,.216],[1.639,.183,.068,.213]],trim,12,.012);
    f([[1.498,.18,.115,.196],[1.544,.206,.122,.20],[1.572,.191,.116,.199]],0x60544c,10,.02);
    // Rubber rim and smoke glass, strongly recessed under the hood brim.
    f([[1.57,.152,.114,.209],[1.584,.238,.144,.208],[1.649,.243,.15,.205],[1.666,.204,.129,.202]],soles,12,0);
    f([[1.583,.164,.122,.218],[1.594,.211,.12,.223],[1.639,.221,.123,.223],[1.655,.176,.107,.223]],glass,14,0);
    f([[1.652,.265,.269,.15],[1.682,.281,.262,.156],[1.709,.244,.21,.15]],trim,14,.019);
    for(const s of [-1,1]){
      bar([s*.111,1.63,.230],[s*.155,1.628,.071],.026,.026,soles);
      bar([s*.114,1.531,.207],[s*.115,1.365,.172],.009,.011,soles);
    }
  }else if(component==='arm'){
    f([[-.56,.124,.137,.081],[-.50,.14,.161,.066],[-.45,.15,.163,.036],[-.41,.132,.158,.014],[-.395,.151,.164,.008],[-.319,.15,.17,-.014],[-.292,.172,.181,-.032],[-.266,.154,.16,-.024],[-.237,.179,.194,-.018],[-.14,.179,.187,-.005],[-.087,.181,.194,.004],[-.04,.189,.209,.018],[.025,.171,.188,.023],[.063,.129,.133,.024],[.076,.069,.081,.028]],coat,10,.046);
    f([[-.197,.177,.188,-.013],[-.169,.181,.191,-.008]],silver,10,.013);
    f([[-.221,.178,.192,-.016],[-.209,.179,.192,-.014]],0x977652,10,.018);
    f([[-.55,.139,.154,.08],[-.504,.151,.173,.068]],trim,10,.029);
    f([[-.695,.064,.096,.126],[-.676,.091,.152,.134],[-.614,.104,.169,.126],[-.578,.103,.143,.105],[-.55,.109,.142,.081],[-.533,.115,.139,.071]],leather,10,.023);
    f([[-.645,.041,.055,.196],[-.607,.073,.063,.188],[-.565,.06,.07,.147]],trim,8,.014);
  }else{
    f([[-.72,.127,.154,-.031],[-.698,.157,.174,-.029],[-.663,.149,.181,-.033],[-.625,.145,.173,-.024],[-.601,.153,.169,-.021],[-.536,.164,.185,-.007],[-.49,.158,.167,.004],[-.461,.148,.168,.023],[-.423,.165,.196,.039],[-.371,.175,.209,.017],[-.301,.181,.206,.012],[-.218,.198,.24,.002],[-.106,.211,.243,-.016],[-.019,.178,.202,-.014]],0x40464b,11,.046);
    f([[-.713,.149,.171,-.031],[-.688,.163,.174,-.033],[-.673,.17,.178,-.03]],trim,11,.02);
    f([[-.866,.152,.298,.033],[-.833,.166,.304,.037],[-.779,.148,.281,.035],[-.745,.135,.19,-.008],[-.699,.149,.166,-.03],[-.646,.148,.163,-.028]],leather,12,.021);
    f([[-.884,.158,.302,.035],[-.863,.167,.317,.038],[-.855,.164,.313,.042]],soles,12,.008);
    for(let i=0;i<3;i++)b(0,-.779+i*.025,.121-.034*i,.097,.008,.019,0x726962);
  }
  return geometry();
}

// Front and rear detail has a tighter budget than the skyline. These inserts
// only exist in the near batch; offsets are measured from the same cabin datum.
function cabTrim(T,large){
  const {box:b,bar,profile:p,roller,geometry}=kit(T);
  const w=large?2.32:1.91, x=w/2, l=large?3.57:2.18, tyre=large?.465:.37, base=tyre*2+.018,
        bonnet=base+(large?.58:.46), top=large?2.56:1.93;
  const lip=0x6b6f6d,steel=0x565957,rubber=0x2b2e2d,trim=0x81817a, lamp=0xffe9b5, salt=0xbebfbc, red=0x953f33, copper=0xb4763d;
  // Recessed bumper, radiator aperture, step, registration plate.
  b(0,tyre+.267,l-.16,w-.19,.33,.2,steel,.045);
  b(0,tyre+.226,l-.048,w*.55,.221,.04,rubber);
  b(0,tyre+.105,l+.01,.46,.136,.045,0xbeb8a9);
  for(let j=0;j<6;j++)b(-.161+.061*j,tyre+.113,l+.034,.027,.054-.018*(j%2),.005,0x646562);
  b(0,tyre+.179,l-.086,w-.1,.025,.137,salt);
  const zgrille=l-(large?-.054:.059);
  for(let k=0;k<(large?7:4);k++)b(0,bonnet-(large?.19:.128)+.057*k,zgrille,large?1.30:1.08,.011,.029,lip);
  for(let i=0;i<4;i++)b(0,tyre+.384+i*.054,l-(large?.025:.07),w*.54,.016,.069,0x404440);
  b(0,bonnet+.026,zgrille+.027,.13,.127,.053,steel,.013);
  b(0,bonnet+.027,zgrille+.054,.072,.084,.01,trim);
  for(const s of [-1,1]){
    const axleZ=large?2.47:1.32;
    for(const zz of (large?[axleZ,-1.26,-2.48]:[axleZ,-1.34])){
      const side=s*(x+.028);
      b(side,tyre*2+.055,zz,.113,.086,tyre*1.35,0x454847);
      for(const d of [-1,1]){
        bar([side,tyre*2+.054,zz+d*tyre*.652],[side,tyre*1.319,zz+d*tyre*1.091],.107,.069,0x414346);
        b(side,tyre*1.14,zz+d*tyre*1.09,.106,.154,.07,0x343634);
      }
    }
    const lc=large?.904:.706,lz=large?l+.027:l-.078;
    b(s*lc,bonnet-.049,lz,.343,.226,.043,rubber,.02);
    b(s*lc,bonnet-.047,lz+.026,.303,.114,.026,lamp,.012);
    b(s*lc,bonnet+.022,lz+.026,.303,.009,.024,trim);
    b(s*(lc+.149),bonnet-.14,lz+.026,.077,.043,.03,copper);
    b(s*(x-.18),tyre+.005,l+.028,.144,.048,.04,salt);
    b(s*(x-.16),tyre+.294,l-.055,.17,.121,.04,rubber);
    b(s*(x-.16),tyre+.29,l-.03,.138,.097,.014,0xb9b9b1);
    b(s*(x-.106),base-.067,-l+.019,.15,.219,.056,rubber);
    b(s*(x-.106),base-.048,-l-.013,.124,.101,.017,red);
    b(s*(x-.106),base-.128,-l-.013,.124,.041,.017,copper);
    // Side mirrors are tied back to the door, not floating rectangles.
    const mz=large?l-.44:.726,my=large?top-.50:bonnet+.24;
    bar([s*(x-.089),my-.125,mz-.106],[s*(x+.135),my-.082,mz],.035,.031,rubber);
    b(s*(x+.133),my,mz,.144,large?.233:.156,.102,rubber,.018);
    b(s*(x+.134),my,mz-.055,.114,large?.199:.118,.007,0x677885,.01);
    b(s*(x+.138),my-.034,mz+.059,.11,.022,.012,0xba8349);
    // Door seams, service stripe, handle, step trim and windscreen seals.
    const cabZ=large?l-1.175:-.031; const cabL=large?1.64:1.88;
    const doorEnd=large?1.605:-.998;
    b(s*(x+.001),base+.025,cabZ,.012,.009,cabL-.15,rubber);
    for(const a of [-1,1])b(s*(x+.001),base+.255,cabZ+a*(cabL*.5-.08),.009,.467,.014,0x47504f);
    b(s*(x+.018),bonnet+.013,doorEnd+.367,.04,.052,.22,rubber,.013);
    b(s*(x+.044),bonnet+.026,doorEnd+.367,.026,.028,.164,trim);
    b(s*(x-.082),base-.155,cabZ-.463,.245,.079,.746,lip,.026);
    b(s*(x-.077),base-.124,cabZ-.446,.254,.015,.72,0xb3b5b4);
    if(large) {
      // Front screen is slightly raked: wipers rest against it, not in midair.
      bar([s*.016,1.776,l-.131],[s*.016,2.474,l-.342],.046,.036,steel);
      bar([s*.486,1.797,l-.122],[s*.669,1.913,l-.151],.026,.017,rubber);
      bar([s*.168,1.893,l-.154],[s*.825,1.926,l-.152],.021,.014,rubber);
      bar([s*.992,1.758,l-.172],[s*.938,2.465,l-.349],.075,.061,steel);
      b(s*(x-.072),2.034,l-1.198,.048,.67,.063,lip);
      b(s*(x-.09),1.786,l-1.203,.115,.055,1.68,steel);
      b(s*(x-.225),1.757,l-.179,.277,.039,.277,0x858783);
      b(s*(x-.125),2.34,l-1.264,.049,.045,1.376,0x979994);
      // Sheet fasteners and narrow reinforcing ribs on the covered box.
      const z0=-l+.14, length=2*l-2.47;
      for(let k=0;k<5;k++){
        const a=z0+.09+(length-.18)*k*.25;
        bar([s*(x-.102),2.514,a],[s*(x-.374),2.84,a],.061,.048,lip);
        b(s*(x+.02),1.074,a,.041,.184,.12,rubber);
        b(s*(x+.05),1.123,a,.023,.071,.066,trim);
        b(s*(x-.018),1.418,a,.049,.137,.143,0x575849);
      }
      b(s*(x-.066),1.405,z0+length*.5,.115,.043,length,0x464843);
      b(s*(x-.095),1.473,z0+length*.5,.035,.034,length-.106,0x9d9c8f);
      b(s*(x-.142),.844,.171,.268,.06,1.525,steel);
      b(s*(x-.145),.345,.166,.265,.039,1.398,trim);
      for(const a of [-.375,.741])b(s*(x-.143),.552,a,.273,.54,.079,rubber);
    }else{
      bar([s*.735,1.307,1.270],[s*.688,1.824,.862],.057,.043,lip);
      bar([s*.187,1.381,1.292],[s*.658,1.385,1.283],.015,.022,rubber);
      b(s*(x-.111),1.689,-.746,.099,.293,.127,rubber);
      b(s*(x-.112),1.698,.19,.095,.31,.067,rubber);
      b(s*(x+.017),1.047,-1.449,.031,.03,.223,rubber);
      b(s*(x-.147),1.362,-.405,.096,.025,2.864,0x7c837f);
      b(s*(x-.05),1.087,-1.726,.07,.128,.18,0x555b5b);
      b(s*(x-.196),1.25,-l+.077,.109,.324,.07,red);
      b(s*(x-.211),1.393,-l+.074,.11,.09,.084,0xd5a963);
      b(s*(x-.207),1.86,-.418,.079,.063,2.471,0x484c4a);
      b(s*(x-.047),.325,.246,.15,.043,1.18,steel);
    }
  }
  return geometry();
}
// This is the outer face of one wheel. Its own transform carries hub rotation.
function hub(T) {
  const {roller:r,box:b,geometry}=kit(T,'wheel');
  r(.024,0,0,.087,.889,0x292b2c,20);
  r(.072,0,0,.051,.668,0x605f59,20);
  r(.107,0,0,.047,.504,0x353734,16);
  r(.146,0,0,.058,.345,0x75736c,12);
  r(.183,0,0,.045,.211,0x494946,10);
  for(let i=0;i<6;i++){
    const a=i*tau/6;
    r(.204,.267*Math.cos(a),.267*Math.sin(a),.043,.042,0xa4a094,5);
    r(.107,.568*Math.cos(a+.264),.568*Math.sin(a+.264),.018,.072,0x393a3a,5);
  }
  return geometry();
}

// Repeatable, local-coordinate finish. Filter the fabric and slush patterns
// once in a small mipmapped swatch rather than generating noise per fragment.
function fleetFinish(T){
  const n=256, px=new Uint8Array(n*n*4);
  let seed=630;
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  function noise(nx,ny){
    const nodes=Float32Array.from({length:nx*ny},rand);
    return (i,j)=>{
      const x=i*nx/n, y=j*ny/n,a=x|0,b=y|0,u=x-a,v=y-b;
      const r0=b*nx,r1=((b+1)%ny)*nx, k=(a+1)%nx;
      return (1-v)*((1-u)*nodes[r0+a]+u*nodes[r0+k])+v*((1-u)*nodes[r1+a]+u*nodes[r1+k]);
    };
  }
  const macro=noise(6,7), stains=noise(52,5), rough=noise(39,35), grain=noise(120,109);
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++){
    const coarse=macro(i,j)*.36+rough(i,j)*.27+grain(i,j)*.22+rand()*.15;
    px[k++]=Math.floor(255*coarse);
    px[k++]=Math.floor(255*(.58*stains(i,j)+.42*coarse));
    px[k++]=Math.floor(255*(.58*rand()+.42*grain(i,j)));
    px[k++]=255;
  }
  const swatch=new T.DataTexture(px,n,n,T.RGBAFormat);
  swatch.wrapS=swatch.wrapT=T.RepeatWrapping;swatch.magFilter=T.LinearFilter;
  swatch.minFilter=T.LinearMipmapLinearFilter;swatch.generateMipmaps=true;swatch.needsUpdate=true;
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.02});
  mat.onBeforeCompile=(shader)=>{
    shader.uniforms.frostTex={value:swatch};
    shader.vertexShader='attribute vec4 fleetSurface;varying vec4 fleetV;varying vec2 fleetUV;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n fleetUV=uv;fleetV=fleetSurface;');
    shader.fragmentShader='uniform sampler2D frostTex;varying vec4 fleetV;varying vec2 fleetUV;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 crust=texture2D(frostTex,fleetUV).rgb;
        float gloss=fleetV.x, glass=fleetV.y, light=fleetV.z;
        float dry=clamp(fleetV.w,0.,1.);
        float speckle=clamp((crust.r-.44)*.66+(crust.g-.48)*.34+(crust.b-.5)*.18,-.34,.3);
        diffuseColor.rgb*=vec3((1.0+speckle)*(1.0-.19*dry));
        diffuseColor.rgb+=vec3(.136,.126,.11)*dry*smoothstep(.42,.86,crust.r)*(.32+crust.b*.69);
        diffuseColor.rgb+=vec3(.15,.17,.18)*glass*smoothstep(.55,.84,crust.g)*.32;`)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.90-.25*gloss-.41*glass+(crust.b-.5)*.19,.18,.96);`)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(.60,.48,.28)*light;`)
      // Opaque geometry still writes full RGB and depth. Mark mobile surfaces
      // in the spare render-target channel, not a separate visibility pass.
      .replace('#include <opaque_fragment>',`#include <opaque_fragment>
        gl_FragColor.a=0.;`);
  };
  mat.customProgramCacheKey=()=> 'service-frost-reactive-3';
  return mat;
}

function vehicle(T,long) {
  const {box:b,profile:p,roller:r,geometry}=kit(T);
  const tire=0x25282b, rubber=0x353839, steel=0x676962, shell=0x9a9b92, roof=0xb7b9b4,
        glass=0x37434b, glassTrim=0x677785, stripe=0xd8c49d, snow=0xd7d9d8,
        lamp=0xffe9b5, orange=0xe19b4b, red=0x9e4531;
  const w=long?2.32:1.91, len=long?7.14:4.36, l=len*.5, x=w*.5, wheel=long?.465:.37;
  // Underframe, axles, step, bumpers. Bodywork sits above the tyres.
  b(0,wheel,-.05,w*.55,.39,len-.40,rubber);
  b(0,wheel*2-.028,0,w-.05,.16,len-.18,steel,.05);
  for(const s of [-1,1]){
    b(0,wheel+.045,s*(l-.08),w,.205,.16,steel,.035);
    b(0,wheel-.07,s*(l-.08),w*.93,.076,.115,rubber);
    b(s*(x-.12),wheel-.04,.23,.24,.43,long?1.39:.78,steel,.035);
    b(s*(x-.12),wheel-.014,.23,.255,.12,long?1.44:.8,rubber);
  }
  const axles=long?[-2.48,-1.26,2.47]:[-1.34,1.32];
  for(const z of axles){
    b(0,wheel,z,w*.89,.18,.18,tire);
    for(const s of [-1,1]){
      const ox=s*(x-.136);
      r(ox,wheel,z,.345,wheel,tire,14);
      r(s*(x+.042),wheel,z,.05,wheel*.64,steel,10);
      r(s*(x+.077),wheel,z,.04,wheel*.31,rubber,8);
      b(s*(x-.067),wheel*1.99,z,.22,.084,wheel*2.26,rubber);
      b(s*(x-.16),wheel*.78,z-wheel*1.1,.26,wheel*.97,.055,tire);
    }
  }
  const base=wheel*2+.018, bonnet=base+(long?.58:.46), top=long?2.56:1.93;
  if(long){
    p(0,l-1.06,[[base,w-.03,2.06,.1],[bonnet,w,2.1,.12],[bonnet+.25,w-.04,2.06,.105,-.02]],shell);
    p(0,l-1.08,[[bonnet+.216,w-.1,1.91,.074],[top-.11,w-.23,1.69,.091,-.093]],glass);
    b(0,top-.082,l-1.18,w-.09,.138,1.90,roof,.096);
    b(0,top+.001,l-1.16,w-.16,.04,1.69,snow,.14);
    b(0,bonnet+.02,l-.011,1.41,.415,.054,tire);
    for(let k=0;k<3;k++)b(0,bonnet-.125+k*.134,l+.025,1.35,.028,.037,steel);
    b(0,top-.45,l-.169,.052,.669,.131,steel);
    // Covered cargo body. Recessed doors, canvas seams, fastening ribs.
    const length=len-2.47, z=-l+length*.5+.14;
    b(0,base+.234,z,w-.025,.49,length,steel,.038);
    p(0,z,[[base+.465,w-.17,length-.07,.057],[2.54,w-.19,length-.07,.052],[2.82,w-.75,length-.074,.072]],0x838882);
    b(0,2.822,z,w-.8,.036,length-.155,roof,.07);
    b(0,1.87,z-length*.5+.019,w-.36,1.07,.034,0x666b63);
    b(0,1.87,z-length*.5-.006,.048,1.03,.052,rubber);
    for(let k=0;k<5;k++){
      const zi=z+(length-.18)*(k/4-.5);
      for(const s of [-1,1]){
        b(s*(x-.082),1.946,zi,.065,1.24,.062,steel);
        b(s*(x-.011),base+.23,zi,.051,.49,.076,0x84827b);
      }
      b(0,2.847,zi,w-.76,.024,.057,steel);
    }
    for(const s of [-1,1]){
      b(s*(x-.1),top-.464,l-1.83,.146,.64,.26,shell);
      b(s*(x-.103),top-.47,l-.37,.107,.65,.134,steel);
      b(s*(x-.011),bonnet-.16,l-1.21,.04,.074,1.23,stripe);
      b(s*(x+.115),top-.5,l-.44,.21,.24,.127,steel,.05);
    }
  } else {
    p(0,0,[[base,w-.08,len-.18,.1],[bonnet,w,len-.20,.125],[bonnet+.136,w-.084,len-.26,.13]],shell);
    b(0,bonnet+.146,l-.50,w-.21,.058,.66,roof,.075);
    p(0,-.309,[[bonnet+.11,w-.131,3.25,.09],[top-.1,w-.32,2.66,.093,-.157]],glass);
    b(0,top-.084,-.463,w-.188,.14,2.84,roof,.094);
    b(0,top-.002,-.476,w-.288,.038,2.59,snow,.067);
    b(0,bonnet-.038,l-.093,1.18,.254,.053,tire);
    b(0,bonnet-.06,l-.05,1.05,.035,.048,steel);
    b(0,bonnet-.025,-l+.097,1.22,.267,.056,steel);
    for(const s of [-1,1]){
      b(s*(x-.116),top-.31,-1.745,.117,.43,.22,shell);
      b(s*(x-.115),top-.316,-.751,.082,.445,.098,steel);
      b(s*(x-.114),top-.3,.172,.077,.426,.087,shell);
      b(s*(x-.098),top-.32,.842,.104,.412,.094,steel);
      b(s*(x-.048),bonnet+.128,-.30,.082,.04,2.96,glassTrim);
      b(s*(x-.011),bonnet-.044,-.316,.037,.08,2.63,stripe);
      b(s*(x+.078),bonnet+.24,.726,.203,.145,.137,steel,.041);
      b(s*(x-.30),top+.051,-.505,.042,.055,2.35,steel);
    }
  }
  for(const s of [-1,1]){
    b(s*(x-.25),bonnet-.06,l-(long?.003:.10),.253,.147,.047,lamp,.018);
    b(s*(x-.149),base+.153,l-.079,.171,.061,.077,orange);
    b(s*(x-.25),base+.116,-l+.097,.274,.127,.101,red);
    b(s*(x-.234),wheel+.025,-l+.005,.224,.07,.052,stripe);
  }
  b(0,base-.094,-l+.044,.366,.127,.057,stripe);
  return geometry();
}

function citizen(T,component) {
  const {box:b,profile:p,geometry}=kit(T,'cloth');
  const cloth=0x656767, dark=0x3c4146, boots=0x2c2e31, face=0x956e56, reflector=0xb3a586;
  if(component==='coat') {
    p(0,0,[[.721,.469,.34,.1],[.775,.492,.342,.096],[1.056,.427,.336,.084],[1.351,.461,.339,.097,.032],[1.462,.38,.295,.085,.047]],cloth);
    b(0,1.094,.185,.018,.596,.023,dark);
    b(0,.837,.006,.474,.055,.341,dark,.09);
    b(0,1.296,-.13,.311,.064,.024,reflector);
    p(0,.062,[[1.437,.255,.256,.065],[1.535,.315,.325,.075],[1.696,.311,.296,.073,.007],[1.786,.21,.202,.068,.007]],dark);
    b(0,1.612,.203,.181,.175,.069,face,.035);
    b(0,1.667,.221,.189,.042,.04,boots);
    b(0,1.697,.226,.208,.037,.094,dark,.027);
    b(0,1.508,.064,.297,.121,.36,cloth,.073);
    b(0,1.085,-.193,.314,.424,.126,0x444a49,.043);
    b(0,1.208,-.198,.32,.094,.127,0x74736c,.039);
  } else if(component==='arm'){
    p(0,0,[[-.559,.117,.125,.031,.091],[-.31,.148,.177,.044,-.027],[-.036,.159,.21,.048],[.052,.115,.141,.04]],cloth);
    b(0,-.547,.088,.124,.079,.134,dark,.028);
    b(0,-.603,.128,.114,.144,.141,boots,.039);
    b(0,-.176,-.011,.167,.056,.202,reflector,.051);
  } else {
    p(0,0,[[-.717,.143,.172,.028,-.035],[-.413,.165,.193,.048,.023],[-.046,.19,.22,.049],[.018,.17,.19,.031]],dark);
    b(0,-.713,-.021,.167,.165,.19,boots,.043);
    b(0,-.805,.038,.178,.117,.308,boots,.039);
    b(0,-.869,.036,.181,.032,.308,0x1f2529,.044);
  }
  return geometry();
}

// Simplified, shadow-casting silhouettes in the static CPU renderer.
function thumbnail(T,tag){
  const {box:b,profile:p,roller:r,geometry}=kit(T);
  if(tag==='people'){
    p(0,0,[[.69,.46,.33,0],[1.37,.48,.333,0],[1.52,.295,.28,0]],0x57595d);
    b(0,1.64,.051,.30,.28,.306,0x3c3f44);
    b(0,1.62,.206,.165,.119,.025,0x9c7d69);
    for(const sign of [-1,1]){
      b(sign*.11,.368,sign*.082,.161,.74,.20,0x34383b);
      b(sign*.26,1.139,sign*-.044,.112,.569,.17,0x5f6362);
    }
  }else{
    const large=tag==='haul', w=large?2.32:1.93, d=large?7.14:4.36, radius=large?.465:.37;
    b(0,.957,0,w,.595,d,0x878a84,.071);
    b(0,.654,d*.5,w,.188,.18,0x5f615e);
    const z=large?2.44:-.219,h=large?2.38:1.84;
    p(0,z,[[1.24,w-.063,large?2.16:3.58,.053],[h,w-.198,large?1.94:2.77,.04,-.15]],0x394149);
    b(0,h+.051,z-.138,w-.144,.145,large?2.09:2.94,0xb3b6b3);
    if(large){
      p(0,-1.19,[[1.24,w,4.63,0],[2.47,w,4.63,0],[2.80,w-.75,4.62,0]],0x828782);
      for(let i=0;i<4;i++)b(0,2.80,-3.42+i*1.47,w-.67,.052,.105,0x686961);
    }
    for(const a of large?[-2.48,-1.26,2.47]:[-1.34,1.32]){
      r(0,radius,a,w+.105,radius,0x282b30,8);
      r(0,radius,a,w+.162,radius*.51,0x676c68,6);
    }
  }
  return geometry();
}

// Small analytic ground projections. One draw for all moving actors, no copy
// of the scene and no re-rendering of the static shadow atlas. The Lambert
// receiver provides the cached sunlight mask, so an actor under a bridge only
// gets its short contact shadow, not a second full-strength sun shadow.
function contactMaterial(T,weather,drop) {
  const m=new T.MeshLambertMaterial({color:0xffffff,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  m.onBeforeCompile=(s)=>{
    s.uniforms.sunFall={value:drop};
    Object.assign(s.uniforms,weather?.uniforms);
    s.vertexShader=`
      uniform vec2 sunFall;
      uniform float s09SunMode;
      varying vec3 castWorld;
      attribute vec4 footing,soleProfile;
      varying vec4 soleState;
      varying vec2 footUV, fallUV;
      varying vec4 feet;
    `+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      feet=footing;soleState=soleProfile;
      castWorld=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      vec2 ix=instanceMatrix[0].xz;
      vec2 iz=instanceMatrix[2].xz;
      footUV=position.xz*vec2(length(ix),length(iz));
      fallUV=vec2(dot(sunFall,normalize(ix)),dot(sunFall,normalize(iz)))*feet.z;
      if(s09SunMode>.5)footUV+=fallUV*.5;
    `);
    s.fragmentShader=SUNSET_CLOUD_GLSL+BRIDGE_FRAME_GLSL+APRON_RIM_GLSL+`
      varying vec3 castWorld;
      varying vec4 soleState;
      varying vec2 footUV, fallUV;
      varying vec4 feet;
      float footBox(vec2 p,vec2 h){
        vec2 a=abs(p)-h+.18;
        return length(max(a,0.)) + min(max(a.x,a.y),0.) - .18;
      }
      // Support function for the axis-aligned chassis swept along q. A
      // handful of detached boxes leaves gaps in the low sun's long shadow.
      float sweepBox(vec2 p,vec2 a,vec2 b,vec2 halfBox){
        vec2 mid=.5*(a+b),delta=.5*(b-a);
        vec2 perp=vec2(-delta.y,delta.x)/max(length(delta),.001);
        vec2 side=abs(p-mid)-halfBox-abs(delta);
        return max(max(side.x,side.y),abs(dot(p-mid,perp))-dot(halfBox,abs(perp)));
      }
      float footBone(vec2 p,vec2 a,vec2 b){
        vec2 e=b-a;
        return length((p-a)-e*clamp(dot(p-a,e)/max(.00001,dot(e,e)),0.,1.));
      }
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
      float sunCast=0., occlusion=0.;
      bool lowSun=s09SunMode>.5;
      // Avoid projecting a flat moving decal in mid-air past a slab edge.
      if(lowSun&&castWorld.y>f09DeckTop-.1&&castWorld.z>=f09DeckStations.x){
        if(castWorld.x<f09DeckEdges.x||castWorld.x>f09DeckEdges.y||castWorld.z>f09DeckStations.y)discard;
      }
      if(lowSun&&abs(castWorld.y-f09ApronY)<.1&&!f09ApronTop(castWorld.xz))discard;
      vec2 p=footUV, q=fallUV;
      float blur=clamp(max(length(dFdx(p)),length(dFdy(p)))*.65,.019,.25);
      if(feet.x>.5){
        vec2 chassis=feet.xy;
        float under=footBox(p,chassis);
        occlusion=.52*(1.-smoothstep(-.39,.48,under));
        float shore=footBox(p-q*.16,chassis);
        shore=min(shore,footBox(p-q*.38,chassis));
        shore=min(shore,footBox(p-q*.64,chassis));
        shore=min(shore,footBox(p-q*.86,chassis-vec2(.04,.07)));
        shore=min(shore,footBox(p-q,chassis-vec2(.13,.29)));
        if(lowSun){
          shore=sweepBox(p,q*.105,q*.69,chassis-vec2(.03,.06));
          shore=min(shore,sweepBox(p,q*.60,q*.961,chassis-vec2(.20,.29)));
        }
        sunCast=.43*(1.-smoothstep(-blur-.02,blur+.078,shore));
      }else{
        float size=feet.z/1.77;
        vec2 l=vec2(-.107*size,soleState.x),r=vec2(.107*size,soleState.y);
        vec2 hip=.46*q;
        float a=footBone(p,l+q*soleState.z/feet.z,hip-vec2(.077,0.))-.076;
        float b=footBone(p,r+q*soleState.w/feet.z,hip+vec2(.077,0.))-.076;
        float trunk=footBone(p,q*.47,q*.76)-.271;
        float hood=length(p-q*.932)-.154;
        if(lowSun){
          trunk=footBone(p,q*.439,q*.806)-.245;
          hood=footBone(p,q*.824+vec2(0.,.051),q*.948+vec2(0.,.051))-.149;
          float sleeveL=footBone(p,q*.76-vec2(.256,0.),q*.433-vec2(.241,-.12-feet.w*.72))-.085;
          float sleeveR=footBone(p,q*.76+vec2(.256,0.),q*.433+vec2(.241,.12-feet.w*.72))-.085;
          trunk=min(trunk,min(sleeveL,sleeveR));
          blur+=.038*clamp(dot(p,q)/max(dot(q,q),.0001),0.,1.);
        }
        float human=min(min(a,b),min(trunk,hood));
        sunCast=.41*(1.-smoothstep(-blur,blur+.061,human));
        vec2 d=vec2(length((p-l)*vec2(1.,.62)),length((p-r)*vec2(1.,.62)));
        vec2 contact=(1.-smoothstep(vec2(.021),vec2(.168+blur),d))*exp(-23.*soleState.zw);
        occlusion=.57*max(contact.x,contact.y);
      }
      float daylight=smoothstep(.034,.157,reflectedLight.directDiffuse.g);
      if(lowSun){
        // Lighting excludes transparent receivers. Query exactly the same
        // outdoor field as the road and scale only the solar occlusion.
        float flux=reflectedLight.directDiffuse.g*s09CloudTrans(castWorld);
        daylight=clamp(1.22*flux/(flux+.079),0.,1.);
      }
      diffuseColor.a=max(occlusion,sunCast*daylight);
      if(diffuseColor.a<.006)discard;
      outgoingLight=vec3(.008,.017,.037);
      #include <opaque_fragment>
    `);
  };
  m.customProgramCacheKey=()=> 'moving-footing-4'; return m;
}

// The stations remain clear of curb cuts, the stair exit and vehicle lanes.
// [ground Y, start X/Z, end X/Z, initial phase, walking speed, coat colour].
export const footways=[
  [10,-2.22,19.02,-2.22,61.4,.174,1.20,0xb1bcc9],
  [10, 2.59,81.80,2.59,21.1,.333,1.29,0xeeeae0],
  [2.3,20.4,39.35,37.95,39.35,.209,1.14,0xe4c79c],
  [2.3,30.1,48.24,18.7,42.37,.125,1.10,0xb5bfbd],
  [2.3,-19.1,43.50,-36.84,43.50,.327,.95,0xb3bcca],
  [0,34.89,58.9,46.15,58.92,.157,1.19,0xd4c5bb],
  [0,-60.75,56.46,-36.84,56.46,.151,1.13,0xe2dfd9],
  [0,64.85,24.04,64.85,-21.78,.375,1.28,0xbdcddd],
  [0,77.35,-25.1,77.35,-14.5,.152,1.05,0xdbc18a],
  [0,78.24,-13.7,78.24,-24.16,.174,1.12,0xc7c5b8],
  [0,-69.6,29.3,-69.6,12.15,.335,1.03,0xffcc83],
  [0,-34.4,-66.74,-21.78,-66.74,.207,1.06,0xbecad0],
  [0,23.3,-115.62,32.8,-115.62,.392,.937,0xe8b476],
  // Crew on the outer clear strips. Start and turn at lamp stations,
  // flanking the empty centre line; each pair member has an individual gait.
  [10,-4.82,111.12,-4.82,44.60,.117,1.092,0xd4ab79],
  [10,-3.52,111.12,-3.52,44.60,.121,1.092,0xbac0bd],
  [10, 4.61,44.60, 4.61,111.12,.228,1.214,0x96acbd],
];
// Two-way routes share equal nominal speed within each lane. Parked vehicles
// at the apron and the north loading yard are also independent scale anchors.
const service=[
  ['haul',1,-33.1,65,0,0,0xe8e0c9],
  ['haul',1,-68,-40,0,0,0xb4bec7],
  ['local',1,73,18,0,0,0xe8c18f],
  ['local',-1,73,-31,0,0,0xb6b9b8],
  ['haul',-1,-77,31,0,0,0xcfcac0],
  ['local',-1,34,65,0,0,0xb4bdc7],
  ['haul',-1,9,-58,0,0,0xc7c9ba],
  ['local',0,33.8,44.2,2.3,-Math.PI/2,0xddcfaf],
  ['local',0,22.2,-112,0,-Math.PI/2,0xffc589],
  ['haul',0,73.8,-24.4,0,.00,0xc4cac8],
];

export default function build({THREE:T,scene,renderer,camera,registerCollider,sunsetWeather}) {
  const cpu=!!renderer?.isSoftwareRenderer;
  const layer = new T.Group();
  layer.name='GROUND · Смена';scene.add(layer);
  const matte=cpu?new T.MeshLambertMaterial({vertexColors:true}):fleetFinish(T);
  const batches=[];
  function batch(name,geometry,count,material=matte){
    const mesh=new T.InstancedMesh(geometry,material,count);
    mesh.name=name;mesh.frustumCulled=false;
    mesh.castShadow=cpu;mesh.receiveShadow=material===matte;
    if(!cpu)mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    layer.add(mesh); batches.push(mesh);return mesh;
  }
  const cabs={};
  for(const tag of ['haul','local']){
    const total=service.filter(s=>s[0]===tag).length;
    const geo=cpu?thumbnail(T,tag):vehicle(T,tag==='haul');
    cabs[tag]=batch(tag==='haul'?'Грузовики снабжения':'Служебные универсалы',geo,total);
  }
  const people=footways.length;
  const body=batch('Пешеходы',cpu?thumbnail(T,'people'):citizen(T,'coat'),people);
  const arms=cpu?null:batch('Куртки · рукава',citizen(T,'arm'),2*people);
  const legs=cpu?null:batch('Зимние ботинки',citizen(T,'leg'),2*people);
  const footing=new T.InstancedBufferAttribute(new Float32Array(4*(people+service.length)),4);
  footing.setUsage(T.DynamicDrawUsage);
  const soleProfile=new T.InstancedBufferAttribute(new Float32Array(4*(people+service.length)),4);
  soleProfile.setUsage(T.DynamicDrawUsage);
  const printPlane=new T.PlaneGeometry(1,1).rotateX(-Math.PI*.5);
  printPlane.setAttribute('footing',footing);printPlane.setAttribute('soleProfile',soleProfile);
  const sun=scene.children.find(x=>x.isDirectionalLight&&x.castShadow);
  const drop=new T.Vector2(-.846,-.78),sunRay=new T.Vector3();
  let longCast=false;
  const prints=cpu?null:batch('Следы и контактные тени',printPlane,people+service.length,contactMaterial(T,sunsetWeather,drop));
  if(prints)prints.receiveShadow=true;
  // The overview is 10px/m: no reason to draw wipers or jacket folds.

  function inset(name,geo,n){
    const mesh=batch(name,geo,n);mesh.count=0;
    mesh.setColorAt(0,new T.Color(0xffffff));mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    return mesh;
  }
  const detailed=cpu?null:{
    coat:inset('Смена · воротники и капюшоны',nearCitizen(T,'coat'),5),
    arm:inset('Смена · стёганые рукава',nearCitizen(T,'arm'),10),
    leg:inset('Смена · утеплённая обувь',nearCitizen(T,'leg'),10),
    haul:inset('Транспорт · кабины',cabTrim(T,true),2),
    local:inset('Транспорт · зеркала и фонари',cabTrim(T,false),2),
    wheels:inset('Транспорт · колёсные диски',hub(T),20)
  };
  if(!cpu)outfitLegs(T,legs,detailed.leg,matte);
  const pen=new T.Object3D(), c=new T.Color();
  function put(batch,i,x,y,z,yaw,pitch=0,sx=1,sy=sx,sz=sx){
    pen.position.set(x,y,z);pen.rotation.set(pitch,yaw,0,'YXZ');pen.scale.set(sx,sy,sz);
    pen.updateMatrix();batch.setMatrixAt(i,pen.matrix);
  }
  function print(x,y,z,yaw,w,l,h,step=0,pose=null){
    if(cpu)return;
    const i=prints.count++;
    if(longCast){
      const dx=drop.x*h,dz=drop.y*h,c=Math.cos(yaw),s=Math.sin(yaw);
      // Centre the quad on the cast, not on its caster. Extents are in the
      // actor frame; this also avoids a large, mostly empty square.
      const sx=Math.abs(dx*c-dz*s)+2*(w+.52);
      const sz=Math.abs(dx*s+dz*c)+2*(l+.52);
      put(prints,i,x+dx*.5,y+.023,z+dz*.5,yaw,0,sx,1,sz);
    }else put(prints,i,x,y+.023,z,yaw,0,2*(w+h*1.24+.45),1,2*(l+h*1.24+.45));
    footing.setXYZW(i,w,l,h,step);
    if(pose){
      const scale=h/1.77;
      soleProfile.setXYZW(i,pose[0].anchor*scale,pose[1].anchor*scale,pose[0].lift*scale,pose[1].lift*scale);
    }
  }
  const lanes=[trafficLane(1), trafficLane(-1)];
  const fleet=service.map(([tag,dir,x,z,y,yaw,color])=>{
    const lane=dir>0?lanes[0]:dir<0?lanes[1]:null;
    if(!dir){
      const a=tag==='haul'?1.17:.97, b=tag==='haul'?3.57:2.18;
      const dx=Math.abs(Math.cos(yaw))*a+Math.abs(Math.sin(yaw))*b;
      const dz=Math.abs(Math.sin(yaw))*a+Math.abs(Math.cos(yaw))*b;
      registerCollider?.(x-dx,z-dz,x+dx,z+dz,y,y+(tag==='haul'?2.8:1.93));
    }
    return {tag,lane,dir,x,z,y,yaw,color,s:lane?lane.nearest(x,z):0,velocity:dir>0?5.65:4.18};
  });
  const walkers=footways.map(preparePath);
  // Cull each mobile actor including its cast before filling a batch. Mesh-
  // level frustum culling cannot tell which of the widely spaced instances
  // is actually in view and can incorrectly use last frame's bounds.
  const frustum=new T.Frustum(), pv=new T.Matrix4(), sphere=new T.Sphere();
  function within(x,y,z,r){
    sphere.center.set(x,y,z);sphere.radius=r;
    return frustum.intersectsSphere(sphere);
  }
  function castVisible(x,y,z,h,r){
    if(!longCast)return false;
    return within(x+drop.x*h*.5,y,z+drop.y*h*.5,r+h*.5*drop.length());
  }
  const before={},after={};
  function drive(vehicle,dt,cam) {
    const {tag,lane,dir}=vehicle, large=tag==='haul', half=large?3.57:2.18;
    if(lane){
      let desired=dir>0?5.65:4.18;
      // One-way yielding only: the resident never pushes the user's camera.
      const {x,z,yaw}=vehicle;
      if(cam&&cam.y<3.5){
        const dx=cam.x-x,dz=cam.z-z;
        const forward=dx*Math.sin(yaw)+dz*Math.cos(yaw);
        const across=dx*Math.cos(yaw)-dz*Math.sin(yaw);
        if(forward>-.25 && Math.abs(across)<1.68)
          desired*=clamp((forward-half-1.5)/6,0,1);
      }
      for(const peer of fleet) if(peer!==vehicle&&peer.lane===lane){
        const gap=(peer.s-vehicle.s+lane.circumference)%lane.circumference-half-(peer.tag==='haul'?3.57:2.18);
        desired=Math.min(desired,clamp(gap-2.3,0,6));
      }
      vehicle.velocity+=clamp(desired-vehicle.velocity,-9.5*dt,2.2*dt);
      vehicle.s=(vehicle.s+vehicle.velocity*dt)%lane.circumference;
      lane.at(vehicle.s-half*.63,before);lane.at(vehicle.s+half*.63,after);
      vehicle.x=(before.x+after.x)*.5;vehicle.z=(before.z+after.z)*.5;
      vehicle.yaw=Math.atan2(after.x-before.x,after.z-before.z);
    }
    const {x,y,z,yaw}=vehicle;
    if(cam&&!within(x,y+1,z,large?6.5:4.4)){
      const h=large?2.71:1.88;
      if(castVisible(x,y,z,h,large?4.4:3))
        print(x,y,z,yaw,large?1.165:.96,large?3.57:2.16,h);
      return;
    }
    const cab=cabs[tag],cabID=cab.count++;
    put(cab,cabID,x,y,z,yaw);
    cab.setColorAt(cabID,c.set(vehicle.color));
    if(!cpu&&cam&&detailed[tag].count<2&&Math.hypot(x-cam.x,y+1.38-cam.y,z-cam.z)<21){
      const trim=detailed[tag],k=trim.count++,wheels=detailed.wheels;
      put(trim,k,x,y,z,yaw);
      trim.setColorAt(k,c.set(vehicle.color));
      const axles=large?[-2.48,-1.26,2.47]:[-1.34,1.32];
      const w=large?1.16:.955,r=large?.465:.37,co=Math.cos(yaw),si=Math.sin(yaw);
      for(const zz of axles)for(const sign of [-1,1]){
        const xx=sign*(w+.05),idx=wheels.count++;
        put(wheels,idx,x+co*xx+si*zz,y+r,z+co*zz-si*xx,yaw+(sign<0?Math.PI:0),sign*vehicle.s/r,r);
        wheels.setColorAt(idx,c.set(0xffffff));
      }
    }
    print(vehicle.x,vehicle.y,vehicle.z,vehicle.yaw,large?1.165:.96,large?3.57:2.16,large?2.71:1.88);
  }
  function walk(p,cam){
    const {x,y,z,scale,yaw,legs:pose}=p;
    const right=Math.cos(yaw),forward=Math.sin(yaw);
    const {bob,swing}=pose;
    const step=.295*swing;
    if(cam&&!within(x,y+.88,z,2.67)){
      if(castVisible(x,y,z,1.77*scale,.83))print(x,y,z,yaw,.232,.155,1.77*scale,-step*.885,pose);
      return;
    }
    const near=!cpu&&cam&&detailed.coat.count<detailed.coat.instanceMatrix.count&&Math.hypot(x-cam.x,y+1-cam.y,z-cam.z)<18;
    const torso=near?detailed.coat:body,idx=torso.count++;
    put(torso,idx,x,y+bob*scale,z,yaw+.033*swing,0,scale);
    torso.setColorAt(idx,c.set(p.tint));
    if(cpu)return;
    for(let j=0;j<2;j++){
      const sign=j*2-1;
      const leg=pose[j],arm=-sign*step*.86;
      const sidePos=sign*.107*scale, shoulder=sign*.258*scale;
      const xx=x+right*sidePos,zz=z-forward*sidePos,ax0=x+right*shoulder,az0=z-forward*shoulder;
      const ly=y+pose.hip*scale,ay0=y+(1.371+bob)*scale;
      const ls=near?detailed.leg:legs, as=near?detailed.arm:arms;
      const k=as.count++;
      bend(ls,ls.count,leg);put(ls,ls.count++,xx,ly,zz,yaw,leg.upper,scale);
      put(as,k,ax0,ay0,az0,yaw,arm,scale);
      as.setColorAt(k,c.set(p.tint));
      if(near)ls.setColorAt(k,c.set(0xffffff));
    }
    print(x,y,z,yaw,.232,.155,1.77*scale,-step*.885,pose);
  }
  function update(dt,elapsed,activeCamera) {
    if(sun){
      sunRay.copy(sun.target.position).sub(sun.position);
      drop.set(sunRay.x,sunRay.z).multiplyScalar(1/Math.max(1,-sunRay.y));
    }
    longCast=!cpu&&!!sunsetWeather?.active;
    const cam=!cpu&&activeCamera?.isPerspectiveCamera?activeCamera.position:null;
    if(cam)frustum.setFromProjectionMatrix(pv.multiplyMatrices(activeCamera.projectionMatrix,activeCamera.matrixWorldInverse));
    for(const mesh of batches)mesh.count=0;
    for(const v of fleet)drive(v,dt,cam);
    stepShift(walkers,dt,elapsed,cam);
    for(const p of walkers)walk(p,cam);
    for(const mesh of batches)mesh.instanceMatrix.needsUpdate=true;
    if(prints){
      footing.needsUpdate=soleProfile.needsUpdate=true;
      legs.geometry.attributes.f09Joint.needsUpdate=true;
      detailed.leg.geometry.attributes.f09Joint.needsUpdate=true;
    }
    for(const mesh of batches)if(mesh.count&&mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
  update(0,0,camera);
  return {group:layer,update:cpu?undefined:update};
}
