// Developed caster chart on true southern retaining face fabricators. Side rim,
// dry cap, door, skin flanges, snow and decks have no such source tag.
// source mark contains the first of six vertices and exact fabricator row.
export function chartJacketFaces(mesh,ids){
 const g=mesh.geometry,p=g.attributes.position,uv=g.attributes.uv;
 const rows=g.userData.jacketForms||[];if(!uv||!rows.length)return;
 const x=i=>p.getX(i),z=i=>p.getZ(i),y=i=>p.getY(i);
 for(const side of [1,-1]){
  // Triangulation is mirrored by reflecting winding; recover the same four
  // physical corners on both sides instead of assuming vertex #2 / #5.
  let sb=0,st=0;const rows0=rows.filter(([v])=>Math.sign(x(v))===side).sort((a,b)=>a[1]-b[1]);
  for(const [v,idx] of rows0){
   const order=side>0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
   const vertex=Array.from({length:4},(_,k)=>v+order.indexOf(k)),[A,B,C,D]=vertex;
   const db=Math.hypot(x(B)-x(A),z(B)-z(A)),dt=Math.hypot(x(C)-x(D),z(C)-z(D));
   const distance=[sb,sb+db,st+dt,st];const top=[y(D),y(C),y(C),y(D)];
   for(let k=0;k<6;k++){const c=order[k];
    // y phase is measured from the roof-side of EACH true shuttering face.
    // Source image has no seamless top/bottom; keep the full 7.5m slab inside.
    uv.setXY(v+k,distance[c]/15+(side<0?.214:.619),.971+(y(v+k)-top[c])/10);
    ids[v+k]=6;
   }
   sb+=db;st+=dt;
  }
 }
 uv.needsUpdate=true;
}
export const JACKET_MAP=`
 if(n19Stock< -5.5){
   // Prevent horizontal edge mismatch in the old nonperiodic 15m donor on
   // its two full sweeps across the curved 36-row casting. Derive actual UV
   // gradients before the fold, so grazing-angle mips never jump.
   vec2 gx=dFdx(vMapUv),gy=dFdy(vMapUv);
   float m=mod(vMapUv.x,2.),u=1.-abs(m-1.);
   float hand=m<1.?1.:-1.;
   albedo=textureGrad(map,vec2(clamp(u,.001,.999),clamp(vMapUv.y,.012,.993)),gx*vec2(hand,1.),gy*vec2(hand,1.)).rgb;
 }
`;
export const JACKET_SKIN=`
  if(n19Stock< -5.5&&n19Ready>.5){
   // Each metre comes from the fabricated surface, not the projected image.
   // Both actual door leaves, sills, footing, scuppers and the continuous edge
   // decal remain independent pieces. Original directional light stays intact.
   float side=step(0.,p.x);
   vec2 st=vec2(vMapUv.x*15.,p.y),ph=mix(vec2(.048,.553),vec2(.576,.168),side);
   vec4 jj=n19Tile(st,4.113+side*2.62,ph);
   float pitch=dot(vec2(abs(p.x)-14.,p.z-36.),vec2(.76222,-.64732))-.129*clamp(p.y-2.288,0.,7.677);
   float shelter=smoothstep(5.13,5.85,pitch)*(1.-smoothstep(14.45,15.14,pitch));
   // The central shuttered face has three actual spans (3/2/2 shutters)
   // and two modeled horizontal mould lines at 5.262 and 8.841 m.
   bool inSheet=pitch>=5.234 && pitch<15.003;
   vec2 donor=vec2(0.);
   if(inSheet){
    float a=5.234,b=8.927,nSheets=3.,cellOffset=0.;
    if(pitch>=8.927){a=8.927;b=12.494;nSheets=2.;cellOffset=3.;}
    if(pitch>=12.494){a=12.494;b=15.003;nSheets=2.;cellOffset=5.;}
    float U=(pitch-a)*nSheets/(b-a),row=0.,y0=2.534,y1=5.262;
    if(p.y>=5.262){row=1.;y0=5.262;y1=8.841;}
    if(p.y>=8.841){row=2.;y0=8.841;y1=10.112;}
    vec2 v=vec2(U,(p.y-y0)/(y1-y0));
    vec2 dx=vec2(dFdx(pitch)*nSheets/(b-a),dFdx(p.y)/(y1-y0));
    vec2 dy=vec2(dFdy(pitch)*nSheets/(b-a),dFdy(p.y)/(y1-y0));
    donor=n19FormFace(vec2(cellOffset+floor(U),row+4.),vec2(fract(U),clamp(v.y,0.,1.)),dx,dy,8.+side);
    // Do not substitute an invented pigment step for a physical joint.
    float edge=min(min(fract(U),1.-fract(U))*(b-a)/nSheets,min(v.y,1.-v.y)*(y1-y0));
    donor*=smoothstep(.018,.18,edge);
   }
   float rel=clamp((jj.r-.5)/2.4,-.16,.17);
   float wet=clamp(damp,0.,1.),dry=1.-smoothstep(.12,.83,wet);
   float foot=smoothstep(2.61,3.02,p.y);
   float grit=2.12*rel+.88*donor.x*shelter;
   if(side>.5){
    // The registered E photographs retain near-scale paste, not an equally
    // strong cream blotch on every shutter. Reduce band-limited donor only:
    // keep near pores, genuine mould lines and confirmed two outlet tracks.
    float seed=4.113+2.62;
    vec2 xy=st/2.5+ph+.46*vec2(n19Field(st*.094+seed),n19Field(st*.109+seed+7.3));
    mat2 rot=mat2(.8,.6,-.6,.8);
    float b=smoothstep(.18,.83,n19Field(st*.23+seed*.71));
    float low=mix(textureLod(n19Gen,vec3(xy,0.),6.84).r,
       textureLod(n19Gen,vec3(rot*xy+.371,0.),6.84).r,b);
    float dryEast=dry*(.8+.2*shelter);
    grit-=dryEast*(1.51*clamp((low-.5)/2.4,-.16,.17)+.55*donor.x*shelter);
   }
   float shade=clamp(1.+grit,.77,1.23);
   float warm=(.22*donor.y+ .18*(jj.g-.5))*(1.-.36*side*dry);
   diffuseColor.rgb*=mix(vec3(1.),shade*vec3(1.+warm,1.+.08*warm,1.-.76*warm),foot*n19Color*(.5+.5*dry));
   roughnessFactor=mix(roughnessFactor,clamp(jj.b+.037*donor.x,.66,.91),.54*foot*dry*n19Micro);
   float px=max(length(dFdx(p)),length(dFdy(p)));
   float um=(jj.a-.78)*.0022*(1.-smoothstep(.010,.078,px))*foot*dry*n19Micro;
   normal=n19Relief(normal,um,dFdx(-vViewPosition),dFdy(-vViewPosition));
  }
`;

