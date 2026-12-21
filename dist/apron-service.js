// West checkpoint: seat the outer lane roofs, small freight and valve hut.
// Built into the district's existing shared batches. No update loop, new maps
// or interactive doors. Heights are world metres, and the inner gate is unchanged.
// The same measured footprint drives the hut, its low fixtures and the edge
// of the drift field. The traffic lane remains centred on z=0, not the roof.
export const westCheckpoint={
  x:-59.83,z:14.08,w:2.245,d:5.22,gateX:-58.95,gateTop:7.55,gateZ:1.10,gateDepth:14.16
};
export function addApronService({box,emissive,block,low,floor}){
 const {x:X,z:Z,w:W,d:D,gateX:gx,gateTop:gt,gateZ:gz,gateDepth:gd}=westCheckpoint;
 const steel=0x5d5c5a,zinc=0x81807c,alum=0xa9a9a2,salt=0xcfd3da,tar=0x25282c,
       iron=0x38393b,slate=0x48505a,brass=0xc5935b,oak=0x735a43,white=0xbbbbb5;
 const sides=[-1,1];
 // Unit X crosses the bay, Z is the outside normal. No floating quads:
 // orient all metal folds, glazing & brackets in the local survey frame.
 function plane(x,z,angle,y=floor){
   const u=Math.cos(angle),v=Math.sin(angle);
   const at=(i,j,k)=>[x+i*u+k*v,y+j,z-i*v+k*u];
   function panel(i,j,k,w,h,d,col){box(...at(i,j,k),w,h,d,col,angle);}
   panel.led=(i,j,k,w,h,d,col)=>emissive(...at(i,j,k),w,h,d,col,angle);
   panel.solid=(i,k,w,d,h)=>{
     const [px,,pz]=at(i,0,k);
     block(px,pz,Math.abs(u)*w+Math.abs(v)*d,Math.abs(v)*w+Math.abs(u)*d,y,y+h);
   };
   return panel;
 }
 // Steel straps wrap the lids, not the dirt. The crates sit on actual
 // bearers; the raised trolley lane and all pedestrian routes stay free.
 function chest(x,z,w,d,h,a,paint,cap,stack=false){
   const p=plane(x,z,a);
   const bs=.114;
   p.solid(0,0,w,d,h*(stack?2:1)+bs);
   for(const s of sides)p(s*w*.32,bs/2,0,.127,bs,d*.968,oak);
   for(let layer=0;layer<(stack?2:1);layer++){
    const f=bs+(h+.015)*layer,b=layer?d*.83:d,l=layer?w*.79:w;
    p(0,f+h*.47,0,l-.038,h*.94,b-.034,layer?0x736655:paint);
    p(0,f+h-.05,0,l,.10,b,steel);
    if(low)continue;
    for(const sign of sides){
     p(sign*l*.302,f+h*.48,0,.056,h*.93,b+.021,iron);
     p(sign*l*.302,f+h+.007,0,.058,.017,b+.024,steel);
     p(0,f+h*.45,sign*b*.5,l*.207,.108,.041,tar);
     p(0,f+h*.49,sign*(b*.5+.02),l*.216,.04,.049,zinc);
     p(sign*(l*.5-.045),f+.062,0,.098,.121,b+.037,steel);
    }
    p(l*.146,f+h*.64,b*.5,.131,.099,.038,white);
    if(cap&&(!stack||layer))p(.02,f+h+.019,-.027,l*.93,.044,b*.905,salt);
   }
 }
 chest(X+.36,Z+D*.5+.922,1.92,1.08,.803,.047,0x826647,true);
 chest(X-W*.5-.482,Z+.70,.686,1.15,.660,-.044,0x595651,false);
 chest(-46.21,-4.33,1.211,1.08,.74,-.102,0x584e42,true,true);
 chest(-47.50,-4.02,.952,.90,.808,.091,0x695446,false);
 // Checkpoint, east-facing insulated door and side observation window.
 const d=plane(X+W*.5,Z+.6,Math.PI*.5);
 d(0,1.151,.103,.917,2.191,.114,slate);
 d(0,1.644,.167,.652,.626,.059,tar);
 d(0,1.651,.199,.572,.526,.015,0x484f51);
 d(0,2.305,.212,1.288,.109,.469,zinc);
 d(0,2.373,.204,1.233,.036,.418,salt);
 d(0,.079,.172,1.09,.16,.469,iron);
 d.solid(0,.173,1.09,.411,.246);
 if(!low){
   d(0,.454,.17,.792,.447,.026,steel);
   d(-.318,1.02,.182,.126,.296,.043,iron);
   d(-.278,1.089,.226,.201,.036,.075,alum);
   d(.76,1.186,.076,.166,.338,.157,iron);
   d.led(.76,1.273,.161,.103,.049,.021,0xd9ac6e);
   d(1.930,1.245,.109,2.197,.089,.184,alum);
   for(const i of [1.036,1.691,2.476,3.045])d(i,1.814,.086,.064,1.061,.105,zinc);
   d(1.394,1.89,.051,.597,.54,.031,0x53616a);
   d(2.079,1.891,.051,.684,.536,.031,0x4c5a64);
   d(2.754,1.891,.051,.459,.536,.031,0x47545b);
 }
 // A narrow grab rail and the shaded side of the weatherproof booth.
 const back=plane(X-W*.5,Z,-Math.PI*.5);
 back(0,1.24,.045,D-.16,.082,.139,slate);
 if(!low){
   for(const u of [-2.00,-.87,.25,1.362,2.21]){
     back(u,1.817,.078,.064,1.091,.12,zinc);
   }
   for(const u of [-1.434,-.31,.812,1.787])
    back(u,1.825,.048,u>1?.722:1.01,.855,.022,u>0?0x465159:0x3f494f);
   back(-1.127,.718,.046,1.412,.542,.111,iron);
   for(let j=0;j<5;j++)back(-1.127,.524+j*.094,.12,1.326,.061,.063,steel);
   for(const e of [0,1])d(-1.138,1.087+.614*e,.079,.054,.053,.184,zinc);
   d(-1.138,1.394,.175,.055,.685,.051,zinc);
   d(-1.645,.68,.028,.871,.113,.074,slate);
   // The two opaque returns sit behind the door pane and weather gasket.
   for(const e of sides)d(e*.301,1.646,.216,.038,.58,.041,iron);
   d(.004,1.353,.215,.632,.053,.048,steel);
   d(.004,1.932,.215,.634,.041,.048,steel);
 }
 // A utility cheek extends from the positive curb to the off-centre fascia.
 // The pairs of red gate booms still pivot on the true approach grade.
 const end=gz+gd*.5,cheek=(end+5.57)*.5;
 const neck=plane(gx,cheek,0,0);
 neck(0,(gt+1.31)*.5,0,2.916,gt-3.24,end-5.57,steel);
 neck(0,2.67,0,3.06,.73,end-5.48,iron);
 neck.solid(0,0,3.065,end-5.469,gt);
 const s=plane(X,Z+D*.5,0);
 s(0,1.241,.101,W-.019,.115,.213,zinc);
 s(0,2.274,.114,W-.058,.088,.271,steel);
 s(0,.291,.012,W-.041,.433,.081,iron);
 if(!low){
   for(const i of [-.960,-.264,.941])s(i,1.763,.088,.059,1.039,.107,zinc);
   s(-.615,1.781,.048,.568,.832,.021,0x48535d);
   s(.343,1.781,.048,1.117,.832,.021,0x34414a);
   s(-.506,.811,.055,.852,.461,.124,tar);
   for(let j=0;j<5;j++)s(-.506,.659+j*.078,.137,.804,.051,.08,steel);
   s(.551,.848,.042,.705,.47,.096,slate);
   s(.551,.906,.101,.379,.082,.03,white);
   s(0,2.217,.219,W-.22,.038,.031,iron);
   // A louvred extractor and insulated bridging duct sit clear of the stack.
   box(X+.24,floor+3.304,Z-1.02,1.205,.296,.972,steel);
   box(X+.24,floor+3.49,Z-1.02,1.313,.084,1.039,zinc);
   box(X+.24,floor+3.561,Z-1.02,1.237,.07,.953,salt);
   for(let j=0;j<4;j++)box(X+.857,floor+3.224+j*.061,Z-1.02,.059,.033,.809,iron);
   box(X+.17,floor+3.248,Z-.01,.271,.184,1.192,zinc);
   box(X-.22,floor+3.248,Z+.558,.998,.184,.228,steel);
   box(X-.58,floor+3.248,Z+.82,.214,.184,.462,steel);
 }
 // Threaded hangers bridge the gap from the canopy to the existing trough.
 for(const k of [-2.96,0,2.96])box(gx-.11,gt-1.049,k,.216,.213,.129,iron);
 // Ramp retaining walls: cap follows the rise, and the lower edge stays
   // behind the vehicle lane, alongside the existing curb.
   for(const sign of sides){
    const u=-63.065,v=gx-1.50,h=sign>0?2.77:4.82, dh=sign>0?.69:.34;
    const mid=(u+v)*.5,near=sign*5.727,face=sign*5.624,span=v-u;
    const tilt=Math.atan2(dh,span);
    box(mid,(h-dh)*.49,near,span,h-dh,.287,iron);
    box(mid,h-dh-.127,near,Math.hypot(span,dh),dh+.256,.269,steel,0,tilt);
    box(mid,h-dh*.5+.03,near,Math.hypot(span,dh)+.049,.121,.35,zinc,0,tilt);
    box(mid,h-dh*.5+.103,near,Math.hypot(span,dh)-.014,.041,.311,salt,0,tilt);
    box(u,.5*(h-dh+.187),near,.212,h-dh+.185,.328,slate);
    box(u,h-dh+.206,near,.244,.073,.355,salt);
    if(!low&&sign<0)for(let k=1;k<4;k++){
      const e=k*.25;
      box(u+span*e,(h-dh+e*dh)*.5,face,.077,h-dh+e*dh,.143,slate);
    }
   }
 if(!low){
   for(const side of sides){
    const rib=plane(gx,cheek,0,0);
    rib(side*1.437,4.477,0,.169,4.319,end-5.49,iron);
    rib(side*1.489,4.443,0,.130,3.847,end-5.82,zinc);
    for(let l=0;l<3;l++)rib(side*1.55,3.227+1.109*l,0,.071,.055,end-5.737,iron);
    rib(side*1.516,gt-.007,gz-cheek,.111,.251,gd+.04,iron);
    rib(side*1.507,gt+.127,gz-cheek,.149,.052,gd+.052,zinc);
   }
   for(let l=0;l<3;l++)neck(0,3.267+1.054*l,(end-5.56)*.5,2.815,.06,.095,iron);
   for(const side of sides)neck(side*1.44,4.431,(end-5.56)*.5,.14,4.237,.228,iron);
   // Columns shield the overhead clearance strip at the street mouth.
   const mouth=plane(gx-1.606,0,-Math.PI*.5,gt-7.28);
   mouth(0,6.658,.044,5.12,.531,.12,iron);
   mouth(0,6.658,.133,5.052,.49,.138,tar);
   mouth(0,6.972,.091,5.19,.146,.331,zinc);
   for(let j=0;j<12;j++)mouth.led(-2.176+j*.396,6.688,.217,.286,.117,.037,j%4===2?0x855b38:0xd29951);
   for(const a of sides){
    mouth(a*4.24,6.574,.065,1.86,.066,.147,0x505050);
    mouth(a*5.221,4.598,.082,.502,2.498,.091,iron);
    for(let j=0;j<4;j++)mouth(a*5.226,4.873+j*.196,.148,.418,.092,.069,brass);
   }
 }
}
