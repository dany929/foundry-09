// Local inspection landing at the eastern metering shed. Dimensions are
// authored in metres; the visible stair and the walking surface are one datum.
export const landingWidth=2.04,landingDepth=.68,rise=.185,run=.28,risers=7;
const toeDepth=landingDepth+(risers-1)*run;
export function meterLanding(x,z,d){
 const face=z+d*.5,center=x-.27;
 return {face,center,top:rise*risers,toe:face+toeDepth,
         left:center-.5*landingWidth,right:center+.5*landingWidth};
}
export function meterFootprint(x,z,d){
 const a=meterLanding(x,z,d);
 return [a.center,(a.face+a.toe)*.5,landingWidth+.16,toeDepth,0];
}
export function meterGround(x,z,d){
 const {face,toe,top,left,right}=meterLanding(x,z,d);
 // Match actual flat, continuous riser tops; do not let under-stair
 // or shoulder footprints inherit the high landing.
 return (wx,wz)=>wx>=left-.057&&wx<=right+.057&&wz>=face-.001&&wz<=toe+.001
   ? Math.max(rise,top-rise*Math.max(0,Math.ceil((wz-face-landingDepth)/run-1e-7)))
   : undefined;
}
export function meterFacade({box,beam,block,registerGround},x,z,w,d,h){
 const a=meterLanding(x,z,d),{face,toe,top,center,left,right}=a;
 const concrete=0x9a9893, nosing=0x7e7e79, seam=0x666766, metal=0x777473, door=0x524f4b;
 const Q=(x,y,offset,w,h,d,t,amt=.035)=>box(x,y,face+offset,w,h,d,t,0,0,0,amt);
 // Enclosed utility access. The button panel, frame and vent are service
 // hardware fixed to the masonry, not an alleged enterable interior.
 Q(x,.40,.022,w-.09,.8,.12,0x868581);
 Q(x,h-.32,.073,w-.028,.35,.15,0xa8a7a3);
 Q(x,h-.52,.058,w-.082,.062,.145,seam);
 Q(x,4.66,.039,w-.54,.15,.113,0x8c8981);
 Q(center,top+1.059,.075,1.45,2.104,.12,0x676563);
 Q(center,top+1.083,.146,1.236,2.08,.041,door);
 for(const s of [-1,1])Q(center+s*.685,top+1.073,.169,.102,2.148,.086,metal);
 Q(center,top+2.137,.166,1.458,.10,.12,0x918b82);
 Q(center+.360,top+1.006,.181,.178,.074,.040,0x9b8a67);
 Q(center+.935,top+1.108,.103,.215,.186,.086,0x8a6e43);
 // Supported drip flange; no back-projected floating trim.
 Q(center,top+2.214,.165,1.72,.093,.330,0xa09d97);
 Q(x+.27,4.29,.129,1.89,.69,.292,0xa5a3a0);
 for(let k=0;k<5;k++)Q(x+.27,4.06+k*.107,.286,1.65,.035,.046,seam);
 for(const s of [-1,1])Q(x+s*(w*.5-.16),3.08,.100,.29,6.16,.25,0x979591);
 // Seat each solid on grade. Adjacent treads touch at exactly one face;
 // no overlapping overlay polygons or buried floating stair.
 const slab=(lo,hi,y,i)=>Q(center,.5*y,.5*(lo+hi),landingWidth+.114,y,hi-lo,
        i%2?concrete:0x92908a,.09);
 slab(0,landingDepth,top,risers);
 for(let i=0;i<risers-1;i++){
   const y=(risers-1-i)*rise,L=landingDepth+i*run,R=L+run,d=.035;
   slab(L,R-d,y,i);
   Q(center,0.5*(y-.051),R-d*.5,landingWidth+.114,y-.051,d,concrete);
   Q(center,y-.0255,R-d*.5,landingWidth+.114,.051,d,nosing);
 }
 // Handrails are rooted in the top surfaces and share a continuous run.
 // Each solid narrow collision segment follows its same bearing interval.
 for(const xx of [left,right]){
   const rr=.91, breakZ=face+landingDepth, k=(top-rise)/(toe-breakZ);
   for(const L of [face+.185,breakZ+.031,breakZ+2.43*run,toe-.061]){
      const y=meterGround(x,z,d)(xx,L);
      box(xx,y+rr*.5,L,.067,rr,.066,metal);
      box(xx,y+.025,L,.124,.05,.123,nosing);
   }
   beam(xx,top+rr,face+.163,xx,top+rr,breakZ,.061,metal);
   beam(xx,top+rr,breakZ,xx,rise+rr,toe-.032,.061,metal);
   block(xx,(face+.163+breakZ)*.5,.07,breakZ-(face+.163),top+.08,top+rr+.04);
   for(let i=0;i<risers-1;i++){
     const A=breakZ+i*run,B=A+run, y=top-k*(B-breakZ);
     block(xx,(A+B)*.5,.071,run,Math.max(rise,y)-.05,top-k*(A-breakZ)+rr+.037);
   }
 }
 registerGround?.(meterGround(x,z,d));
}
