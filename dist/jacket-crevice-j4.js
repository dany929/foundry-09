// Only the two entrance-end carrier rows have two Cartesian UV branches on
// their internal diagonal. Derive their actual physical edges from authored
// geometry on load instead of embedding coordinates or baking the camera.
export function jacketEdgeFill(g){
 const a=g.attributes.position;const side=(i)=>Math.sign(a.getX(i));
 const val=x=>Number(x).toFixed(5);const v=i=>'vec3('+[Math.abs(a.getX(i)),a.getY(i),a.getZ(i)].map(val).join(',')+')';
 const rows=(g.userData.jacketForms||[]).filter(([id,j])=>side(id)>0 && j<2);
 const expressions=rows.map(([n,j])=>{
  const [A,B,C,D]=[0,1,2,5].map(i=>v(n+i));
  const E=(x,y)=>'qJkLine(jP,'+x+','+y+')';return ' if(n19Stock=='+(-7-j)+'.){edgeDist=min(min('+E(A,B)+','+E(B,C)+'),min('+E(C,D)+','+E(D,A)+'));}';
 });
 return rows.length?'  if(n19Stock< -6.5){vec3 jP=vec3(abs(vMasonry.z),vMasonry.x,vMasonry.w);'+expressions.join('\n')+'}\n':'';
}
export const jacketEdgeHeader=`float qJkLine(vec3 p,vec3 a,vec3 b){
 vec3 d=b-a;float w=clamp(dot(p-a,d)/max(1.e-8,dot(d,d)),0.,1.);
 return length(p-(a+w*d));}
`;
