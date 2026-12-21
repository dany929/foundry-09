// The ceremonial porch shelters the real maintenance stair. The high cheek
// follows the straight bridge datum; its outer face never becomes the bridge rail.
export function buildEastStair({box,beam,tube,rolledStairRail=tube,rings,collide,next,bridgeFit,floor}){
 const stone='#b8b1a6',light='#c7c1b3',wall='#a99f91',top='#d5cfc5';
 const seal='#77716a',iron='#605b57',steel='#434447',cream='#d3ccc0';
 const stair=z=>10-(z-36)*7.7/13.2;
 const outside=(s,z)=>s<0?bridgeFit(z)[1]+.433:13.827;
 const inside=(s,z)=>outside(s,z)-s*.513;
 floor((x,z)=>{
   if(z>=36&&z<=49.2&&x>=inside(-1,z)-.024&&x<=inside(1,z)+.024)
     return Math.max(2.30,stair(z));
 });
 // Keep a single 175×300 rise/run convention from landing to landing.
 next('concrete');
 for(let i=0;i<44;i++){
   const h=10-(i+1)*.175,z=36+i*.3;
   const l=inside(-1,z)-.006,r=inside(1,z)+.006;
   box((l+r)*.5,2.264,z+.15,r-l,h-2.264,.3,i%3===1?'#aaa59a':stone);
   if(i<43)box((l+r)*.5,h-.031,z+.039,r-l-.068,.038,.064,'#807b76');
 }
 for(const s of [-1,1]){
   const stations=s<0?[[36,11.176],[39.7,11.176],[44.48,11.176],[49.2,11.176]]:
     [[36,11.176],[38.219,11.176],[38.219,9.202],[45.74,4.815],[49.2,2.797]];
   const solid=(a,b,lo,hi,grow,paint)=>{
     const sec=([z,h])=>{
       const l=Math.min(outside(s,z),inside(s,z))-grow,r=Math.max(outside(s,z),inside(s,z))+grow;
       const y=lo===null?2.265:h+lo;
       return [[l,h+hi,z],[r,h+hi,z],[r,y,z],[l,y,z]];
     };
     rings([sec(a),sec(b)],paint);
   };
   for(let j=1;j<stations.length;j++){
     const a=stations[j-1],b=stations[j];
     if(b[0]===a[0])continue;
     solid(a,b,null,-.419,0,s<0?stone:light);
     solid(a,b,-.419,-.367,.024,seal);
     solid(a,b,-.367,-.094,.071,light);
     solid(a,b,-.094,-.068,.057,wall);
     solid(a,b,-.068,.0,.101,top);
     if(s<0){
       const shelf=([z,h])=>{
         const l=outside(s,z)-.729,r=outside(s,z)-.081;
         return [[l,h,z],[r,h,z],[r,h-.061,z],[l+.089,h-.14,z],[l,h-.106,z]];
       };
       rings([shelf(a),shelf(b)],top);
     }
     const n=Math.ceil((b[0]-a[0])/1.5);
     for(let i=0;i<n;i++){
       const z=a[0]+(b[0]-a[0])*i/n,w=a[0]+(b[0]-a[0])*(i+1)/n;
       const l=s<0?outside(s,z)-.05:inside(s,z)-.21,r=s<0?inside(s,w)+.21:outside(s,w)+.055;
       collide(l,z,r,w,2.248,Math.max(a[1],b[1])+.035);
     }
   }
   // Steel tube set off the concrete, with return bends into the cheek.
   const rail=(z,h,d=.143)=>[inside(s,z)-s*d,stair(z)+h,z];
   next('metal');
   for(const z of [36.115,37.564,38.487,49.085]){
     if(s>0&&z>38.21){
       tube(rail(z,.147),rail(z,.921),.039,steel,10);
       tube(rail(z,.173,-.022),rail(z,.173,.167),.043,iron,8);
       continue;
     }
     tube(rail(z,.919,-.011),rail(z,.919,.154),.049,steel,10);
     tube(rail(z,.91,-.012),rail(z,.91,.035),.09,iron,10);
   }
   const mainOuter=s>0?rolledStairRail:tube;
   mainOuter(rail(36.098,.919),rail(37.581,.919),.049,steel,12);
   mainOuter(rail(38.47,.919),rail(49.102,.919),.049,steel,12);
   for(let n=0;n<11;n++){
     const z=36.602+n*1.193;
     if(z>37.49&&z<38.61)continue;
     if(s>0&&z>38.21){
       tube(rail(z,.122),rail(z,.913),.035,steel,8);
       tube(rail(z,.123),rail(z,.242),.066,iron,8);
       tube(rail(z,.161,-.024),rail(z,.161,.16),.039,iron,8);
       continue;
     }
     tube(rail(z,.769,-.012),rail(z,.769,.03),.073,iron,10);
     tube(rail(z,.769,.013),rail(z,.769,.144),.026,steel,8);
     tube(rail(z,.757),rail(z,.911),.026,steel,8);
   }
   next('concrete');
   // Joint faces under the tall wall cap, not a screen-space texture.
   for(let j=1;j<stations.length;j++){
     const [a,A]=stations[j-1],[b,B]=stations[j];const z=(a+b)*.5;
     const low=stair(z)+.178,high=(A+B)*.5-.423;
     if(b>a&&high-low>.55)beam([inside(s,z),low,z],[inside(s,z),high,z],.038,.039,'#817b72');
   }
 }
 // Archive lintel with a deep shared reveal. The side post stands on
 // the eighth tread and the soffit clears the sloped plane.
 const z=37.95,l=outside(-1,z)-.08,r=outside(1,z)+.024,c=(l+r)*.5,w=r-l;
 const L=outside(-1,z)+.550909,R=outside(1,z)-.509;
 for(const s of [-1,1]){
   const a=s<0?.697:.93;
   const x=s<0?L+a*.5:R-a*.5;
   box(x,8.769,z,a,2.584,.254,light,.023);
   box(x,8.755,z,a+.065,.206,.278,seal,.028);
   box(x,11.258,z,a+.093,.119,.286,wall,.019);
   box(x-s*(a*.5-.083),9.01,z+.138,.118,2.199,.041,'#877b70',.011);
   collide(x-a*.5-.05,z-.145,x+a*.5+.05,z+.160,8.74,11.404);
 }
 for(const s of [-1,1]){
   const x=outside(s,z)-s*.243;
   box(x,11.176,z,.622,.16,.639,seal,.028);
 }
 box(c,11.318,z,w,.484,.771,light,.037);
 box(c,11.802,z,w+.043,.053,.787,seal,.014);
 box(c,11.855,z,w+.147,.114,.892,cream,.019);
 box(c,11.969,z,w+.071,.037,.826,top,.012);
 next('metal');
 box(c,11.255,z,1.855,.071,.171,steel,.021);
 next('light');box(c,11.235,z,1.733,.024,.103,'#e4c999');
 next('concrete');
}
