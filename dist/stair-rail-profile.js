// For the four factory-rolled outer handrail spans only. Preserve the
// true 12-sided silhouette, bolt profiles, end-cap normals and all UVs.
// The ring writer places six side vertices per interval, then two cap
// triangles except on first/last intervals; records are authored, not color matched.
export function applyStairRailProfile(geometry,marks){
 const pos=geometry.attributes.position.array,normal=geometry.attributes.normal.array;
 for(const {start,a,b,cuts} of marks){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l2=dx*dx+dy*dy+dz*dz;
  if(l2<1e-9)continue;
  let k=start;
  for(let i=0;i<cuts;i++){
   for(let j=0;j<6;j++,k+=3){
    const x=pos[k]-a[0],y=pos[k+1]-a[1],z=pos[k+2]-a[2],t=(x*dx+y*dy+z*dz)/l2;
    const nx=x-t*dx,ny=y-t*dy,nz=z-t*dz;
    const m=1/Math.hypot(nx,ny,nz);
    normal[k]=nx*m;normal[k+1]=ny*m;normal[k+2]=nz*m;
   }
   if(i>0&&i<cuts-1)k+=18;
  }
 }
}
