// Decks are actual horizontal service floors. The southern pair shares a
// continuous service spine; the two lower northern plant galleries are
// paired north level, with matching drainage and coping elevations.
export const SERVICE_DECK=50.051;
const profiles=[[47.42,47.89],[47.42,47.89],[SERVICE_DECK,50.25],[SERVICE_DECK,50.25]];
export const archiveLevels=(sx,sz)=>profiles[(sx>0?1:0)+(sz>0?2:0)];
export const deckHeightGLSL=v=>'mix(mix('+profiles[0][0]+','+profiles[1][0]+',step(0.,'+v+'.x)),'+SERVICE_DECK+',step(0.,'+v+'.z))';
// Common physical bearing datum for the four 14.70 m drill-hall shafts.
export const DRUM_X=30.5;
export const drumAxis=()=>DRUM_X;
export const axisGLSL=()=>DRUM_X.toFixed(1);

export function seatTerraces({paving,wallBelt,panel,lip,n}){
  const radius=10.551;
  const zCut=3.495;
  function cut(sx,sz){return sx*(drumAxis(sx,sz)-Math.sqrt(radius*radius-5.5*5.5))}
  function shoulder(sx,sz){return sx*(drumAxis(sx,sz)+Math.sqrt(radius*radius-(11.70-zCut)**2))}
  const arm=[[cut(-1,-1),-17.2],[cut(1,-1),-17.2],[cut(1,-1),-zCut],[shoulder(1,-1),-zCut],
             [shoulder(1,1),zCut],[cut(1,1),zCut],[cut(1,1),17.2],[cut(-1,1),17.2],
             [cut(-1,1),zCut],[shoulder(-1,1),zCut],[shoulder(-1,-1),-zCut],[cut(-1,-1),-zCut]];
  wallBelt(arm,47.0,SERVICE_DECK,panel,lip);
  paving(arm,SERVICE_DECK,0xdadce0,true);
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const [floor]=archiveLevels(sx,sz);
    const pts=[[cut(sx,sz),sz*zCut]];
    const start=-Math.acos(5.5/radius),end=Math.acos((zCut-11.7)/radius);
    for(let j=0;j<=n;j++){
      const a=start+(end-start)*j/n;
      pts.push([sx*(drumAxis(sx,sz)+radius*Math.sin(a)),sz*(11.7+radius*Math.cos(a))]);
    }
    paving(pts,floor,0xdadce0,true);
  }
}

// Retain the sharp tangent change either side of the heavy bevel. Only
// interpolate azimuth, not elevation, across each curved run.
export function roundCast(geometry,records){
  const {position:p,normal:n}=geometry.attributes;
  for(const [start,end,x,z,edge] of records){
    const horizontal=edge===2?Math.SQRT1_2:edge;
    const vertical=edge===2?Math.SQRT1_2:0;
    for(let i=start;i<end;i++){
      const x0=p.getX(i)-x,z0=p.getZ(i)-z,inv=horizontal/Math.hypot(x0,z0);
      n.setXYZ(i,x0*inv,vertical,z0*inv);
    }
  }
}
