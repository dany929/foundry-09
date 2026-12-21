// Upper masonry on the two public (southern) casting shells only. The true
// coping lip AOV registers the head of the stain. This controls residue in
// pores after thaw, not new geometry, dirt on the roof or general AO.
export const CR19_FILTER=`
    float cr19Catch(float u,float drop,float center,float radius,float extent,
                  float pitch,float phase,float px,float py){
      float depth=max(.0,drop);
      // Variation stays in centimetres: nothing floats/scrolls with camera.
      float grit=hdNoise(vec2(depth*1.93+phase,center*3.49));
      float lane=u-center-pitch*depth-.027*(grit-.5)*min(1.,depth*3.);
      // A fast wet core narrows below the lip and comes apart at its end.
      float foot=clamp(depth/extent,.0,1.);
      float trueWidth=radius*(.89+.36*exp(-depth*4.)-.32*foot)*(.94+.14*grit);
      // Integrate in linear coverage rather than let a thin wet pixel switch
      // on/off when the cast crosses half a sample in the original orbit.
      float width=sqrt(trueWidth*trueWidth+.085*px*px);
      float body=trueWidth/width*exp(-lane*lane/(width*width));
      float neck=exp(-.34*depth/max(.28,extent*.6));
      float end=1.-smoothstep(extent*(.55+.12*(grit-.5))-.31*py,extent+.50*py,depth);
      return body*neck*end;
    }
`;
export const CR19_MASS=`
    // Compare specific gravity-registered source traces only. Use real
    // upstream snowfall and the falling side of that actual coping, not a
    // seed that could put streaks under an empty facade. The concrete below
    // this 2.6m patch and every rear-facing/gallery surface remain untouched.
    float cr19Trace=0.,cr19Scour=0.;
    if(dp.z>0.&&d09Drop<2.72){
      float e=step(.0,dp.x),mass=v09Drip.z,edge=v09Drip.w;
      float feed=smoothstep(.046,.282,.74*mass+edge*1.18);
      float state=.78+.22*smoothstep(.04,.37,edge*1.7+mass*.30);
      // West: measured non-facet dark heads at arc 2.10,5.58,8.30,10.62m.
      // East: different measured outlets .50,3.98,7.18,8.74m. Existing D09
      // wetness at 5/8m is not added twice; only a narrow core/short return.
      float q0=cr19Catch(d09U,d09Drop,mix(2.10,.50,e),mix(.144,.135,e),mix(1.49,1.27,e),mix(-.018,.031,e),1.2,d09PxU,d09PxY);
      float q1=cr19Catch(d09U,d09Drop,mix(5.58,3.98,e),mix(.135,.119,e),mix(1.12,1.11,e),mix(-.029,.033,e),4.0,d09PxU,d09PxY);
      float q2=cr19Catch(d09U,d09Drop,mix(8.30,7.18,e),mix(.159,.152,e),mix(2.17,1.50,e),mix(-.054,.040,e),3.7,d09PxU,d09PxY);
      float q3=cr19Catch(d09U,d09Drop,mix(10.62,8.74,e),mix(.219,.182,e),mix(2.70,2.25,e),mix(.042,.024,e),6.8,d09PxU,d09PxY);
      cr19Trace=feed*state*max(max(q0,.71*q1),max(.83*q2,.88*q3));
      // Drying front: a little light mineral survives around the wet head,
      // not a pair of white outline stripes or a repeated rust texture.
      float wash=hdNoise(vec2(d09U*.95+wingID,d09Drop*1.33))-.5;
      cr19Scour=cr19Trace*(.89+.21*wash);
    }
`;
export const CR19_COLOUR=`
    // Dark retained fines are diffuse absorption and can survive under flat
    // sky. The wet lobe is separate. Frost on top of the stone obscures both.
    float cr19Absorb=cr19Scour*(1.-.94*d09Frost);
    diffuseColor.rgb*=vec3(1.)-cr19Absorb*vec3(.43,.44,.445);
`;
