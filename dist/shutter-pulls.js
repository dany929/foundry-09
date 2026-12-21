// Exterior maintenance pulls: true bent tubes and blind socket plates on
// the door, not painted stripes. They move with the leaf. The existing
// outboard clamps remain its foremost part throughout the full stroke.
export function shutterPulls({face,box,tube,conduit}){
 const steel='#6d6d70',iron='#45454a',nut='#777779',r=.021,curve=.046,reach=.129;
 const y0=10.69,y1=11.73;
 for(const k of [-1,1])for(const j of [-1,1]){
  const x=1.28*k+.53*j,path=[];
  for(const y of [y0,y1]){
   // The pressure plate returns flush to the panel; two retained bolts
   // are outside the tube socket, with hex heads towards the user.
   box(x,y-.071,face+.009,.147,.142,.018,iron,.004);
   for(const u of [-.049,.049])
    tube([x+u,y,face+.018],[x+u,y,face+.031],.0115,nut,6);
  }
  // Position and unit tangent of each station in the YZ bending plane.
  const p=(y,z,dy,dz)=>path.push([y,face+z,dy,dz]);
  p(y0,.018,0,1);
  for(let i=0;i<=6;i++){
   const a=i*Math.PI/12;p(y0+curve*(1-Math.cos(a)),reach-curve+curve*Math.sin(a),Math.sin(a),Math.cos(a));
  }
  for(let i=0;i<=6;i++){
   const a=i*Math.PI/12;p(y1-curve+curve*Math.sin(a),reach-curve*(1-Math.cos(a)),Math.cos(a),-Math.sin(a));
  }
  p(y1,.018,0,-1);
  const rows=path.map(([y,z,ty,tz])=>Array.from({length:16},(_,h)=>{
    const a=h*Math.PI/8,cs=Math.cos(a),sn=Math.sin(a);
    return [x+r*cs,y-r*sn*tz,z+r*sn*ty];
  }));
  conduit(rows,steel);
 }
}
