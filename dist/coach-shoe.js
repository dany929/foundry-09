// Ground shoes for the four generic precast spars only. The proprietary
// carriage, the mirrored outer heel and the splayed rear heel have their
// own load paths. The actual concrete geometry is not altered.
export function coachShoe({rib,side,arm,Q,tube,next}){
 next('metal');
 // Both midspan and toe are linear between actual authored ring sections,
 // including the deep NW soffit. Flat part of the bottom facet is more
 // than 3.0m wide over the contact interval, outside of its chamfers.
 function section(t){
   let k=1;while(k<rib.length-1&&rib[k][0]<t)k++;
   const a=rib[k-1],b=rib[k],u=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));
   return [a[1]+u*(b[1]-a[1]),a[2]+u*(b[2]-a[2])];
 }
 const y0=2.289,y1=2.49;
 const line=(ts,shift,low,high,width,chamfer,paint)=>{
   arm(ts.map(t=>{const [v,b]=section(t);return [t,v+shift,low(b),high(b),width,chamfer]}),paint);
 };
 const base=()=>y1,tops=b=>b,padFloor=b=>b-.046,flangeFoot=b=>b-.25;
 const plateT=[22.83,26.66,27.38,28.78];
 line(plateT,0,()=>y0,base,4.50,.050,'#58585c');
 const upper=[23.64,26.66,27.23];
 // The knuckle in the shoe matches the actual underside change at 26.66m:
 // the bed is a saddle rather than two surfaces cutting through one another.
 line(upper,0,padFloor,tops,2.70,.012,'#313137');
 line(upper,0,flangeFoot,padFloor,2.98,.044,'#626168');
 for(const v of [-.88,.88]){
   line([23.76,26.66,27.14],v,base,flangeFoot,.30,.041,'#404047');
 }
 // Double-web box shoe with recessed transverse diaphragms. Their sides
 // terminate on the inner web faces; they do not pass through either web.
 for(const t of [24.02,25.91,26.91]){
   line([t-.053,t+.053],0,base,b=>b-.34,1.46,.024,'#47474c');
 }
 for(const d of [-1,1])for(let j=0;j<3;j++){
   const t=26.9+j*.6,axis=8.14*side+d*1.65;
   // Nuts start at the bearing bed. Pitch is identical on deep/shallow shoes.
   tube(Q(axis,t,y1),Q(axis,t,2.81),.114,'#6d6d70',6);
 }
}
