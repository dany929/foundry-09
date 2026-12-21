import {BRIDGE_FRAME_GLSL} from './bridge-registration.js';

// Contact is measured from the bearing profile after its registered taper.
// t is the casting station, i the transverse offset, h the elevation (metres).
// Cross straps fold over both real arrises. Longitudinal stops terminate just
// before each strap, not floating at the original uncorrected design height.
export function seatCoping(Q,rings,rib,side,inboard,snow) {
 const span=(t0,t1)=>{
   const a=Q(0,t0,0),b=Q(0,t1,0);
   return Math.hypot(b[0]-a[0],b[2]-a[2]);
 };
 function profile(t) {
   let k=1;
   while(k<rib.length-1&&rib[k][0]<t)k++;
   const a=rib[k-1],b=rib[k],d=span(a[0],b[0]),u=span(a[0],t)/d;
   const mix=i=>a[i]+(b[i]-a[i])*u;
   const pitch=(b[3]-a[3])/d;
   return {t,i:mix(1),low:mix(2),top:mix(3),half:mix(4)*.5,cut:mix(5),
     lift:Math.hypot(1,pitch),rise:(b[3]-a[3])/(b[0]-a[0])};
 }
 const breaks=[];
 for(const t of inboard?[12.48,19.21,25.50]:[5.70,12.48,19.21,25.50]){
   const pitch=profile(t),half=.0335/Math.hypot(1,pitch.rise);
   const ends=[profile(t-half),profile(t+half)];
   breaks.push([t-half-.007,t+half+.007]);
   // The width faces run parallel to the as-built tangent; the two visible
   // corners are true mitered steel, backed into a 1.5mm bedding rebate.
   function loop(j,kind,y) {
     const pt=(a,d)=>{
       const outer=a.i+j*a.half;
       if(kind==='crown')return Q(outer+j*(-a.cut+.4142*d),a.t,a.top+d*a.lift);
       if(kind==='roll')return Q(outer+j*d,a.t,a.top-a.cut+.4142*d);
       return Q(outer+j*d,a.t,y??(a.low+a.cut+.025));
     };
     return [pt(ends[0],-.0015),pt(ends[1],-.0015),pt(ends[1],.031),pt(ends[0],.031)];
   }
   if(t===25.50){
     rings([loop(-1,'crown'),loop(1,'crown')],'#b5b1a8');continue;
   }
   const shoulder=j=>{
     const main=[loop(j,'roll'),loop(j,'crown')];
     if(j===side&&t===19.21){
       rings([loop(j,'wall'),loop(j,'wall',11.928)],'#6c6660');
       return [loop(j,'wall',13.996),...main];
     }
     return [loop(j,'wall'),...main];
   };
   rings([...shoulder(-1),...shoulder(1).reverse()],'#625e5b');
 }
 // Folded cap flanges, inset at least 45mm inside the narrowest bevel.
 function stop(start,end,j,w,h,paint){
   let cuts=[start];
   for(const [a,b] of breaks)if(a>start&&b<end)cuts.push(a,b);
   cuts.push(end);
   const elev=profile((start+end)*.5).lift*h;
   const shape=t=>{
     const r=profile(t),centre=r.i+j*(r.half-r.cut-.045-w*.5);
     const pt=(u,v)=>Q(centre+u,t,r.top+v),edge=.009;
     return [pt(-w*.5,-.0015),pt(-w*.5,elev-edge),pt(-w*.5+edge,elev),
       pt(w*.5-edge,elev),pt(w*.5,elev-edge),pt(w*.5,-.0015)];
   };
   for(let i=0;i<cuts.length;i+=2)rings([shape(cuts[i]),shape(cuts[i+1])],paint);
 }
 for(const [j,colour] of [[-1,snow[0]],[1,snow[1]]]){
   if(inboard){
     for(let k=1;k<=5;k++)stop(rib[k-1][0]+.004,rib[k][0]-.004,j,.141,.050,k<=2?'#a09c91':colour);
   }else stop(2.025,10.785,j,.251,.054,colour);
   stop(12.26,26.641,j,j===side?.352:.157,.058,j===side?'#d1d3d6':'#bcbfc4');
 }
 // The inspection plate stays level. Its rear face keys 12 mm into the pour.
 return (t,y,d=0)=>{
   const r=profile(t);
   return Q(r.i+side*(r.half+.046+d),t,y);
 };
}

// A line at y=10 is a real wet ledge only where the podium or viaduct
// physically meets it. The apron is lower, and the final ramp descends.
export const CONTACT_FIELD=BRIDGE_FRAME_GLSL+`
 float f09WalkingSurface(vec2 xz, float y) {
   float low=abs(y-2.30),high=abs(y-10.);
   float x=xz.x,z=xz.y;
   if(high>.94 && z<114.8)return low;
   float sd=max(abs(x)-40.5,max(-z-23.6,z-36.));
   sd=max(sd,dot(abs(xz)-vec2(40.5,8.2),vec2(.79130,.61143)));
   sd=max(sd,dot(vec2(abs(x),z)-vec2(14.,36.),vec2(.64736,.76218)));
   float d=length(vec2(high,max(0.,sd-.164)));
   float beam=max(max(f09DeckStations.x-z,z-f09DeckStations.z),max(f09DeckEdges.x-x,x-f09DeckEdges.y));
   float ramp=f09DeckY(z);
   return min(low,min(d,length(vec2(y-ramp,max(0.,beam-.185)))));
 }
`;
