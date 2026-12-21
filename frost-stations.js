// Power storage silos on the outer service belt. Views toward either end
// resolve to actual capped towers behind the roads, not a panorama.
export function frostStation({box,pipe,block,light,metal,plinth,compact},x,z,w,d,h,sequence){
 const east=x>0, k=(sequence%3),bay=w*(.23+.052*k),low=3.64;
 const concrete=[0x8c8987,0xa19d9a,0x969390][k],rim=0xafaeac,soot=0x605e5b;
 const glass=0x474d53, slab=0x777776,slate=0x636566;
 const pair=[-1,1],sgn=east?-1:1;
 // Full-height plinth protects the service side of the riser.
 block(x,z,w+.77,d+.77,-.1,h+.5);
 box(x,low*.5,z,w,low,d,plinth);
 const fz=z+d*.5,ax=x+sgn*(w-bay)*.5,bx=x-sgn*bay*.5;
 const width=w-bay,t=h-(3.15+k*2.28);
 box(ax,(low+h)*.5,z,bay,h-low,d,concrete);
 box(bx,(low+t)*.5,z-.525,width,t-low,d-1.05,0x8d8b89);
 // Only two deep slots in the main flank: restraint helps it read at 250m.
 for(const s of pair){
   box(ax+s*(bay*.5-.485),(h+low)*.5,fz+.081,.369,h-low,.162,plinth);
   box(ax+s*(bay*.5-.481),h+.105,fz+.083,.413,.216,.185,rim);
 }
 const levels=Math.max(4,Math.round((t-low-.91)/3.34)),step=(t-low-.91)/levels;
 // Tall machine houses: keep the already-established surveyed bay and
 // riser envelope. From a distance two actual multi-storey pump-access
 // shelves express the machinery volume, rather than apartment stripes.
 // Existing mesh call order is preserved to keep seeded neighbors stable.
 const machineTower=h>=57;
 const transferStart=Math.round(levels*(.19+.017*k));
 const transferEnd=transferStart+Math.max(2,Math.round(levels*.13));
 const returnStart=Math.round(levels*(.64-.018*k));
 const returnEnd=returnStart+Math.max(2,Math.round(levels*.12));
 const isShelf=i=>(i>=transferStart&&i<transferEnd)||(i>=returnStart&&i<returnEnd);
 const allotment=Math.ceil(levels/2);
 const seatSlots=(from,to)=>{
   const m=to-from,out=[];
   for(let floor=from;floor<to;floor++){
     const n=Math.floor(allotment/m)+(floor-from<allotment%m?1:0);
     // Cut both ends of each upright louver set back from the actual
     // transfer sill above and below: blade envelope ~160 mm tall.
     const shelfTop=low+floor*step+.28+(floor===from?.245:.1055);
     const below=shelfTop+.168, above=low+(floor+1)*step-.166;
     const pitch=Math.min(.54,(above-below)/Math.max(1,n-1));
     for(let j=0;j<n;j++)out.push((below+above)*.5+(j-(n-1)*.5)*pitch);
   }
   return out;
 };
 const ventSeats=machineTower&&!compact?seatSlots(transferStart,transferEnd).concat(seatSlots(returnStart,returnEnd)):null;
 box(bx,low+.5*(t-low-.91),fz-1.033,width-.74,t-low-.91,.034,machineTower?0x3b3e40:glass);
 for(let i=0;i<levels;i++){
   const y=low+(i+.50)*step;
   if(!machineTower)box(bx,y,fz-.824,width-.75,step*.61,.384,i%5===0?plinth:concrete);
   else if(isShelf(i)) {
     // Dark louver backing at fz-1.033 remains; these actual lower sills
     // don't turn the equipment deck into a see-through hole or add glow.
     const topOfRetainingSill=i===transferStart||i===returnStart;
     box(bx,low+i*step+.28,fz-.718,width-.75,topOfRetainingSill?.49:.211,.434,topOfRetainingSill?plinth:slab);
   }else {
     // Tall sealed panel in front of storage and heat exchange volume.
     // Clearance for service width only at the grouped mechanical bands.
     box(bx,y,fz-.787,width-.75,step-.059,.384,i%5===0?0x868783:0x94918c);
   }
   if(i%5===0){
     // Existing cap count; tie to the actual spandrel where present.
     if(!machineTower)box(bx,y+step*.305,fz-.731,width-.75,.07,.629,rim);
     else box(bx,low+i*step+.100,fz-.729,width-.75,.08,.614,isShelf(i)?plinth:rim);
   }
   if(!compact&&i%2===0){
     if(!machineTower) {
       box(ax,y+.13,fz+.082,bay*.43,.213,.164,soot);
       box(ax,y-.008,fz+.115,bay*.43,.063,.23,0x90918e);
     }else{
       // Reassign the two repeated decorative riser marks to a practical
       // louver: dense horizontal blades behind the existing outer piers,
       // opaque back pan behind. The real rain-facing profile falls outwards.
       // Same two instances in the same call order per even level, no new batch.
       for(let j=0;j<2;j++){
         // The tilted blade is wholly behind the back of every middle
         // pier (front max fz-0.779, pier rear fz-0.752) and held ahead of
         // the existing opaque vent pan. It is deliberately not a
         // coplanar stripe, contact illusion, or pierced solid.
         box(bx,ventSeats[i+j],fz-.895,width-.974,.078,.219,0x797a76,0,0,.419);
       }
     }
   }
 }
 const mull=Math.ceil(width/3.319);
 for(let i=0;i<=mull;i++){
   const q=bx+(i/mull-.5)*(width-.43);
   const paneEdge=i===0||i===mull;
   const spine=machineTower&&(i===Math.round(mull*.33)||i===Math.round(mull*.66));
   const depth=paneEdge?.665:spine?.367:.247;
   box(q,low+(t-low-.52)*.5,fz-.385-.5*depth,spine?.417:.119,t-low-.52,depth,spine?0x999895:plinth);
 }
 // Vertical spine and service cladding on the two side elevations.
 // A short return parapet breaks the uniform top on the downwind end.
 for(const side of pair){
   const face=x+side*w*.5,high=side===sgn?h:t,span=d-(side===sgn?0:1.05),cen=z+(span-d)*.5;
   const riser=high-low;

   const n=Math.ceil(span/5.48);
   for(let i=0;i<=n;i++)box(face+side*.155,low+riser*.5,cen+(i/n-.5)*(span-.73),.31,riser,.459,concrete);
   const pitch=(span-.73)/n;
   for(let j=0;j<n;j++){
     const m=cen+((j+.5)/n-.5)*(span-.73);
     box(face+side*.0225,low+riser*.5,m,.045,riser,pitch-.459,j+1<.72*n?slate:concrete);
   }
   for(let i=1;i<5;i++)for(let j=0;j<n;j++){
      const u=((j+.5)/n-.5)*(span-.73);
      box(face+side*.1015,low+riser*i/5,cen+u,.113,.277,pitch-.459,plinth);
   }
   box(face+side*.165,high+.114,cen,.354,.229,span,rim);
   box(x+side*.198*w,low*.5,fz+.024,1.91,low,.048,slate);
   box(x+side*.198*w,low*.839,fz+.159,2.31,.229,.253,light);
 }
 // Cap plates, real ducts and intake grating. Wall ribs extend to the
 // same slabs so nothing hangs on an image-plane skyline.
 for(const [mx,my,dx,span] of [[bx,t,width,d-1.05],[ax,h,bay,d]]){
   const mz=z-(d-span)*.5;
   box(mx,my+.072,mz,dx-.07,.144,span-.033,0xc0c1c4);
   for(const side of pair)box(mx,my+.197,mz+side*(span*.5-.21),dx-.094,.124,.333,rim);
   const sw=Math.min(dx*.68,3.50),px=mx-(dx-sw)*.28;
   box(px,my+.606,mz,sw,.924,4.45,plinth);
   box(px,my+1.107,mz,sw+.123,.078,4.56,0xbcbebf);
   box(px,my+1.177,mz,sw-.357,.062,3.754,metal);
   if(!compact)for(let j=0;j<10;j++)box(px,my+1.239,mz+(j-4.5)*.356,sw-.357,.062,.058,rim);
   if(my===h){
     pipe(mx,my+1.182,mz-span*.31,.073,2.076,metal);
     pipe(mx,my+.288,mz-span*.31,.219,.286,soot);
   }
 }
}
