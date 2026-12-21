// Applied to 2 physically named upper casting fields ONLY. The 38° fall is
// too steep for an all-over snow pad; the lower member is NOT a marble roof.
// Wash follows the real trough at the metal-backed inner rail. The larger
// discoloration is continuous in metres through the hard construction cuts.
export const CAP_STOCK_GLSL=`
 if(n19UpperLedge){
  vec2 armAxis=vec2(abs(p.x)-30.5,p.z-11.7);
  float run=dot(armAxis,vec2(.627,.7790193));
  float transverse=dot(armAxis,vec2(.7790193,-.627));
  float side=p.x>0.?47.32:9.76;
  vec2 aid=vec2(transverse,run);
  float feed=n19Field(vec2(transverse*1.27+.18*n19Field(aid*.17+side),run*.22)+side);
  float drain=n19Field(vec2(transverse*4.3+.27*n19Field(aid*.38-side),run*.39)+side);
  // Irregular edge of a ~0.3–0.6m-wide drainage strip. No hard stripe at
  // the 40mm galvanized retaining lip, no dirt extruded down the wall.
  float trough=1.-smoothstep(.015,.38+.13*(feed-.5),n19Lateral);
  float stream=trough*(.68+.50*(feed-.5)+.29*(drain-.5));
  float dry=.3+.7*smoothstep(.16,.48,n19Lateral);
  float paste=texture(n19Gen,vec3(aid*vec2(.37,.16)+vec2(.033*run/15.,side*.41),0.)).r;
  float plate=n19Field(aid*vec2(1.18,.28)+vec2(1.7,side))-.5;
  float grade=(.06*dry-.19*stream)+(.22*plate+.21*(paste-.53))*(.65+.35*dry);
  // Bounded deviations around the exposed base pigment; retain floor of its
  // local lighting, authored form ties, shadows and full edge normals.
  diffuseColor.rgb*=vec3(1.)+grade*vec3(.97,1.00,.94);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.966,.983,1.012),stream);
  // Two actual transverse pour datums, at full scale not a 40cm-wide pit.
  float seam=min(abs(run-18.244),abs(run-23.903));
  float aa=max(.012,fwidth(run)),bond=(1.-smoothstep(.009,.022+aa*.36,seam))*min(1.,.034/aa);
  diffuseColor.rgb*=1.-.073*bond;
  roughnessFactor-=.046*bond;
  roughnessFactor=clamp(roughnessFactor-.20*stream+.036*plate,.22,.96);
 }`;
