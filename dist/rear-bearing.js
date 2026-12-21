// The west return has a short cantilever and a splayed shoe below a shelf,
// not a mirrored copy of the pair on the viaduct. t runs out from the drum;
// v is across the guide channel. A single inclined cheek joins all stations.
export function westReturn(Q,next,beam,tube,rings,collide){
 const face=(t,y)=>10.17+.104*t-.148*y;
 // [station, outside top, outside knee, inner wall, soffit, outer soffit]
 const deck=[
  [-8.6,33.74,21.39,4.13,21.10,7.61],
  [-3,28.72,18.64,4.07,17.11,7.09],
  [1.87,22.86,18.78,4.10,16.58,6.67],
  [5.12,21.81,18.54,4.73,16.45,7.17],
  [6.18,21.53,17.57,5.07,15.45,7.43],
  [12.35,21.07,11.89,5.72,9.77,8.91],
  [17.04,15.54,7.61,5.91,5.49,10.05],
  [17.81,14.63,7.58,5.97,5.17,10.84],
  [22.46,9.18,7.40,6.16,5.17,11.59],
  [23.18,8.26,7.37,6.36,5.68,11.24]
 ];
 const profile=([t,h,k,i,b,v])=>{
  const root=t<0?7.94-0.068*t:face(t,h);
  const wall=t<0?8.21-0.068*t:face(t,k);
  const path=[[i+.22,h+.76],[root-.69,h+.76],[root,h],[wall,k],
              [v,b],[i+.32,b],[i,b+.38],[i,h+.35]];
  return path.map(([l,y])=>Q(l,t,y));
 };
 next('concrete');
 rings(deck.map(profile),'#bcb6a9');
 // A dark joint following the bearing break and two weather strips tucked just
 // inside the sloping coping. The insignia does not straddle a widening gap.
 const top=([t,h,k,i],outer)=>{
   const v=outer?face(t,h)-.871:i+.41;
   return Q(v,t,h+.788);
 };
 for(let k=3;k<deck.length;k++)for(let edge=0;edge<2;edge++)
   beam(top(deck[k-1],edge),top(deck[k],edge),edge?.217:.128,.055,edge?'#cacbd0':'#bcbfc4',.018);
 const line=(t,y,d=0)=>Q(face(t,y)+d,t,y);
 for(const [index,metal] of [[3,'#565356'],[5,'#817a71'],[7,'#9b988e']]){
   const [t,h,k]=deck[index];
   beam(top(deck[index],false),top(deck[index],true),.072,.065,metal);
   beam(line(t,h-.09,.002),line(t,k+.13,.002),.038,.032,metal);
 }
 next('metal');
 // Paired sheet returns under the two low points of the drainage gutter.
 for(const [t,w] of [[9.87,.62],[21.67,.34]]){
   const y=t<12.35?21.07+(12.35-t)*.0746:21.07-(t-12.35)*1.177;
   const fall=t<12.35?.0746:1.177;
   const lip=d=>{
     const u=t+d,v=y-fall*d,l=face(u,v);
     return [[l-.922,v+.76],[l-.922,v+.804],[l-.665,v+.804],[l+.08,v+.012],
             [l+.095,v-.111],[l+.045,v-.11],[l+.033,v]].map(([a,b])=>Q(a,u,b));
   };
   // The folded profile is concave, so close it with two convex strips.
   const a=lip(-w/2),b=lip(w/2);
   for(const ids of [[0,1,2,6],[2,3,6],[3,4,5,6]])rings([a,b].map(p=>ids.map(i=>p[i])),'#99968e');
 }
 // A tapered bedplate takes the load over the flat 5.17m underside. The dark
 // inset on its face is real depth, with steel cheeks splaying onto the foot.
 const heel=(v,t,y)=>Q(v+.1613*(t-17.81),t,y);
 const bed=(a,b,lo,hi,v0,v1,c,colour)=>{
   const section=t=>[[v0+c,hi],[v1-c,hi],[v1,hi-c],[v1,lo+c],
        [v1-c,lo],[v0+c,lo],[v0,lo+c],[v0,hi-c]].map(([v,y])=>heel(v,t,y));
   rings([section(a),section(b)],colour);
 };
 bed(17.96,22.35,2.29,2.56,6.26,11.46,.067,'#535566');
 bed(18.09,22.24,2.56,4.91,6.44,10.26,.153,'#191c22');
 bed(17.93,22.35,4.91,5.17,6.23,10.69,.049,'#36373c');
 for(let t of [18.11,22.18]){
   const cheek=k=>[[6.54,4.91],[10.65,4.91],[11.45,2.56],[6.54,2.56]].map(([v,y])=>heel(v,k,y));
   rings([cheek(t-.122),cheek(t+.122)],'#45454a');
   beam(heel(11.37,t,2.57),heel(10.59,t,4.86),.262,.143,'#6a6767',.033);
   for(const v of [6.69,11.18])
     tube(heel(v,t,2.56),heel(v,t,2.70),.076,'#787676',6);
 }
 beam(heel(10.45,18.22,4.34),heel(10.45,22.06,4.34),.41,.14,'#17191f');
 beam(heel(10.52,18.22,3.65),heel(10.52,22.06,3.65),.59,.11,'#383940');
 const apron=t=>[[10.24,3.47],[10.99,3.47],[11.13,2.84],[10.24,2.84]].map(([v,y])=>heel(v,t,y));
 rings([apron(18.24),apron(22.05)],'#434551');
 // Straps lie against the lower folded face. A true four-point seat follows
 // the taper at the knee; a rectangular beam would clip the middle away.
 for(const station of [18.66,20.88]){
   const bend=(k,d)=>{
     const t=station+k*.087,l=(t-17.81)/4.65,h=7.58-.18*l;
     const centre=(10.84+.75*l),flank=face(t,h);
     const edge=y=>Q(centre+(flank-centre)*((y-5.17)/(h-5.17))+d,t,y);
     return [edge(5.29),edge(h-.14)];
   };
   const strap=d=>{
     const a=bend(-1,d),b=bend(1,d);
     return [a[0],b[0],b[1],a[1]];
   };
   rings([strap(-.012),strap(.058)],'#625d59');
 }
 for(let t=18.17;t<22.4;t+=.915)for(let v=6.68;v<=11.35;v+=.91){
   const [x,,z]=heel(v,t,0);
   collide(x-.61,z-.61,x+.61,z+.61,2,5.17);
 }
 return (t,y,d=0)=>{
   const u=16.04+1.027*(t-18.96),h=y+.315;
   return line(u,h,d+.042);
 };
}
