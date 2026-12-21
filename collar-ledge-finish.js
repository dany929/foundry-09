// Folded shoulder construction defined in structure.js. Weathering
// applies only to the 10 actually upward facing #777579 roof-cut triangles;
// no assumed missing shapes, no treatment on lower actuator or upper vane.
export const COLLAR_LEDGE_GLSL=`
        vec3 clp=f09SRaw;
        float clu=abs(clp.x),clv=clp.z;
        // Fit to separate real vertical/oblique shelter rays over the
        // actual roof planes, which are under the socket at the rear.
        float clShelterZ=26.02-.88*max(0.,clu-3.48)-.18*max(0.,clu-4.5);
        float clSky=smoothstep(clShelterZ-.28,clShelterZ+.41,clv);
        if(clSky>.001){
          // Long slope field, stretching melt along the actual fall;
          // restrained on the sharply inclined (~48 deg) metal itself.
          vec4 clField=texture2D(foundryLayer,vec2(clu*.275+(clp.x<0.?.233:.613),clv*.070+.141));
          float clRivulet=smoothstep(.40,.695,.65*clField.a+.35*clField.b);
          float clDilute=smoothstep(.28,.61,.44*clField.g+.56*wear.g);
          float clWetted=clSky*(.19+.61*clRivulet)*(.61+.39*clDilute);
          float clLead=1.-smoothstep(.12,.64,abs(clv-(29.11-.843*clu)));
          float clSideShed=smoothstep(.28,.86,clu-.85);
          float clCold=clSky*(.38+.62*clLead)*clSideShed;
          // Dry frost whitens only this exposed strip where it can remain;
          // film over conductive plate keeps dark, broad mobile reflection.
          // No colour light or world-grade change.
          float clFrost=clamp(clCold*(.68-.45*clRivulet)*(.61+.43*clField.a),0.,.63);
          vec3 clRolled=mix(diffuseColor.rgb,vColor.rgb*vec3(1.316,1.344,1.351),.67);
          clRolled*=1.-.208*clWetted+(.166*(clField.g-.50)+.091*(clField.b-.5))*clSky;
          vec3 clDry=mix(clRolled,vec3(.402,.417,.434)*( .907+.14*clField.r ),.84*clFrost);
          diffuseColor.rgb=mix(diffuseColor.rgb,clDry,.64*clSky);
          // Rime survives on the upward-facing exposed folded ramps under
          // the socket. Sheltered deeply seated plate and down-facing walls still
          // use the basalt-grey graphite. Face-specific, in gravity coordinates.
          vec4 clFine=texture2D(foundryLayer,vec2(clu*.62+clv*.377,clv*.830-clu*.27));
          float clDeposit=clSky*smoothstep(.35,.71,normalize(f09SNormal).y)*
                          (.47+.53*smoothstep(.24,.75,.50*clFine.g+.50*clField.a));
          float clBare=clRivulet*(.32+.35*clDilute);
          float clRime=clamp(clDeposit*(.64+.33*clLead)*(1.-clBare),0.,.91);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.497,.502,.519)*(.86+.28*clFine.r),clRime);
          metalnessFactor*=1.-.93*clRime;
          roughnessFactor=mix(roughnessFactor,clamp(roughnessFactor+.104*clFrost-.043*clWetted,.33,.82),clSky);
          roughnessFactor=mix(roughnessFactor,.74,clRime);

          metalnessFactor=mix(metalnessFactor,clamp(metalnessFactor+.049*clWetted-.164*clFrost,.17,.48),clSky);
        }
`;
