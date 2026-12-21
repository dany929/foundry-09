// Only actual individually cast 2.15/2.16m apron retaining slabs are in this
// draw. The 84 upper copings are separate; this cannot touch their rolling
// normals, gaskets, neighbouring factories, ramps, street snow or paving.
export function n19RetainingMaterial(ctx,mat){
 const T=ctx.THREE,donor=ctx.n19Pour;
 if(!donor)return null;
 const m=mat||new T.MeshStandardMaterial({color:0xffffff,metalness:0,roughness:.79}),prior=m.onBeforeCompile,pk=m.customProgramCacheKey();
 m.name='N19 precast retaining slab / exposed vertical face';
 m.customProgramCacheKey=()=>pk+'|N19 actual exterior poured apron panels v3';
 m.onBeforeCompile=function(s,r){prior.call(this,s,r);
  const head='varying vec3 q19Local; flat varying vec3 q19Size; flat varying vec3 q19Center;\n';
  s.uniforms.q19Tex={value:donor.texture};s.uniforms.q19Ready=donor.ready;
  s.vertexShader=head+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   q19Local=position;q19Size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   q19Center=instanceMatrix[3].xyz;`);
  s.fragmentShader=head+`
   uniform highp sampler2DArray q19Tex;uniform float q19Ready;
   float q19hash(vec2 p){p=fract(p*vec2(.3183099,.3678794));p+=dot(p,p.yx+19.19);return fract(p.x*p.y);}
   vec3 q19Gradient(vec3 n,float h,vec3 dx,vec3 dy){
    vec3 x=cross(dy,n),y=cross(n,dx);float d=dot(dx,x);
    vec3 g=(dFdx(h)*x+dFdy(h)*y)*sign(d)/max(abs(d),.00000003);
    return normalize(n-min(1.,.15/max(.0001,length(g)))*g);
   }
   vec2 q19Form(float j,vec2 f,vec2 dx,vec2 dy){
     vec2 base=vec2(mod(j,2.),floor(j*.5));
     return textureGrad(q19Tex,vec3((base+.026+.948*vec2(f.x,1.-f.y))*.5,1.),dx*vec2(.474,-.474),dy*vec2(.474,-.474)).rg-.5;
   }
`+s.fragmentShader.replace('#include <lights_physical_fragment>',`
    if(q19Ready>.5){
     vec3 w=q19Local*q19Size;
     vec3 wn=normalize(nonPerturbedNormal*mat3(viewMatrix));
     float wall=1.-smoothstep(.31,.75,abs(wn.y));
     // Near slab ends can expose only 52-58mm slab thickness: don't project
     // the whole panel's front chart onto that narrow cut edge or top receiver.
     float cover=wall*smoothstep(.465,.496,abs(q19Local.z));
     vec2 lc=vec2(q19Local.x+.5,q19Local.y+.5);
     float id=q19hash(floor(q19Center.xz*20.+.5)*.237+vec2(5.7,9.4));
     float id2=q19hash(vec2(8.22,id*21.45+4.));
     vec2 mapM=w.xy+q19Center.xz*vec2(.42,.19)+vec2(7.63*id,-2.13*id2);
     vec2 raw=mapM/2.5;
     vec4 g=texture(q19Tex,vec3(raw,0.));
     vec4 g2=texture(q19Tex,vec3(mat2(.8,.6,-.6,.8)*raw+vec2(.53,.26),0.));
     vec4 fine=mix(g,g2,.27+.25*id2);
     float sx=clamp(lc.x,0.,1.),sy=clamp(lc.y,0.,1.);
     // Two neighboring cropped shutter imprints crossfade across each single
     // cast. This does not draw a fictitious joint through the middle.
     float qa=mod(floor(id*4.),4.);
     float qb=mod(qa+1.+floor(id2*2.999),4.);
     vec2 p0=vec2(clamp(.06+sx*.97,0.,1.),clamp(.07+sy*.88,0.,1.));
     vec2 p1=vec2(clamp(1.-.96*sx,0.,1.),clamp(.025+sy*.92,0.,1.));
     vec2 f0=q19Form(qa,p0,dFdx(p0),dFdy(p0)),f1=q19Form(qb,p1,dFdx(p1),dFdy(p1));
     vec2 form=mix(f0,f1,smoothstep(.18+.21*id,.63+.21*id2,sx));
     // Preserve the donor's sparse true pinholes rather than turning all
     // pigment variation into pits: the original highpass must go low
     // at the same place as the recorded dark paste. Fine specks never
     // become coarse black splats when viewed across the road.
     float px=max(length(dFdx(w)),length(dFdy(w)));
     float pitA=smoothstep(.070,.22,.78-g.a)*smoothstep(.035,.120,.50-g.r);
     float pitB=smoothstep(.070,.22,.78-g2.a)*smoothstep(.035,.120,.50-g2.r);
     float pore=max(pitA,.73*pitB)*(1.-smoothstep(.008,.033,px));
     // Minified generated intensity at the exact same coordinates separates
     // the 2–20cm formed paste (visible at arm's length) from millimetre speckle.
     float pond=mix(textureLod(q19Tex,vec3(raw,0.),3.3).r,
                    textureLod(q19Tex,vec3(mat2(.8,.6,-.6,.8)*raw+vec2(.53,.26),0.),3.3).r,.27+.25*id2)-.5;
     float pane=clamp(1.08*(fine.r-.5)+.61*pond+1.48*form.x+.067*(id-.5)-.24*pore,-.39,.47);
     float faceW=q19Size.x,minEnd=min(sx,1.-sx)*faceW;
     float h=sy*q19Size.y,drop=(1.-sy)*q19Size.y;
     // The original toe/wet-snow collar and shaded 2cm soffit on the
     // sliver under the coping remain from the original receiver shader.
     cover*=smoothstep(.088,.283,h)*smoothstep(.018,.12,drop);
     // Wicking is confined to wet patches where road slush can touch the toe.
     // One liquid lane discharges at a selected real joint; most stays dry.
     float bank=.21+.13*id+.08*textureLod(q19Tex,vec3(raw*.73+.23,0.),4.).r;
     float low=(1.-smoothstep(bank-.11,bank+.15,h))*(.22+.65*smoothstep(.20,.77,form.x+.49));
     float nearEdge=mix(sx,1.-sx,step(.50,id2))*faceW;
     float wash=exp(-pow((nearEdge-.030-.040*drop)/(.070+.065*drop),2.))*exp(-1.4*drop)*smoothstep(.39,.85,id2);
     float damp=clamp(low+.62*wash,0.,1.);
     float bloom=exp(-pow((h-bank-.061)/.055,2.))*smoothstep(.06,.25,form.x)*.68;
     vec3 casting=diffuseColor.rgb*(1.015+pane)*vec3(1.+.32*form.y+.39*(fine.g-.5),1.+.07*form.y,1.-.43*form.y-.38*(fine.g-.5));
     casting*=mix(vec3(1.),vec3(.70,.75,.77),damp);casting+=.024*vec3(.97,.95,.85)*bloom;
     diffuseColor.rgb=mix(diffuseColor.rgb,casting,cover);
     roughnessFactor=mix(roughnessFactor,clamp(fine.b+.052*form.x-.19*damp+.034*bloom+.046*pore,.49,.91),cover);
     float pix=max(length(dFdx(w)),length(dFdy(w)));
     float um=((fine.a-.78)*.0022-.00040*pore)*(1.-smoothstep(.008,.077,pix))*(1.-.87*damp)*cover;
     normal=q19Gradient(normal,um,dFdx(-vViewPosition),dFdy(-vViewPosition));
    }
    #include <lights_physical_fragment>`);
 };
 return m;
}
