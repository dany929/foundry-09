import {archiveGLSL} from './archive-datum.js';
// A 27 mm dark gasket and the 71 mm cast shoulder sit under the rounded
// sill. Resolved edges keep their actual geometry and incident lobe.
// When they are smaller than a pixel, integrate the two projected strips
// on both sides of the bend rather than selecting a single triangle.
const filter=`
  // Exact CDF of a rectangular pixel projected onto a straight edge.
  // This also covers grazing and axis-aligned views without excessive blur.
  vec3 sillArea(vec3 x,vec2 width){
    float a=max(.0001,max(width.x,width.y)),b=min(width.x,width.y);
    vec3 e=max(vec3(0.),.5*(a+b)-abs(x)),r=min(vec3(b),e);
    vec3 tail=(e-r+.5*r*r/max(.000001,b))/a;
    return mix(tail,vec3(1.)-tail,step(vec3(0.),x));
  }
`;
const edge=`
  vec3 s09Datum=${archiveGLSL('dp')};
  float s09Band=s09Datum.x,s09Pitch=s09Datum.y;
  float s09Edge=mod(dp.y-s09Band+.5*s09Pitch,s09Pitch)-.5*s09Pitch+.394;
  vec3 s09Eye=normalize(isOrthographic?vec3(0.,0.,1.)*mat3(viewMatrix):cameraPosition-dp);
  // Measure from the actual chord rather than a perfect circle.
  // On the 36-section compact mesh those differ by up to 20 mm.
  vec2 s09Delta=delta*sign(dp.xz);
  vec2 s09Dir=dn.xz/max(.0001,length(dn.xz));
  float s09Depth=dot(s09Delta,s09Dir);
  float s09Rad=dot(s09Eye.xz,s09Dir);
  vec2 s09Plane=vec2(s09Rad,-s09Eye.y);
  vec2 s09Jac=abs(vec2(dot(s09Plane,dFdx(vec2(dp.y,s09Depth))),
                       dot(s09Plane,dFdy(vec2(dp.y,s09Depth)))));
  float s09PX=max(.0001,s09Jac.x+s09Jac.y);
  float s09First=max(0.,dot(s09Plane,vec2(.027,.036*SILL_CHORD)));
  float s09Last=max(s09First,dot(s09Plane,vec2(.098,.086*SILL_CHORD)));
  float s09Pos=dot(s09Plane,vec2(s09Edge,s09Depth-11.66*SILL_CHORD));
  float s09Contact=step(3.5,abs(dp.z))*step(dp.y,s09Band+2.*s09Pitch+.08)*step(s09Band-.83,dp.y)*
                   step(11.655*SILL_CHORD,s09Depth)*step(s09Depth,11.751*SILL_CHORD)*step(.997*rho,s09Depth)*
                   smoothstep(-.38,-.27,s09Edge)*(1.-smoothstep(.198,.269,s09Edge));
  float s09Weight=s09Contact*smoothstep(.52,1.75,s09PX/max(.015,s09First));
  vec3 s09Fade=sillArea(vec3(0.,s09First,s09Last)-s09Pos,s09Jac);
  float s09Dark=s09Fade.y-s09Fade.x,s09Slope=s09Fade.z-s09Fade.y;
  // Only replace the two narrow facets. Adjacent concrete keeps its
  // own service wear and receives just the projected edge integral.
  float s09Facet=s09Weight*smoothstep(-.105,-.002,s09Edge)*(1.-smoothstep(.102,.182,s09Edge));
  vec3 s09Flat=vec3(s09Dir.x,0.,s09Dir.y);
  dn=normalize(mix(dn,s09Flat,s09Facet));
  vec3 s09Tint=mix(vec3(.462,.435,.39),vec3(.51,.476,.421),smoothstep(0.,.102,s09Edge));
  diffuseColor.rgb=mix(diffuseColor.rgb,s09Tint,s09Facet);
  // Pixel integral of a trough and the folded rear step. Use the view ray
  // in the radial section, not the facet normal: treads and risers share
  // the same filtered energy when the steps are narrower than a pixel.
  float s09Ht=s09Edge-.394;
  vec2 s09Out=s09Delta/max(.1,rho);
  float s09Cos=dot(s09Eye.xz,s09Out),s09Up=s09Eye.y;
  vec2 s09Slice=vec2(s09Cos,-s09Up);
  vec2 s09Grad=abs(vec2(dot(s09Slice,dFdx(vec2(dp.y,rho))),dot(s09Slice,dFdy(vec2(dp.y,rho)))));
  float s09Cover=smoothstep(.058,.185,(s09Grad.x+s09Grad.y)/max(.28,s09Cos+.17*abs(s09Up)))*
    smoothstep(-.243,-.142,s09Ht)*(1.-smoothstep(.489,.514,s09Ht))*smoothstep(.08,.31,s09Cos)*
    step(10.89,rho)*step(rho,11.821)*step(3.5,abs(dp.z))*step(dp.y,s09Band+2.*s09Pitch+.54)*step(s09Band-.26,dp.y);
  vec3 s09Mean=vec3(.407,.376,.342),s09Across=vec3(s09Out.x,0.,s09Out.y);
  if(s09Cover>.001){
    // A vertical cheek interrupts the channel. Its casting must not turn
    // into snow simply because the adjacent sill has been projected here.
    float column=smoothstep(.005,.047,s09Ht)*step(11.515,rho)*
                 (1.-smoothstep(.15,.37,abs(dn.y)));
    s09Cover*=1.-column;
    float pos=dot(s09Slice,vec2(s09Ht,rho-11.68));
    float lowest=min(0.,-.137*s09Cos-.066*s09Up);
    float crest=max(0.,.306*s09Up);
    float riser=max(crest,.253*s09Cos+.306*s09Up);
    float high=max(riser,.296*s09Cos+.549*s09Up);
    float toe=max(high,.487*s09Cos+.549*s09Up);
    vec3 f0=sillArea(vec3(lowest,crest,riser)-pos,s09Grad);
    vec3 f1=sillArea(vec3(high,toe,toe+.134*max(0.,s09Up))-pos,s09Grad);
    float snowBank=f0.y-f0.x,plate=f1.x-f0.z,trim=f1.y-f1.x,cap=f1.z-f1.y;
    float tilt=.366*snowBank+.514*plate+.436*cap;
    s09Across=normalize(mix(s09Across,vec3(0.,1.,0.),tilt));
    s09Mean+=vec3(.061,.081,.105)*snowBank+vec3(.071,.069,.079)*plate-
             vec3(.169,.156,.137)*trim-vec3(.161,.145,.121)*cap;
    // Going deeper into the return masks the sky. Estimate the lost light
    // in the unresolved cavity from the visible edge and shoe footprints.
    float recess=clamp((f1.z-f0.y)+.72*snowBank,0.,1.);
    s09Mean*=(1.-.271*recess*smoothstep(.028,.408,s09Up))*(1.-.085*snowBank);
  }


`;
export function integrateSill(shader,segments){
  const chord=Math.cos((Math.PI+Math.acos(5.50/11.70))/(2*segments)).toFixed(10);
  shader.fragmentShader=filter+shader.fragmentShader
    .replace('vec2 faceUV=',edge.replaceAll('SILL_CHORD',chord)+'\n vec2 faceUV=')
    .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      diffuseColor.rgb*=1.-s09Weight*(.95*s09Dark+.455*s09Slope);
      diffuseColor.rgb=mix(diffuseColor.rgb,s09Mean,.873*s09Cover);
      roughnessFactor=mix(roughnessFactor,.826,s09Cover*.77);
    `)
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(mix(normal,mat3(viewMatrix)*s09Flat,s09Facet));
      normal=normalize(mix(normal,mat3(viewMatrix)*s09Across,s09Cover));
    `);
}
