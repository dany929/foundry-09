// Fixed front outer castings transfer the drum loads into two matching
// ground shoes. Their mobile guideways are NOT mirror copies. Coordinates
// are physical metres along, and outward from, each drum axis.
export function plantOuterBearing(Q,next,beam,tube,rings,collide){
 const back=(t,h)=>8.224-.0751*(t-12.596)+.028*(h-21.545);
 // Survey coordinates [station, inner arris, rise, soffit level, rebate,
 // inside & outside walls at the top, drip width, walls at the foot].
 const sections=[
   [-8.600,34.280,.260,21.100,.230,4.140,7.800,.260,4.140,7.800],
   [-3.000,29.050,.360,18.660,.310,3.780,8.100,.360,3.780,8.100],
   [ 2.585,21.908,.930,16.848,.550,3.984,9.288,.520,3.381,9.288],
   [ 6.939,21.845,.920,16.875,.590,4.204,8.746,.430,3.534,8.746],
   [ 9.979,21.669,.910,16.919,.620,4.398,8.479,.430,3.822,8.479],
   [11.500,21.610,.760,16.850,.660,4.605,8.461,.390,3.977,8.461],
   [12.596,21.545,.590,15.775,.740,4.705,8.230,.360,3.852,8.083],
   [18.244,17.149,.590,11.499,.740,4.273,7.683,.360,3.444,7.539],
   [23.903,12.763,.590, 7.313,.580,3.847,7.135,.360,3.113,6.992],
   [24.812,12.064,.590, 6.775,.360,3.773,7.047,.360,3.112,6.903],
   [28.310, 9.379,.590, 6.775,.360,3.513,6.709,.360,3.101,6.648],
   [28.920, 8.887,.590, 7.105,.380,3.462,6.648,.430,3.104,6.613]
 ];
 // Widen the fixed structural channel for the larger of the two actual
 // machines. Its rail centre is 4.96 m and half its flange is 0.61 m;
 // reserve at least a further 0.525 m before the concrete longitudinal face.
 // Keep the drum socket unchanged; spread the casting, not the steel guide.
 const transition=4.35;
 const row=t=>{
   let j=1;while(j<sections.length-1&&sections[j][0]<t)j++;
   const a=sections[j-1],b=sections[j],u=(t-a[0])/(b[0]-a[0]);
   return a.map((v,i)=>v+u*(b[i]-v));
 };
 sections.splice(sections.findIndex(r=>r[0]>transition),0,row(transition));
 const offsets=sections.map(r=>{
   let u=Math.max(0,Math.min(1,(r[0]+3)/(transition+3)));u=u*u*(3-2*u);
   return [r[0],u*(6.095-Math.min(r[5],r[8]))];
 });
 function at(v,t,h){
   let j=1;while(j<offsets.length-1&&offsets[j][0]<t)j++;
   const [t0,o0]=offsets[j-1],[t1,o1]=offsets[j],u=Math.max(0,Math.min(1,(t-t0)/(t1-t0)));
   return Q(v+o0+(o1-o0)*u,t,h);
 }
 function profile([t,h,c,b,w,inner,outer,e,inside,outside]){
   return [[inner+c,h+c],[outer-e,h+c],[outer,h+c-e],[outside,b+w],
           [outside-.328,b],[inside+.34,b],[inside,b+w],[inner,h]];
 }
 const rows=sections.map(s=>({t:s[0],p:profile(s)}));
 next('concrete');
 rings(rows.map(({t,p})=>p.map(([v,h])=>at(v,t,h))),'#bcb6a9');
 // Only the lip of the bent sheet is exposed. Its two edges run tangent
 // to each individual pour, irrespective of the change in angle above.
 const lip=(r,w,a)=>{
   const [v,h]=r.p[a],u=v+(a?-.043-w:.043);
   return [[u,-.0015],[u,.031],[u+.009,.04],[u+w-.009,.04],
           [u+w,.031],[u+w,-.0015]].map(([s,q])=>at(s,r.t,h+q));
 };
 for(let j=3;j<rows.length;j++)for(let side of [0,1]){
   const w=side?.145:.161;
   rings([rows[j-1],rows[j]].map(r=>lip(r,w,side)),side?'#b7b9bd':'#c8c8c7');
 }
 // Two steel web plates on a continuous bed. A canted hinge below the
 // crest carries the narrow end without protruding through the return face.
 next('metal');
 const heel=(v,t,h)=>at(v-.0812*(t-24.812),t,h);
 const slab=(a,b,y,z,inset,w,c,col)=>{
   const s=t=>[[inset+c,z],[w-c,z],[w,z-c],[w,y+c],[w-c,y],
               [inset+c,y],[inset,y+c],[inset,z-c]].map(([v,h])=>heel(v,t,h));
   rings([s(a),s(b)],col);
 };
 // AX16: A fixed bearing, not a joint for a sliding bridge deck. The archived
 // steel bed intersected the surrounding apron by 11 mm. Keep the upper
 // web/cap and machine datum; expose the actual path to the foundation.
 // [station start,end, inside,outside, clipped corner] are in metres.
 const footprint=(y,a,b,i,o,c)=>[[i+c,a],[o-c,a],[o,a+c],[o,b-c],
    [o-c,b],[i+c,b],[i,b-c],[i,a+c]].map(([v,t])=>heel(v,t,y));
 const PAD='#99958a', GROUT='#787369', BED='#54565b';
 next('concrete');
 // 0.36 m of exposed, cast upstand; 35 mm eased top arris. The bottom
 // continues below the finish slab rather than hovering just above the snow.
 rings([footprint(2.25,24.49,28.81,3.53,7.06,.24),
        footprint(2.625,24.49,28.81,3.53,7.06,.24),
        footprint(2.66,24.525,28.775,3.565,7.025,.22)],PAD);
 // Dense bedding mortar is only 55 mm deep; the small weather fillet starts
 // on the concrete and dies against the sole plate, not a floating black ring.
 rings([footprint(2.66,24.635,28.665,3.665,6.925,.135),
        footprint(2.715,24.665,28.635,3.695,6.895,.117)],GROUT);
 next('metal');
 const bedTop=2.875;
 // 160 mm sole plate: sharp steel arris, radiused cast concrete beneath.
 rings([footprint(2.715,24.685,28.615,3.715,6.875,.100),
        footprint(2.72,24.68,28.62,3.71,6.88,.103),
        footprint(bedTop-.006,24.68,28.62,3.71,6.88,.103),
        footprint(bedTop,24.686,28.614,3.716,6.874,.100)],BED);
 slab(25.25,27.83,bedTop,6.435,4.355,6.16,.092,'#20232b');
 slab(24.96,28.11,6.435,6.655,4.01,6.55,.058,'#393b42');
 slab(24.91,28.17,6.655,6.775,4.13,6.42,.026,'#26282d');
 for(let t of [25.14,27.94]){
   const plate=s=>[[4.115,6.435],[6.435,6.435],[6.706,bedTop],[3.896,bedTop]].map(([v,h])=>heel(v,s,h));
   rings([plate(t-.097),plate(t+.097)],'#46474d');
   for(let v of [4.05,6.54]){
     const p=t+(t>26?.262:-.241);
     // Four existing fixing locations, split into washer, hex and exposed rod
     // rather than four large 0.15 m high hexagonal pegs.
     tube(heel(v,p,bedTop),heel(v,p,bedTop+.016),.092,'#585957',12);
     tube(heel(v,p,bedTop+.016),heel(v,p,bedTop+.084),.075,'#686663',6);
     tube(heel(v,p,bedTop+.084),heel(v,p,bedTop+.109),.039,'#444548',10);
   }
 }
 for(let i=0;i<7;i++)for(let j=0;j<6;j++){
   const [x,,z]=heel(3.95+j*.532,24.9+i*.59,0);
   collide(x-.41,z-.41,x+.41,z+.41,2,6.775);
 }
 return (t,y,d=0)=>{
   const u=18.576+(t-18.96),h=y+1.305;
   return at(back(u,h)+.046+d,u,h);
 };
}
