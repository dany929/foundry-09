// Two station-side actuators share one casting schedule. At walking
// height only the bottom tier (real front z27.935) is under the person.
// Emit geometric and collision footprints from the same dimensions.
export function actuatorFoot({x,box,collide,palette}){
 const {base,head,cap}=palette;
 for(const [bottom,z,width,height,depth,colour,chamfer] of [
   [10,30.58,4.49,3.71,5.29,base,.31],
   [12.87,30.66,4.88,2.10,5.52,head,.35],
   [14.97,30.66,4.83,.18,5.47,cap,.33],
 ]){
   box(x,bottom,z,width,height,depth,colour,chamfer);
   const a=x-width/2,b=x+width/2,l=z-depth/2,r=z+depth/2;
   collide(a+chamfer,l,b-chamfer,r,bottom,bottom+height);
   // The native solver takes AABBs. Only the two 31–35cm chamfers
   // need approximation, bounded by 9cm at any given x.
   const n=4;
   for(let i=0;i<n;i++){
     const a0=chamfer*i/n,a1=chamfer*(i+1)/n,g=chamfer-a1;
     collide(a+a0,l+g,a+a1,r-g,bottom,bottom+height);
     collide(b-a1,l+g,b-a0,r-g,bottom,bottom+height);
   }
 }
 // The side-mounted hardware and snow lip are wider than the bare
 // casting. Preserve their existing protected envelope behind the nose,
 // not the former 3.935 metres of empty entry floor in front of it.
 collide(x-2.45,30.58-5.29/2+.31,x+2.45,33.42,10,15.15);
 // Retain the upper machinery envelope above the head; this is not a
 // new underpass or a drive-through extension of the straight bridge.
 collide(x-2.45,24,x+2.45,33.42,15.15,31);
}
