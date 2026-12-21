// Only the original formed upper platen and the removable lower cast shoe of
// the front-west guide. Both ranges are emitted by the original fabricator;
// the four narrow guides, plinth and original adjacent material are excluded.
// Rolled shoulder: unit is one world metre. Its small rise appears only in
// the lighting normal, never as displaced geometry, a painted halo or a shadow.
export const carriageLibrary=`
float cpgSeg(vec2 p,vec2 a,vec2 b){
 vec2 ab=b-a;return length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.,1.));
}
float cpgLine(vec2 p){
 // Three physical runs make a U-shaped folded return on the formed cover.
 // The lateral runs die out before the rear bed disappears into the cylinder.
 p.x=abs(p.x);p.y=(p.y-14.)*1.25;
 return min(cpgSeg(p,vec2(2.517,-.34),vec2(2.517,7.22)),
        min(cpgSeg(p,vec2(2.517,7.22),vec2(2.057,8.41)),
            cpgSeg(p,vec2(2.057,8.41),vec2(0.,8.41))));
}
float cpgRelief(vec2 q){
 float r=cpgLine(q),t=q.y;
 float gain=smoothstep(13.5,14.7,t);
 return gain*(.045*exp(-pow(r/.102,2.))-.005*exp(-pow((r-.161)/.049,2.)));
}
`;
export const carriagePBR=`
  vec2 cpq=vec2(0.);float cpBright=0.,cpBody=0.;float cpPit=0.,cpWr=0.;
  if(d09Area>10.5){
   vec2 fromDrum=vec2(-abs(f09SRaw.x),f09SRaw.z)-vec2(-30.5,11.7);
   cpq=vec2(dot(fromDrum,vec2(.7790193,.627)),dot(fromDrum,vec2(-.627,.7790193)));
   float placa=1.-step(11.5,d09Area);
   vec3 ng=normalize(f09SNormal);cpBody=smoothstep(.17,.65,ng.y);
   float r=cpgLine(cpq),pix=max(.012,max(fwidth(cpq.x),fwidth(cpq.y)));
   cpBright=placa*min(1.,.16/pix)*exp(-r*r/(.055*.055+.18*pix*pix))*smoothstep(13.7,14.65,cpq.y);
   vec4 panelScale=texture2D(foundryLayer,vec2(cpq.x*.142+.288,cpq.y*.118+.406));
   vec4 rolled=texture2D(foundryLayer,vec2(cpq.x*.77+.416,cpq.y*.073+.284));
   float clean=clamp(.31+.54*panelScale.a+.32*rolled.g,0.,1.);
   float dry=smoothstep(.26,.74,panelScale.g*.72+rolled.a*.28);
   float wet=cpBody*clamp(.34*(1.-dry)+.18*rolled.b,.0,.52);
   // Large-scale dark blue graphite variation follows the stock; no fake
   // light-facing "snow line". The turned shoe is a slightly coarser casting.
   vec3 stock=vec3(.105,.111,.124)*( .92+.38*(dry-.45)+.16*(rolled.g-.5) );
   if(placa<.5)stock=vec3(.112,.111,.119)*(.94+.31*(dry-.44)+.18*(panelScale.g-.5));
   vec3 old=diffuseColor.rgb;
   diffuseColor.rgb=mix(old,stock,cpBody*.80);
   diffuseColor.rgb*=1.-.22*wet;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.267,.278,.292),cpBright*cpBody*(.15+.24*clean));
   // Preserve the prior broad specular finish; the two slopes do not share one flat roughness.
   roughnessFactor=mix(roughnessFactor,clamp(.44+.12*(dry-.5)-.15*wet,.31,.56),cpBody*.39);
   roughnessFactor=mix(roughnessFactor,.315,cpBright*cpBody*.64);
   metalnessFactor=mix(metalnessFactor,.18+.20*clean,cpBody*.69);
   metalnessFactor=mix(metalnessFactor,.72,cpBright*cpBody*.76);
#ifdef CP_GRAPHITE_STOCK
   if(cpGraphiteReady>.5&&cpGraphiteOn>.5&&cpBody>.02){
     // Registered in actual mill coordinates. Mip selection uses derivative of
     // physical plate station; direction does not lock to the camera.
     float hand=step(0.,f09SRaw.x),toe=1.-placa;
     vec2 cmx=vec2(cpq.x,cpq.y*1.265)+vec2(.79*hand,3.12*toe+1.86*hand);
     vec4 broad=texture2D(cpGraphite,cmx/vec2(6.19,12.43)+vec2(.696,.247));
     vec4 mid=texture2D(cpGraphite,cmx/vec2(2.23,3.04)+vec2(.371,.712));
     vec4 fine=texture2D(cpGraphite,cmx/vec2(1.82,2.04)+vec2(.28,.33));
     float aged=(broad.a-.5)*.68+(mid.r-.5)*.55+(fine.b-.5)*.16;
     float reclaimed=smoothstep(.26,.73,.47*broad.r+.53*mid.g);
     diffuseColor.rgb*=1.+cpBody*(.85*aged+.21*(fine.g-.5));
     cpWr=cpBody*.68;
     // Binder becomes satin where rubbed; not the same hue and gloss all over.
     roughnessFactor=clamp(roughnessFactor+cpWr*(.115*(mid.a-.5)+.128*(fine.g-.5)-.078*reclaimed),.235,.72);
     metalnessFactor=clamp(metalnessFactor+cpWr*(.105*reclaimed-.06*(mid.r-.5)),.0,.86);
     cpPit=(fine.b-.5)*.00085+(mid.g-.5)*.0025;
   }
#endif

  }
`;
export const carriageNormal=`
  if(cpWr>.01){
    vec3 dpdx=dFdx(-vViewPosition),dpdy=dFdy(-vViewPosition);
    vec3 r1=cross(dpdy,normal),r2=cross(normal,dpdx);float det=dot(dpdx,r1);
    vec3 g=(r1*dFdx(cpPit)+r2*dFdy(cpPit))*sign(det)/max(.000001,abs(det));
    normal=normalize(normal-g*min(1.,.09/max(.00001,length(g)))*cpWr);
  }

  if(d09Area>10.5&&d09Area<11.5&&cpBody>.01){
   float cpStep=clamp(.33*max(fwidth(cpq.x),fwidth(cpq.y)),.005,.075);
   vec2 st=vec2(cpStep,0.);
   vec2 slope=vec2(cpgRelief(cpq+st)-cpgRelief(cpq-st),cpgRelief(cpq+st.yx)-cpgRelief(cpq-st.yx))*(.5/cpStep);
   vec3 nag=normalize(f09SNormal),u=vec3(-sign(f09SRaw.x)*.7790193,0.,.627),t=vec3(sign(f09SRaw.x)*.627,0.,.7790193);
   vec3 surfaceGradient=(u-nag*dot(nag,u))*slope.x+(t-nag*dot(nag,t))*slope.y;
   float fl=1.;
#ifdef CP_GRAPHITE_STOCK
   fl=cpFoldOn;
#endif
   normal=normalize(normal-mat3(viewMatrix)*surfaceGradient*cpBody*fl*min(1.,.28/max(.02,max(fwidth(cpq.x),fwidth(cpq.y)))));
  }
`;
