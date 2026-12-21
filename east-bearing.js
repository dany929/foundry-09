// Across the forward-east guideway: the fascia and soffit change slope at
// different stations. t and v are actual metres along and across the rails.
export function eastCheek(Q,next,beam,tube,rings,collide){
 const at=Q;
 const face=(t,y)=>-16.92+.191*t+.159*y;
 // [station, upper arris, lower arris, inner wall, soffit, return width, socket]
 const stations=[
   [ 5.46,23.78,21.20,-7.72,19.36,.64],
   [15.16,22.39,13.99,-6.19,12.15,.64],
   [22.61,15.43, 8.47,-6.04,6.62,.64],
   [23.31,14.775,8.48,-6.06,6.39,.295],
   [23.89,14.23, 8.49,-6.08,6.21,.03],
   [28.85, 9.60, 8.58,-6.09,6.21,.03],
   [29.31, 9.17, 8.59,-6.30,6.84,.22]
 ];
 const head=([t,h,k,i,b,w,v=face(t,h),u=face(t,k),c=.788])=>({t,h:h+c,a:v+c,i:i-.24});
 function outline(row){
   const [t,h,k,i,b,w,v=face(t,h),u=face(t,k),c=.788]=row;
   const r=head(row);
   return [[r.a,r.h],[r.i,r.h],[i,r.h-.24],[i,b+.25],
       [i-.25,b],[u+w,b],[u,k],[v,h]].map(([s,y])=>at(s,t,y));
 }
 next('concrete');
 // Actual 3D seat under the pressure arch. B and C share the y=32.17
 // bearing plane; the flared web returns behind the first clamped course.
 // All lengths are in metres in the same frame as the arm stations.
 const spring=[
   [[13.059335,32.646828,18.863296],[13.149314,32.635641,18.75885],[13.243992,32.623148,18.648952],
    [13.224784,24.894615,18.692996],[13.22058,24.752826,18.698446],[12.657084,24.772448,19.379551],
    [12.244951,26.048386,19.87532],[12.982398,32.702028,18.956193]],
   [[16.841233,32.20786,20.230147],[17.14,32.17,20.17],[17.14,32.17,19.09],
    [17.250867,24.48255,19.151826],[16.971071,23.521152,19.161233],[13.533692,24.388906,19.921457],
    [12.997615,25.950876,20.499308],[13.736168,32.735686,19.54539]],
   [[16.665049,32.841507,21.230998],[18.81,32.17,20.17],[18.81,32.17,18.987],
    [18.853435,24.481524,19.053845],[18.405116,23.17611,19.070861],[14.363737,24.243005,20.591808],
    [13.796761,25.842003,21.165735],[14.401538,32.826757,20.056974]],
   [[18.643924,28.621312,23.709032],[21.107248,28.308634,22.138421],[23.200093,24.793726,19.642983],
    [21.203199,23.445819,19.382392],[21.540109,22.394201,19.477424],[16.140894,23.830813,22.027569],
    [15.577792,25.546344,22.683369],[15.68317,28.1116,22.237358]],
   [[22.671148,27.743667,27.102095],[24.009857,27.683375,24.793202],[24.300412,23.675283,19.380879],
    [23.905174,21.929155,19.007315],[23.828955,21.817993,19.043197],[22.168929,22.594008,26.915257],
    [21.798395,24.35493,27.789268],[21.936432,26.848392,27.404894]],
   [[24.988061,24.566925,22.922329],[26.393447,24.548023,20.565344],[26.203526,24.431341,20.409389],
    [27.325342,21.104479,20.662306],[27.281099,20.981788,20.715824],[23.464146,22.114085,23.639333],
    [23.421789,22.436848,23.742562],[23.437521,22.917142,23.698071]]
 ];
 // Fan the caps from the lower arris; the upper edge has three nearly
 // collinear vertices. The external station positions do not move.
 rings([...spring,...stations.map(outline)].map(row=>[...row.slice(6),...row.slice(0,6)]),'#bcb6a9');
 {
 // The arch springs directly from the tilted cheek. Its upper bearing
 // returns into the relay saddle and supports two tapering pressure piers.
 const cast='#c2bbaa';
 const lintel=(x,b)=>[[x,43.18,17.37],[x,43.18,18.43],[x,43.04,18.506],
          [x,b+.11,18.51+(43.18-b-.11)*.151],[x,b,18.40+(43.18-b)*.151],
          [x,b,17.37]];
 rings([[8.167,39.13],[9.69,39.13],[13.034,39.64],[16.20,37.48],[17.14,35.26]]
       .map(p=>lintel(...p)).reverse(),cast);
 // The core reaches z=17.80 until y=34. Notch the back of the shoe,
 // rather than running it through the gallery head. Start the cap fan
 // from the outer top arris so all its triangles stay in the solid.
 const pressure=x=>{
   const v=lintel(x,32.17);
   return [v[1],v[2],v[3],v[4],[x,32.17,17.80],
           [x,34,17.80],[x,34,17.37],v[0]];
 };
 rings([pressure(18.81),pressure(17.14)],cast);
 const slab=(x0,x1,y0,y1,z0,z1,c)=>rings([x0,x1].map(x=>[
    [x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]]),c);
 // Steel pressure joints, fitted to the two tapers of the neighbouring
 // graphite shoulder. Contact at the saddle; free clearance at its skin.
 next('metal');
 const seat=y=>7.64-(Math.min(42.30,y)-38.4)*(.22/3.90)-Math.max(0,y-42.30)*(1.265/7.);
 // The shoulder's two rake planes meet on z=18.21; the lower
 // pressure web ends at that same diagonal change in level.
 const shoulder=(y,z)=>7.873517-.049846*(y-42.326551)+(z-18.21)*(z<18.21?.53/.94:.107);
 const underside=z=>42.326551307-(z-18.21)*(z<18.21?.66064468:.469648438)-.000006;
 function fit(za,zb,bottom,top,left){
   const ring=z=>{
     const a=bottom(z),b=top(z);
     return [[left(a,z),a,z],[8.167,a,z],[8.167,b,z],[left(b,z),b,z]];
   };
   rings([ring(za),ring(zb)],'#45464a');
 }
 fit(17.37,18.21,()=>39.13,()=>42.30,seat);
 fit(17.37,18.21,()=>42.30,underside,seat);
 fit(17.37,18.21,underside,()=>43.248,(y,z)=>shoulder(y,z)+.004);
 const stop=y=>18.40+.151*(43.18-y);
 const cut=(underside(18.21)-.469648438*(stop(0)-18.21))/(1-.469648438*.151);
 // Beyond the bend the face follows the leaning arch. Terminate both
 // sides of this overlap exactly on the sloping shoulder seam.
 const bend=(y0,y1,a,b,z,left)=>{
   const row=(l,h,d)=>[[left(l,d(l)),l,d(l)],[8.167,l,d(l)],[8.167,h,d(h)],[left(h,d(h)),h,d(h)]];
   rings([row(y0,y1,()=>18.21),row(a,b,z)],'#45464a');
 };
 bend(39.13,underside(18.21),39.13,cut,stop,y=>7.64-(y-38.4)*(.22/3.90));
 bend(underside(18.21),43.248,cut,43.248,stop,(y,z)=>shoulder(y,z)+.004);
 // A folded zinc cap is supported by the full-width coping. Vertical
 // drainage runs down the front and over the sloped face of the sill.
 const coping=x=>[[x,43.18,17.37],[x,43.18,18.427],[x,43.231,18.427],
          [x,43.248,18.413],[x,43.248,17.37]];
 next('concrete');
 // The shorter pours drain at the open breaks in the cover.
 for(const [l,r] of [[8.167,12.386],[12.588,15.685],[15.998,18.81]]){
   rings([coping(l),coping(r)],cast);
 }
 for(const [l,r] of [[12.386,12.588],[15.685,15.998]]){
   slab(l,r,43.18,43.248,17.37,18.15,'#777576');
   slab(l,r,43.18,43.197,18.15,18.425,'#73716f');
 }
 // Rake, camber and roof pitch are measured in metres. The skewed side
 // planes keep the narrow reveal constant as the front leans back.
 const ridge=50.051,tan=.664,level=43.248;
 const land=(u,y,z)=>[u+.069*(y-level)+.135*(z-18.305),y,z];
 const front=(u,y)=>18.356-.119*(y-level)-.033*(u-13.30);
 const hoodZ=u=>(front(u,ridge-.194)-.119*tan*17.2)/(1-.119*tan);
 const cap=z=>ridge+tan*(17.2-z);
 const pier=(a,b)=>{
   // Split at the change in backing depth so no internal fan crosses
   // the step or peeks out through the recess at the side of the beam.
   const base=u=>[land(u,level,17.37),land(u,level,front(u,level)),
       land(u,45.83,front(u,45.83)),land(u,45.83,17.37)];
   rings([base(a),base(b)],cast);
   const upper=u=>[land(u,45.83,17.2),land(u,45.83,front(u,45.83)),
       land(u,cap(hoodZ(u))-.194,hoodZ(u)),land(u,ridge-.194,17.2)];
   rings([upper(a),upper(b)],cast);
   // The projecting head pitches outwards. Its back bears on the
   // terrace, and the drip returns 155 mm outboard of the wall.
   const drip=u=>{
     const z=hoodZ(u)+.155;
     return [land(u,ridge-.194,17.2),land(u,cap(z)-.194,z),
       land(u,cap(z)-.032,z),land(u,cap(z-.021),z-.021),land(u,ridge,17.2)];
   };
   rings([drip(a),drip(b)],cast);
   const top=u=>[land(u,ridge,16.127),land(u,ridge,17.2),
       land(u,cap(16.187),16.187),land(u,cap(16.187)-.06,16.127)];
   rings([top(a),top(b)],cast);
 };
 pier(11.733,13.278);pier(13.313,15.332);pier(16.306,18.342);
 // The inner ledge steps down to expose the original access window.
 const recess=(u,z)=>46.036+(18.157-z)*.519+.027*(u-10.);
 const apron=u=>[land(u,level,17.37),land(u,level,front(u,level)),
                 land(u,recess(u,18.003)-.047,18.003),land(u,recess(u,17.37)-.047,17.37)];
 rings([apron(8.33),apron(11.733)],cast);
 // The folded return touches the outer face of the recess, and the lower
 // edge bears on the zinc sill instead of floating in the shadow above.
 const angle=y=>[[shoulder(y,17.37)+.009,y,17.37],land(8.33,y,17.37),land(8.33,y,17.987),[shoulder(y,17.987)+.009,y,17.987]];
 rings([angle(level),angle(46.004)],'#625f5b');
 const stoop=(u,z)=>land(u,recess(u,z),z);
 const flashing=u=>[land(u,recess(u,17.281)-.047,17.281),land(u,recess(u,18.051)-.047,18.051),
           stoop(u,18.051),stoop(u,17.281)];
 rings([flashing(8.33),flashing(11.733)],'#aeada9');
 next('metal');
 slab(8.023,11.166,46.675,48.973,17.2,17.26,'#1a1b20');
 for(let x of [8.082,11.064])slab(x,x+.045,46.675,48.973,17.26,17.274,'#434340');
 slab(8.127,11.064,46.688,47.569,17.26,17.274,'#885541');
 slab(8.127,11.064,47.657,48.891,17.26,17.274,'#303139');
 for(let y of [46.657,47.569,48.891])slab(8.051,11.118,y,y+.086,17.274,17.365,'#534d4a');
 slab(8.077,11.224,48.977,49.152,17.2,17.621,'#8a8175');
 // The oxidised bellows between the two pours return in depth. Each
 // standing seam shares a side face with the dark expansion backing.
 const lap=(a,b,c,d,y,z,col)=>{
   const segment=h=>[land(a,h,c(h)),land(b,h,c(h)),land(b,h,d(h)),land(a,h,d(h))];
   rings([segment(y),segment(z)],col);
 };
 const crest=h=>18.218-.095*(h-level);
 // End the backing below the neighbouring archive cap.
 const screen=h=>17.417-.017*(h-level);
 lap(15.335,16.303,()=>17.37,()=>17.417,level,45.83,'#433834');
 lap(15.335,16.303,()=>17.205,screen,45.83,49.614,'#433834');
 for(const t of [15.862,16.246]){
   lap(t-.048,t,()=>17.417,crest,level,45.83,'#4d3f39');
   lap(t-.048,t,screen,crest,45.83,49.605,'#4d3f39');
   lap(t-.048,t,crest,h=>crest(h)+.061,level,49.605,'#816858');
 }
 // A short closure between the gallery head and adjacent drum.
 next('concrete');
 // Clear the gallery shutter by its real depth. The outboard edge
 // stops at the tangent of the adjacent drum, not at its square volume.
 // The bottom return relieves the gallery’s 45-degree cut by 1 mm.
 const foot=y=>[[19.50,y,17.2],[20.061,y,17.2],
                [20.061,y,17.414],[19.287,y,17.414]];
 rings([foot(32.17),foot(34)],'#9b9b99');
 slab(20.061,18.81,34,41.10,17.2,17.414,'#9b9b99');
 slab(20.061,18.81,41.10,43.248,17.2,17.414,'#9f9f9f');
 const cheek=y=>[land(18.368,y,17.37),[20.061,y,17.37],
                   [20.061,y,17.473],land(18.368,y,17.473)];
 rings([cheek(level),cheek(49.626)],'#9b9b99');
 }
 // A single diagonal joint across this pour. Its cross-section follows both
 // the top plate and the rake of the wall; it is not a decal in camera space.
 const rise=t=>23.78-(t-5.46)*(1.39/9.70);
 const other=t=>-7.72+(t-5.46)*(1.53/9.70)-.24;
 const stop=t=>{
   const h=rise(t),v=face(t,h),u=other(t);
   return [[u,h+.786],[u,h+.893],[v+.75,h+.893],[v-.064,h+.016],
            [v-.059,h-.048],[v+.007,h],[v+.791,h+.786]];
 };
 const joint=(k,d)=>{
   const top=6.94+k*.048,base=5.55+k*.048;
   const h=rise(top)-.033,low=21.20-(base-5.46)*(7.21/9.7);
   return [at(face(base,low)-d,base,low),at(face(top,h)-d,top,h)];
 };
 for(const ids of [[0,1,2,6],[2,3,5,6],[3,4,5]]){
   const profile=t=>ids.map(i=>at(stop(t)[i][0],t,stop(t)[i][1]));
   rings([profile(6.892),profile(6.988)],'#787672');
 }
 const band=d=>[...joint(-1,d),...joint(1,d).reverse()];
 rings([band(-.004),band(.066)],'#686760');
 // Seated coping edges: each starts and ends at a measured change in pitch.
 function fold(a,b,inner,w,colour){
   const lift=.04*Math.hypot(1,(a.h-b.h)/(a.t-b.t));
   const profile=r=>{
     const v=inner?r.i-w-.056:r.a+.056;
     return [[v,-.0015],[v,lift-.009],[v+.009,lift],[v+w-.009,lift],
             [v+w,lift-.009],[v+w,-.0015]].map(([s,y])=>at(s,r.t,r.h+y));
   };
   rings([profile(a),profile(b)],colour);
 }
 for(let j=1;j<stations.length;j++){
   const a=head(stations[j-1]),b=head(stations[j]);
   const pair=(a,b)=>{fold(a,b,true,.114,'#b7b7b6');fold(a,b,false,.183,'#cacbc9')};
   if(a.t===5.46){
      const edge=t=>({t,a:face(t,rise(t))+.788,i:other(t),h:rise(t)+.788});
      // Relieve both rails by 6 mm at the web shoulder. The coping beds
      // slightly into the upper plate, not into the adjacent change of pitch.
      pair(edge(5.466),edge(6.886));pair(edge(6.994),b);
   }else pair(a,b);
 }
 // Lower shelf and stepped steel bearing. The stub sits directly on the
 // apron and the upper flange contacts the flat 6.21 m return.
 next('metal');
 const seat=(v,t,y)=>at(v+.196*(t-24.08),t,y);
 const block=(ta,tb,y0,y1,s0,s1,c,col)=>{
   const profile=t=>[[s0+c,y1],[s1-c,y1],[s1,y1-c],[s1,y0+c],
                     [s1-c,y0],[s0+c,y0],[s0,y0+c],[s0,y1-c]].map(([s,y])=>seat(s,t,y));
   rings([profile(ta),profile(tb)],col);
 };
 block(24.01,28.86,2.291,2.49,-10.58,-6.87,.042,'#4a4d55');
 block(24.24,28.65,2.49,5.86,-9.68,-6.99,.129,'#1f2127');
 block(23.99,28.82,5.86,6.09,-10.01,-7.01,.061,'#333338');
 block(24.06,28.75,6.09,6.21,-10.04,-7.04,.028,'#22232a');
 for(const t of [24.23,28.63]){
   const web=u=>[[-9.976,5.86],[-7.06,5.86],[-7.06,2.49],[-10.41,2.49]].map(([v,y])=>seat(v,u,y));
   rings([web(t-.126),web(t+.126)],'#32343d');
   beam(seat(-10.395,t,2.55),seat(-9.961,t,5.81),.184,.093,'#52545b',.029);
   for(const v of [-10.31,-7.16])tube(seat(v,t+.204,2.49),seat(v,t+.204,2.62),.068,'#747477',6);
 }
 const cowl=t=>[[-9.699,4.40],[-9.637,4.40],[-9.637,2.56],[-10.158,2.56],[-10.158,4.08]].map(([v,y])=>seat(v,t,y));
 rings([cowl(24.37),cowl(28.49)],'#44454e');
 block(24.37,28.49,5.08,5.23,-9.863,-9.673,.041,'#14141b');
 for(let i=0;i<9;i++)for(let j=0;j<6;j++){
   const [x,,z]=seat(-10.198+j*.592,24.28+i*.532,0);
   collide(x-.407,z-.407,x+.407,z+.407,2.0,6.21);
 }
 const surface=(t,h,d)=>at(face(t,h)-d,t,h);
 // Short vertical straps are folded onto the lower return, not extruded
 // through it. Interpolate between the precise two measured rim stations.
 for(const t0 of [24.74,27.29]){
   const path=(t,q,d)=>{
     const k=8.49+(t-23.89)*(.09/4.96),y=6.21+q*(k-6.21);
     return at(face(t,k)+.03*(1.-q)-d,t,y);
   };
   const wall=d=>[path(t0-.092,.046,d),path(t0+.092,.046,d),path(t0+.092,.946,d),path(t0-.092,.946,d)];
   rings([wall(-.002),wall(.061)],'#625d59');
 }
 // Paired clamp irons on the plane of the casting. Each has a 1.5mm
 // rebate at the back and two anchors in drilled seats at measured height.
 for(const t0 of [18.655,22.325]){
   const edge=y=>[[-.116,-.0015],[-.116,.028],[-.103,.041],[.103,.041],
                     [.116,.028],[.116,-.0015]].map(([w,d])=>surface(t0+w,y,d));
   rings([edge(13.489),edge(15.946)],'#89847d');
   for(const h of [13.628,15.807]){
     tube(surface(t0,h,.041),surface(t0,h,.066),.069,'#565154',10);
     tube(surface(t0,h,.066),surface(t0,h,.092),.043,'#706860',6);
   }
 }
 return (t,h,d=0)=>surface(20.49+(t-18.96)*1.08,h+1.756,.046+d);
}

// Mitered triangular insert. All shared corners have the same position on
// both rails, including at the lower return of the pressed symbol.
export function eastInsert(m,quad){
 const high='#625e5b',low='#594e48';
 const rim=[[17.77,13.179],[20.15,13.179],[18.96,12.186]];
 const inset=[[18.116,13.055],[19.804,13.055],[18.96,12.345]];
 for(let j=0;j<3;j++){
   const k=(j+1)%3,paint=j===0?high:low;
   const corners=i=>[m(...rim[i],-.025),m(...rim[i],.052),
                     m(...inset[i],.052),m(...inset[i],-.025)];
   const a=corners(j),b=corners(k);
   for(let i=0;i<4;i++){
     const n=(i+1)%4;
     quad(a[i],b[i],b[n],a[n],paint);
   }
 }
}
