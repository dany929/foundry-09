// Forward-east carriage, metres along (t), across (v) and above grade.
// A common pressure plane carries both the rolled shield and its seal.
export function eastSlide(Q,next,beam,tube,rings,collide,conduit=rings){
 const p=(t,v,h)=>Q(v,t,h);
 const section=([t,l,r,b,u,c])=>[[l+c,u],[r-c,u],[r,u-c],[r,b+c],
                 [r-c,b],[l+c,b],[l,b+c],[l,u-c]].map(([v,y])=>p(t,v,y));
 const run=(rows,col)=>rings(rows.map(section),col);
 const box=(a,b,l,r,y,h,c,col)=>run([[a,l,r,y,h,c],[b,l,r,y,h,c]],col);
 const raw='#77787e',coat='#505159',rim='#99989a',dark='#2c2e34',seal='#15171d';
 const hood=(t,v)=>20.925-Math.max(0,t-14.96)*.824+.036*v;
 const toe=(t,v)=>11.55925-(t-25.433)*.389+.0075*v;
 const sleeper=t=>9.909-(t-25.433)*.891;
 const floor=t=>12.28-(t-14.96)*.66;
 next('metal');
 // A single shear web sits flush between the rails. Its crown steps down
 // under the hinge knuckle. The rear return is buried in the drum socket.
 const stations=[4.07,11.72,14.96,24.194,24.235,25.433,28.103];
 const top=(t,v)=>t<=24.194?hood(t,v)-.744:t===24.235?12.051:sleeper(t);
 const base=t=>t<=11.72?14.95-(t-4.07)*(1.31/7.65):t<14.96?13.64:floor(t);
 rings(stations.map(t=>{
   const a=-4.78,b=1.83,h=base(t);
   return [[a+.136,top(t,a+.136)],[b-.136,top(t,b-.136)],
          [b,top(t,b)-.136],[b,h+.144],[b-.144,h],
          [a+.144,h],[a,h+.144],[a,top(t,a)-.136]].map(([v,y])=>p(t,v,y));
 }),'#303239');
 box(27.41,30.17,-4.64,1.69,2.289,2.49,.046,coat);
 run([27.41,28.103].map(t=>[t,-4.38,1.482,2.49,floor(t),.09]),dark);
 box(28.103,30.17,-4.38,1.482,2.49,4.055,.103,dark);
 // Deep edge runners. The open cheek castings at the two ends are part
 // of the profile, not black rectangles applied to continuous solid rails.
 for(const side of [-1,1]){
   const far=side>0,centre=far?2.386:-5.336;
   const path=[[4.11,15.32,20.41],[14.96,12.28,far?20.14:20.52],
      [23.49,6.87,far?13.08:13.46],[28.60,2.77,far?8.09:6.974],
      [far?30.47:30.02,2.48,far?6.911:5.734]];
   run(path.map(([t,b,h])=>[t,centre-.556,centre+.556,b,h,.091]),'#2f3035');
   for(const d of [-.373,.373]){
     run(path.map(([t,b,h])=>[t,centre+d-.069,centre+d+.069,h,h+.104,.026]),d>0?'#727479':'#606268');
   }
   const a=28.60,b=path.at(-1)[0];
   box(a,b,centre-.626,centre+.626,2.289,2.48,.047,'#50525b');
   run([[a,centre-.51,centre+.51,2.48,2.77,.067],
        [b-.386,centre-.51,centre+.51,2.48,2.48+.29*.386/(b-a),.021]],'#42454a');
 }
 // The folded hem follows both chamfers of the shield continuously.
 function cover(rows,fn,margin,base,height,c,col){
   const profile=([t,s,e])=>{
     const l=s-margin,r=e+margin;
     return [[l+c,height],[r-c,height],[r,height-c],[r,base+c],
        [r-c,base],[l+c,base],[l,base+c],[l,height-c]].map(([v,h])=>p(t,v,fn(t,v)+h));
   };
   rings(rows.map(profile),col);
 }
 const head=[[5.2,-3.46,.967],[14.96,-3.46,.967],[22.37,-3.29,.818],[23.44,-2.309,-.031]];
 cover(head,hood,.473,-.744,-.424,.053,'#494b51');
 cover(head,hood,.292,-.424,-.153,.041,seal);
 cover(head,hood,.161,-.153,0,.071,'#70717a');
 for(let side of [1,2]){
    const lip=head.map(r=>[r[0],r[side]-.039,r[side]+.039]);
    cover(lip,hood,0,0,.072,.015,rim);
 }
 // Shallow zinc strap on the end saddle. Four rounded hinge tongues are
 // interleaved with three narrower sliding links on an exposed short pin.
 const hinge=[[23.44,-4.41,1.21],[23.81,-4.24,1.04],[24.194,-4.153,.947]];
 cover(hinge,hood,0,-.744,-.194,.061,'#66676e');
 cover(hinge.slice(1),hood,.056,-.194,-.038,.042,'#8c8c93');
 const shaft=(a,b,r,col)=>tube(p(24.57,a,12.716),p(24.57,b,12.716),r,col,16);
 const arc=(v,r,side)=>Array.from({length:9},(_,j)=>{
   const a=Math.PI*j/8;
   return p(24.57+side*r*Math.sin(a),v,12.716+r*Math.cos(a));
 });
 const cheek=(l,r)=>{
   const face=v=>[p(24.194,v,hood(24.194,v)-.291),...arc(v,.339,1),p(24.194,v,hood(24.194,v)-.659)];
   rings([face(l),face(r)],'#53555e');
 };
 let start=-3.147;
 for(let i=0;i<3;i++){
   const a=-2.284+i*1.019,b=a;
   cheek(start,a-.228);
   shaft(a-.228,a-.182,.159,seal);shaft(a+.182,a+.228,.159,seal);
   const flap=s=>{
     const v=b+.148*s,h=toe(25.433,v);
     const r=.286;
     const touch=(dh,sign)=>Math.atan2(dh,.863)+sign*Math.acos(r/Math.hypot(.863,dh));
     const u=touch(h-.074-12.716,1),w=2*Math.PI+touch(h-.64-12.716,-1);
     const turn=Array.from({length:10},(_,j)=>{
       const angle=u+(w-u)*(j/9);
       return p(24.57+r*Math.cos(angle),a+.182*s,12.716+r*Math.sin(angle));
     });
     return [p(25.433,v,h-.074),...turn,p(25.433,v,h-.64)];
   };
   rings([flap(-1),flap(1)],raw);
   start=a+.228;
 }
 cheek(start,.233);
 for(let [a,d] of [[-3.147,-1],[.233,1]]){
   shaft(a,a+d*.071,.244,'#40434a');
   shaft(a+d*.071,a+d*.139,.142,raw);
 }
 // Tapered lower link. Its rising lower corner leaves the full journal
 // exposed. A level 86 cm seat makes contact at the crown of the sleeve.
 const side=(t,y)=>-3.12+.233*(t-25.433)+.073*(y-10.951);
 const lower=[[25.433,9.909],[29.069,6.669],[29.929,6.669],[30.943,8.277]];
 rings(lower.map(([t,y])=>{
   const v=(side(t,0)+.073*(toe(t,0)-.519))/(1-.073*.0075);
   const u=.11-.111*(t-25.433),roof=w=>toe(t,w)-.519;
   return [[v+.094,roof(v+.094)],[u-.094,roof(u-.094)],[u,roof(u)-.094],[u,y+.103],
        [u-.103,y],[side(t,y)+.103,y],[side(t,y+.103),y+.103],[side(t,roof(v)-.094),roof(v)-.094]]
     .map(([w,h])=>p(t,w,h));
 }),'#2d2e33');
 const blade=[[25.433,-3.134,.11],[25.823,-3.091,.155],[31.055,-2.472,-.523],[31.253,-2.361,-.712]];
 cover(blade,toe,.103,-.519,-.179,.048,'#51535b');
 cover(blade,toe,0,-.179,0,.043,'#727680');
 const band=[blade[0],[25.763,-3.096,.148]];
 cover(band,toe,-.064,0,.109,.033,'#898a90');
 for(let edge of [1,2]){
   const lip=[band[1],...blade.slice(1)].map(r=>[r[0],r[edge]+(edge===1?.077:-.143),r[edge]+(edge===1?.143:-.077)]);
   cover(lip,toe,0,0,.042,.008,'#a3a3a8');
 }
 // Separate bronze sleeve sections and steel returns meet at their end
 // faces; no long buried axle cuts the web or passes through the cradle.
 const roll=(a,b,r,col,n=36)=>conduit([a,b].map(v=>Array.from({length:n},(_,j)=>{
   const angle=j*2*Math.PI/n;
   return p(29.482+r*Math.cos(angle),v,5.362+r*Math.sin(angle));
 })),col);
 roll(-4.78,-2.524,.288,'#484953',20);
 roll(-2.524,-2.398,1.263,'#585354');
 roll(-2.398,-1.54,1.307,'#ad987a');
 roll(-1.54,-1.488,1.288,'#897664');
 roll(-1.488,-.674,1.307,'#af987b');
 roll(-.674,-.622,1.288,'#897664');
 roll(-.622,.19,1.307,'#ac977c');
 roll(.19,.316,1.263,'#585354');
 roll(.316,1.83,.288,'#464650',20);
 // Four-sided slots, chamfered flanges and a short headed hold-down each.
 for(const side of [-1,1]){
   const far=side>0,a=far?30.47:30.02,b=far?33.65:32.79;
   const face=t=>far?.357+.431*(t-a):-6.017+.397*(t-a);
   const back=t=>far?2.942-.049*(t-a):-4.78+.361*(t-a);
   const rail=t=>far?6.911+.017*(t-a):5.734-.256*(t-a);
   const foot=t=>rail(t)-(far?2.078:1.913);
   function casting(u,v,lo,hi,col){
     run([u,v].map(t=>[t,face(t),back(t),lo(t),hi(t),.044]),col);
   }
   const low=t=>foot(t)+.25,high=t=>rail(t)-.23;
   casting(a,b,foot,low,'#595b64');
   casting(a,b,high,rail,coat);
   casting(a,a+.935,low,high,dark);
   casting(b-.52,b,low,high,dark);
   const t=b-.389,v=face(t)+.436;
   // The stepped bearing sits beneath the rear shoulder, leaving the
   // forward tie-down free to rise into the open slot.
   if(far){
     box(30.47,31.98,.65,2.502,2.286,2.47,.046,'#51545a');
     run([[30.47,.712,2.246,2.47,foot(30.47),.121],
          [31.42,.832,2.229,2.47,foot(31.42),.132],
          [31.86,1.13,2.22,2.47,foot(31.86),.108]],'#70727a');
   }
   const bolt=(l,h,r,col,n=8)=>tube(p(t,v,l),p(t,v,h),r,col,n);
   bolt(2.284,2.454,.356,'#484a50');
   bolt(2.454,2.684,.261,'#797775',6);
   bolt(2.684,foot(t)-.109,far?.216:.168,'#464852');
   const seat=Array.from({length:8},(_,j)=>{
     const d=t+.29*Math.sin(j*Math.PI/4),w=v+.29*Math.cos(j*Math.PI/4);
     return [d,w];
   });
   rings([seat.map(([d,w])=>p(d,w,foot(t)-.109)),
          seat.map(([d,w])=>p(d,w,foot(d)))],'#3c3c40');
 }
 // Pressed closure on the street-side shoe, behind the exposed bolt.
 run([[29.18,-6.643,-5.892,2.48,5.73,.082],[30.02,-6.472,-5.892,2.48,5.488,.083]],'#464852');
 run([[29.18,-6.696,-5.962,2.289,2.48,.04],[30.02,-6.525,-5.962,2.289,2.48,.04]],coat);
 function shoe(a,b,l,r){
   const steps=Math.ceil((b-a)/.58),rows=Math.ceil((r-l)/.58);
   for(let i=0;i<steps;i++)for(let j=0;j<rows;j++){
     const [x,,z]=p(a+(i+.5)*(b-a)/steps,l+(j+.5)*(r-l)/rows,0);
     collide(x-.395,z-.395,x+.395,z+.395,2,6.80);
   }
 }
 shoe(27.27,30.17,-4.75,1.81);
 shoe(26.91,30.02,-6.03,-4.63);
 shoe(29.18,30.02,-6.64,-6.03);
 shoe(30.02,31.421,-6.04,-4.25);
 shoe(31.421,32.85,-5.52,-3.769);
 shoe(26.91,30.47,1.66,3.11);
 shoe(30.47,31.98,.65,2.51);
 shoe(32.89,33.60,1.56,2.39);
}
