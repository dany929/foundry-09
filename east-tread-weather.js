// East service stair only. Read the authored 175 × 300 mm mesh datum and
// the actual crossing below the narrow canopy beam. No painted screen
// masks, no extra textures and no change to any snow donor surface geometry.
export const EAST_TREAD_WEATHER=`
   vec2 estP=vec2(abs(vMasonry.z),vMasonry.w);                   // actual metres, x,z
   float estIndex=clamp(floor((estP.y-36.)/.3+.0001),0.,43.);
   float estTreadY=10.-.175*(estIndex+1.);
   float estHorizontal=smoothstep(.77,.98,vMasonry.y);
   float estPlan=smoothstep(8.934,8.966,estP.x)*(1.-smoothstep(13.298,13.337,estP.x))*
       smoothstep(35.995,36.023,estP.y)*(1.-smoothstep(49.195,49.206,estP.y));
   // Preserve the existing 7 mm-proud anti-slip nosing and material.
   float estMask=estHorizontal*estPlan*(1.-smoothstep(.001,.005,abs(vMasonry.x-estTreadY)));
   float estSnow=0.,estWet=0.;
   if(estMask>.0001){
     float estLeft=max(0.,estP.x-8.946),estRight=max(0.,13.314-estP.x);
     float estAtRiser=clamp(estP.y-36.-.3*estIndex,0.,.30);
     // Snow catches on the sheltered stair-wall corners. Centre stays
     // open to boots and sweep; keep the tread edge and metal nose legible.
     // Bank widens within the corner recess and toward the exposed snow apron.
     float estLeftWidth=.21+.15*grime.g;
     float estRightWidth=.29+.20*grime.a;
     float estCorner=max(.78*(1.-smoothstep(.041,estLeftWidth,estLeft)),
                         1.-smoothstep(.086,estRightWidth,estRight));
     float estGritSpan=.069+.057*grime.a;
     float estBack=1.-smoothstep(.012,estGritSpan,estAtRiser);
     // The real lintel above z=37.95 intercepts vertical snowfall, but
     // allows the diagonal wind field to leave thin residue at both ends.
     float estLintel=smoothstep(37.45,37.62,estP.y)*(1.-smoothstep(38.25,38.48,estP.y));
     float estOpen=(1.-.73*estLintel);
     float estApronCarry=smoothstep(47.37,49.17,estP.y);
     float estClean=1.-smoothstep(.63,1.58,abs(estP.x-11.08));
     // Salt/snow and wet concrete are mutually exclusive in the same pixel.
     // Sample the existing cast variation, not any new random pattern.
     float estCoverage=clamp(estCorner*(.54+.32*estBack+.19*estApronCarry)*estOpen*
         (.69+.31*grime.g+.16*grain),0.,.87);
     estSnow=estMask*estCoverage;
     estWet=estMask*(1.-.93*estCoverage)*( .12+.41*estClean+.25*estApronCarry )*
         (.73+.36*wear.a+.18*grain)*(1.-.60*estLintel);
     powder*=1.-estMask*(.86-.30*estCoverage);
   }
`;
export const EAST_TREAD_APPEARANCE=`
   diffuseColor.rgb*=1.-vec3(.535,.512,.471)*estWet;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.749,.784,.811)*( .90+.17*grain ),estSnow);
`;
export const EAST_TREAD_ROUGH=`
   if(estMask>.0001)roughnessFactor=clamp(mix(roughnessFactor,.879,estSnow*.71)-.106*estWet,.53,.97);
`;
