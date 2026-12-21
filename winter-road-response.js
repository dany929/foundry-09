// District road B03: dry powder, dirty packed snow and wet wheel film.
// Inputs are from the actual 384m world-space road atlas and existing
// grain. No screen mask, no additional texture or render pass.
export const ROAD_FILM=`
 float roadGrain=smoothstep(-.14,.20,.59*damp+.41*gravel+.27*pebbles);
 float roadTrack=1.-smoothstep(.192,.392,floatGrey+.085*gravel);
 float roadPure=smoothstep(.478,.686,floatGrey+pebbles*.054);
 float roadSnow=max(roadPure,highDrift);
 float roadWater=roadTrack*(.21+.79*roadGrain)*(1.-roadSnow*.98);
 // Thin film in actual low-albedo wheel beds, not a global dark grade.
 diffuseColor.rgb*=1.-vec3(.104,.087,.067)*roadWater;
`;
export const ROAD_ROUGH=`
 float roadPacked=clamp(.682+.169*gravel+.109*damp,.560,.830);
 float roadWet=mix(.40,.255,roadGrain);
 float roadPowder=clamp(.912+.079*pebbles+.033*damp,.866,.955);
 roughnessFactor=mix(mix(roadPacked,roadWet,roadWater*.92),roadPowder,roadSnow);
`;
export const ROAD_NORMAL=`
 float roadSlope=mix(mix(.210,.038,roadWater),.134,roadSnow);
 normal=normalize(normal+mat3(viewMatrix)*normalNoise*roadSlope);
`;
export const ROAD_SPEC=`
 // Snow, water and asphalt are dielectric in this weather system.
 metalnessFactor=0.;
`;
