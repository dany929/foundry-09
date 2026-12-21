// Six mineral thrust housings at the northern thermal relief hall. The shoe,
// protective zinc rear returns, side flanges, crown and access plates are not
// mineral. Only the central exposed tall face and the two as-cast polygon caps
// get the generated donor. Dimensions at the sole matching cross-junction were
// read directly from the six faces in the original registered inspection view.
export function nr19Enabled(ctx){
 return !!ctx?.n19Pour&&!!ctx.renderer?.isWebGLRenderer&&typeof Image!=='undefined'&&!ctx.renderer?.isSoftwareRenderer&&new URLSearchParams(globalThis.location?.search||'').get('n19north')!=='0';
}
export function nr19Surface(ctx,base){
 if(!nr19Enabled(ctx))return base;
 const d=ctx.n19Pour,prev=base.onBeforeCompile,key=base.customProgramCacheKey();
 base.customProgramCacheKey=()=>key+'|N19 relief hall N4 six registered unmeshed mineral skins';
 base.onBeforeCompile=function(s,r){prev.call(this,s,r);
 s.uniforms.nr19Tex={value:d.texture};s.uniforms.nr19Ready=d.ready;
 s.uniforms.nr19Mat={value:new URLSearchParams(globalThis.location?.search||'').get('n19north')==='geom'?0:1};
 s.fragmentShader='uniform highp sampler2DArray nr19Tex;uniform float nr19Ready,nr19Mat;\n'+s.fragmentShader;
 s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float nr19H=0.,nr19Slope=0.;vec3 nr19G=normalize(vNormal*mat3(viewMatrix));
 vec3 nr19P=slabPos;float ax=nr19P.x;
 // Collected from the six authored reliefHall() prism anchors; colour and
 // true face normal stop the filter at original polygon role/materials.
 float nr19K=ax< -47.065?0.:ax< -42.455?1.:ax< -38.145?2.:ax< -33.88?3.:ax< -29.215?4.:5.;
 float nr19X=nr19K<.5?-49.37:nr19K<1.5?-44.76:nr19K<2.5?-40.15:nr19K<3.5?-36.14:nr19K<4.5?-31.62:-26.81;
 float nr19W=(nr19K>1.5&&nr19K<3.5)?1.478:1.661,nr19A=abs(ax-nr19X),nr19Y=nr19P.y;
 vec2 nr19Id=vec2(0.,nr19K+1.);float distZ=nr19P.z+116.40;
 float nr19FrontZ=3.804-(nr19Y-4.214)*.745/6.689;
 if(nr19A<=nr19W*.5+.0004&&nr19Y>=4.2138&&nr19Y<=10.9032&&abs(distZ-nr19FrontZ)<.002&&nr19G.z>.989&&nr19G.y>.07&&nr19G.y<.15
   &&distance(vColor.rgb,vec3(.30498731,.30054379,.28314874))<.0045)nr19Id.x=1.;
 if(abs(nr19A-nr19W*.5)<.001&&nr19Y>=-.0282&&nr19Y<=12.7302&&distZ>=.1206&&distZ<=7.4604&&abs(nr19G.x)>.999
   &&distance(vColor.rgb,vec3(.1746474,.1714411,.1651322))<.0045)nr19Id.x=3.;
 vec3 nr19Vx=dFdx(-vViewPosition),nr19Vy=dFdy(-vViewPosition);
 if(nr19Id.x>.5&&nr19Mat>.5&&nr19Ready>.5){
   vec3 pos=slabPos;float k=nr19Id.y-1.;
   float xc=k<.5?-49.37:k<1.5?-44.76:k<2.5?-40.15:k<3.5?-36.14:k<4.5?-31.62:-26.81;
   float w=(k>1.5&&k<3.5)?1.478:1.661;
   float side=step(2.5,nr19Id.x),u=pos.x-xc,ds=pos.z+116.40;
   float height=pos.y,threshold=9.062,upper=step(threshold,height);
   vec2 surface=mix(vec2(u,height),vec2(ds,height),side);
   float hand=side*step(pos.x,xc),phase=k*.618034+.279+side*.271+hand*.43;
   vec2 physical=surface*vec2(mix(1.,-1.,hand),1.)+vec2(phase*6.720,phase*4.357);
   vec2 st=physical/2.5;float amt=.21+.16*fract(phase*.987);
   vec4 primary=texture(nr19Tex,vec3(st,0.));
   vec4 other=texture(nr19Tex,vec3(mat2(.8,.6,-.6,.8)*st+vec2(.41,.73),0.));
   vec4 pigment=mix(primary,other,amt);
   // Use one unique cropped form print across each actual receiver, not cloned
   // rectangles from the flagship's shutter board grid. No made-up courses.
   float h0=mix(4.214,threshold,upper),h1=mix(threshold,10.903,upper);
   vec2 front=clamp(vec2(u/w+.5,(height-h0)/(h1-h0)),0.,1.);
   vec2 sideUv=clamp(vec2((ds-.121)/7.36,(height+.028)/12.758),0.,1.);
   vec2 local=mix(front,sideUv,side);local.x=mix(local.x,1.-local.x,step(.5,fract(phase*2.272)));
   float sheet=mod(k+mix(upper,hand+1.,side),4.);vec2 quad=vec2(mod(sheet,2.),floor(sheet*.5));
   vec2 map=(quad+.052+local*.896)*.5;vec2 df=textureGrad(nr19Tex,vec3(map,1.),dFdx(map),dFdy(map)).rg-.5;
   // A formed 1.22m donor must not be stretched to emulate a 4.85m
   // sweep: the muted large-scale batch coat is separate. Sample successive
   // cropped physical prints in a continuous lap that cannot draw an
   // unverified course. p remains bound to world metres as the camera moves.
   float vertical=(height-h0)/1.22,band=floor(vertical),fy=fract(vertical);
   float xphys=mix(clamp(u/w+.5,0.,1.),.5+.41*sin(surface.x*.87+phase*3.),side);
   vec2 dd=vec2(dFdx(surface.x)/1.88567,dFdx(height)/1.22)*.37;
   vec2 de=vec2(dFdy(surface.x)/1.88567,dFdy(height)/1.22)*.37;
   vec2 ax=vec2(clamp(.12+.76*xphys,0.,1.),.12+.73*fy);
   float index1=mod(k+band+3.,4.),index2=mod(index1+1.,4.);
   vec2 quad1=vec2(mod(index1,2.),floor(index1*.5)),quad2=vec2(mod(index2,2.),floor(index2*.5));
   vec2 g1=textureGrad(nr19Tex,vec3((quad1+ax)*.5,1.),dd,de).rg-.5;
   vec2 g2=textureGrad(nr19Tex,vec3((quad2+vec2(1.-ax.x,.12+.73*(1.-fy)))*.5,1.),dd,de).rg-.5;
   // Oppositely mirrored profiles share a zero-weight at both periodic ends.
   float hprint=sin(3.14159265*fy);hprint=hprint*hprint*mix(g1.x,g2.x,smoothstep(.09,.90,fy));
   float signal=.81*(pigment.r-.5)+.53*df.x+.47*hprint+.040*(fract(phase*2.63)-.5);
   float g=.33*tanh(signal/.33);
   float pore=max(smoothstep(.080,.22,.78-primary.a)*smoothstep(.04,.12,.50-primary.r),.61*smoothstep(.080,.22,.78-other.a)*smoothstep(.04,.12,.50-other.r));
   float mpp=max(length(dFdx(physical)),length(dFdy(physical)));
   pore*=1.-smoothstep(.007,.036,mpp);
   vec3 geomN=normalize(vNormal*mat3(viewMatrix));
   // Rain shedding at the two actual protected flange contacts, with no dark
   // line along the exposed outer arris. Runoff follows gravity.
   float back=(1.-smoothstep(.5,2.04,ds))*side;
   float film=back*smoothstep(.10,.77,.42+df.x*1.35+(pigment.r-.5)*.58)*(.62+.33*(1.-smoothstep(4.,10.5,height)));
   // Integrate the actual lap profile across one pixel footprint. A 3.5cm
   // throat with its centre at y9.06 turns the shaded normal up at the step;
   // no vertex, outline, draw list, collision or shadow caster has changed.
   float pix=max(fwidth(height),.002);
   float lo=height-pix*.5,hi=height+pix*.5;
   float trueLo=smoothstep(9.026,9.097,lo)*(1.-smoothstep(9.119,10.903,lo));
   float trueHi=smoothstep(9.026,9.097,hi)*(1.-smoothstep(9.119,10.903,hi));
   float inward=.035*smoothstep(.0,.10,w*.5-abs(u))*(1.-side);
   nr19Slope=-inward*(trueHi-trueLo)/pix;
   vec3 tangentUp=normalize(vec3(0.,1.,0.)-geomN*geomN.y);
   float virtualY=normalize(geomN-nr19Slope*tangentUp).y;
   float rim=smoothstep(.26,.58,virtualY)*(1.-side);
   // Snow dries from the centre of the tilted discontinuity first. This
   // shares no opacity with vertical material below or the black recess.
   float frost=rim*clamp(.26+df.x*.95+(pigment.r-.5)*.56,0.,.61);
   // The donor's form-print G channel encodes chroma, not height: only
   // the independently authored 2.2mm metric A channel will perturb normal.
   // These six unpainted faces are not the zinc cap/wind-header material.
   // At the owner's camera their lower and upper faces sit +19 and +29
   // RGB-luma codes above the adjacent unchanged parapet. This changes only
   // physical diffuse reflectance (approx .30 -> .38/.42 linear), never
   // illumination or shadows. Side cheeks and lower metal shoes remain darker.
   vec3 base=vColor.rgb*mix(vec3(1.276,1.263,1.236)+upper*vec3(.145,.153,.165),vec3(1.),side);
   // Three identifiable elongated dark traces are well inside (not on an
   // occlusion edge) on two actual faces. Treat as local mineral/runoff
   // stains, not holes/bolts; dimensions are bounds from registered source.
   float catchment=0.;vec2 at=vec2(0.),size=vec2(1.);
   if(k==3.){at=height<5.46?vec2(-.125,4.939):vec2(-.189,6.014);
           size=height<5.46?vec2(.10,.31):vec2(.089,.26);catchment=1.;}
   if(k==4.){at=vec2(-.321,6.875);size=vec2(.146,.35);catchment=1.;}
   vec2 dep=(vec2(u,height)-at)/size;dep.x+=.13*dep.y+.24*(pigment.r-.5);
   float plume=exp(-dot(dep,dep)*1.13)*(1.-side)*catchment;
   base*=1.-vec3(.28,.26,.245)*plume*(.88+.39*hprint+.31*(pigment.r-.5));
 
   vec3 castPigment=base*(1.+g+vec3(.064,.022,-.034)*(pigment.g-.50)*2.);
   castPigment*=1.-vec3(.15,.13,.10)*film;
   castPigment*=1.-pore*.29;
   diffuseColor.rgb=mix(castPigment,vec3(.58,.608,.64)*(1.+.22*(pigment.r-.5)),frost);
   nr19H=((pigment.a-.78)*.0022*(1.-smoothstep(.009,.072,mpp)))*(1.-frost*.64);
 }
 `);
 s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 if(nr19Id.x>.5&&nr19Mat>.5){
   vec3 xx=cross(nr19Vy,normal),yy=cross(normal,nr19Vx);float det=dot(nr19Vx,xx);
   vec3 grad=(dFdx(nr19H)*xx+dFdy(nr19H)*yy)*sign(det)/max(abs(det),.00000004);
   vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
   vec3 along=normalize(up-normal*dot(up,normal));
   normal=normalize(normal-grad*min(1.,.125/max(.0001,length(grad)))-along*nr19Slope);
 }`);
 };return base;
}
