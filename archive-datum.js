// Shared by geometry, weathering, optical seals and pixel integrals.
// North-west, north-east, south-west, south-east. Metres:
// first shelf, archive pitch, clear head measured from its lower lip.
// SY14: each side of a front/rear structural pair uses the same physical datum.
const profiles=[
  [29.68, 3.6, 1.84],
  [29.68, 3.6, 1.84],
  [31.052, 3.59, 1.94],
  [31.052, 3.59, 1.94]
];
export const archiveDatum=(x,z)=>profiles[(x>0?1:0)+(z>0?2:0)];
export function archiveGLSL(v){
  const row=i=>'vec3('+profiles[i].map(a=>a.toFixed(4)).join(',')+')';
  const right='step(0.,'+v+'.x)',south='step(0.,'+v+'.z)';
  return 'mix(mix('+row(0)+','+row(1)+','+right+'),mix('+row(2)+','+row(3)+','+right+'),'+south+')';
}
