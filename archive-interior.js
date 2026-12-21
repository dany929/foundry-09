import {archiveFrontJambs} from './archive-bays.js';

// Thin glazing looks into the backing drum. Each support is a radial
// partition; all panes between two posts see one room in world space.
// The lens moves, the shelving and a service light stay in place.
export const ARCHIVE_VIEW=`
  // Capillary deposits: coarse pockets on the gasket and short fingers
  // carried down the pane. Never sample an unfiltered repeating sine.
  float f09Salt(float u){
    vec2 j=fract((floor(u)+vec2(.0,1.))*.1031);
    j*=j+33.33;
    j=fract(j*(j+j));
    float w=fract(u);
    return mix(j.x,j.y,w*w*(3.-2.*w))-.5;
  }
  // Project from a room receiver through the curved glazing and the outer
  // reveal. Vertical bars mask the sun before the room sees cloud cover.
  float f09Stop(vec3 p,vec3 s,float R){
    float b=dot(p.xz,s.xz),k=max(0.,R*R-dot(p.xz,p.xz));
    return k/max(.001,b+sqrt(b*b+k*dot(s.xz,s.xz)));
  }
  float f09Slats(vec3 target,vec3 s,float heading,float slope,float h,float w){
    float t=f09Stop(target,s,10.997),rim=f09Stop(target,s,11.595);
    vec3 q=target+s*t,outer=target+s*rim;
    float rail=min(min(q.y,h-outer.y),min(q.z*slope-abs(q.x),outer.z*slope-abs(outer.x)));
    float pen=.7*w+.013*rim;
    float opening=smoothstep(-pen,pen,rail);
    float phase=(heading+atan(q.x,max(.01,q.z)))*15.91549431;
    float nearBar=.691*abs(fract(phase+.5)-.5);
    float beam=smoothstep(.052-pen,.052+pen,nearBar);
    return opening*mix(beam,.85,smoothstep(.07,.24,pen));
  }
  vec3 f09Archive(vec3 o,vec3 d,vec2 cut,float row,float wing,float pixel,
                   vec3 sunlight,float strength,float height){
    float a=.5*(cut.x+cut.y),m=tan(.5*(cut.y-cut.x));
    vec2 radius=vec2(sin(a),cos(a)),tangent=vec2(radius.y,-radius.x);
    vec3 p=vec3(dot(o.xz,tangent),o.y,dot(o.xz,radius));
    vec3 v=vec3(dot(d.xz,tangent),d.y,dot(d.xz,radius));
    // Upper and lower slabs bound a 2.839 m tall room.
    vec2 sides=vec2(p.z*m+p.x,p.z*m-p.x)/
       max(vec2(.0005),vec2(-v.z*m-v.x,-v.z*m+v.x));
    float up=(1.913-p.y)/max(.0005,v.y);
    float down=(.926+p.y)/max(.0005,-v.y);
    float backT=(p.z-7.92)/max(.0005,-v.z);
    float end=max(0.,min(min(min(sides.x,sides.y),min(up,down)),backT));
    vec3 z=p+end*v;
    float bay=floor(a*1.59154943+.5);
    float line=mod(3.*bay+4.*row+2.*wing,11.);
    float warm=1.-step(.5,min(abs(line),min(abs(line-4.),abs(line-7.))));
    float offset=fract((bay+9.)*.723+wing*.448+row*.317);
    float hoodW=min(.627,8.*m-.117), spanX=max(.0,9.*m-hoodW-.13);
    float lightX=clamp((offset-.5)*11.2*m,-spanX,spanX);
    vec3 lamp=vec3(lightX,1.692,9.255);
    vec3 toward=lamp-z;
    float width=min(.27,.014+.56*pixel*(1.+.134*end));
    // Winter daylight through the opening decays towards the core.
    float flight=smoothstep(7.92,11.,z.z);
    float tile=clamp(1.-abs(z.x)/(m*z.z+.0001),0.,1.);
    float ambient=(.45+flight*.55)*(.6+.4*tile);
    float side=step(min(sides.x,sides.y),end);
    float orientation=1.-.34*side-.57*step(min(up,down),end);
    float irradiance=.123*warm/(1.+.685*dot(toward,toward));
    vec3 base=vec3(.0058,.0063,.0069)*ambient+
               vec3(1.,.61,.278)*irradiance;
    vec3 room=base*orientation;
    // Metal shelving set 630 mm forward of the rear wall. The centre
    // aisle and two ranges have their own occlusion, even across a jamb.
    float t=(p.z-8.55)/max(.0005,-v.z);
    vec2 rack=p.xy+t*v.xy;
    float aisle=abs(rack.x-(.5-offset)*.61)-.452;
    float lip=min(min(1.29-rack.y,rack.y+.82),min(aisle,8.55*m-.187-abs(rack.x)));
    float mask=smoothstep(-width,width,min(lip,end-t));
    vec2 unitShelf=vec2(.75+.17*offset,.362);
    vec2 ix=(rack+vec2(.23,.144))/unitShelf;
    vec2 cell=floor(ix);
    vec2 rest=fract(ix);
    float edge=abs(rest.x-.5)*unitShelf.x;
    float shelf=abs(rest.y-.5)*unitShelf.y;
    float rail=1.-smoothstep(.019-width,.031+width,min(edge,shelf));
    float gap=1.-smoothstep(.14-width,.17+width,shelf);
    float book=fract(.179*cell.x+.433*cell.y+.310*cell.x*cell.y+offset);
    float finish=mix(.32,1.21,gap)*(1.-.74*book);
    float openDoor=step(.89,fract((cell.x+2.)*.591+row*.19));
    finish=mix(finish,.092,openDoor);
    float front=smoothstep(.51,.88,fract(cell.x*.4022+offset));
    finish=mix(finish,.47+.5*book,front);
    rail*=1.-.76*front;
    float shelfFocus=1.-smoothstep(.052,.19,width);
    float drawers=mix(.487,mix(finish,.145,rail),shelfFocus);
    room=mix(room,base*drawers,mask);
    if(strength>.001){
      vec3 sun=vec3(dot(sunlight.xz,tangent),sunlight.y,dot(sunlight.xz,radius));
      vec3 target=mix(z,vec3(rack,8.55),mask);
      float gate=f09Slats(target,sun,a,m,height,width);
      float backLit=mix(max(.0,sun.z)*(1.-step(min(up,down),end)),sun.z*drawers,mask);
      float sideLit=max(.0,dot(normalize(vec2(-sign(z.x),m)),sun.xz));
      float facing=max(.0,mix(backLit,sideLit,side*(1.-mask)));
      room+=vec3(.076,.044,.018)*strength*gate*facing*smoothstep(.06,.38,sun.z);
    }
    // A suspended work light. The actual aperture vanishes first at
    // grazing incidence; the broad wall bounce remains visible.
    float l=(lamp.y-p.y)/max(v.y,.001);
    vec2 hood=abs(p.xz+v.xz*l-lamp.xz);
    float stop=min(min(hoodW-hood.x,.081-hood.y),end-l);
    float span=width/max(.1,v.y);
    float visor=smoothstep(-span,span,stop+.064);
    float lens=smoothstep(-span,span,stop)*min(1.,.085/span);
    room=mix(room,vec3(.0014,.0016,.0019),visor);
    room+=warm*vec3(.131,.076,.033)*lens;
    // Two short rods from the ceiling; a dark return under the hood.
    float cordDistance=(p.z-lamp.z)/max(.001,-v.z);
    vec2 cord=p.xy+v.xy*cordDistance-lamp.xy;
    float stem=min(min(cord.y,.214-cord.y),.012-abs(abs(cord.x)-hoodW*.758));
    float shade=smoothstep(-width,width,min(stem,end-cordDistance))*min(1.,.016/width);
    room*=1.-.77*shade;
    return room;
  }
`;

export const ARCHIVE_TAP=`
  float archivePixel=max(.692*duskFoot,fwidth(duskRelY));
  // Under ~3 pixels per pane the original coarse occupation is adequate.
  float archiveFade=duskPanes*(1.-smoothstep(.085,.245,archivePixel));
  if(archiveFade>.001){
    float archiveA=duskU*.06283185307;
    float archiveRow=floor((vp.y-duskGlazeHeight)/duskPitch);
    float archiveWing=step(0.,vp.x)+2.*step(vp.z,0.);
    float archivePitch=mix(${archiveFrontJambs.pitch.toFixed(3)},7.33876,step(vp.z,0.));
    float archiveOrigin=mix(${archiveFrontJambs.origin.toFixed(3)},5.1371,step(vp.z,0.));
    float archiveStart=archiveOrigin+archivePitch*floor((11.68*archiveA-archiveOrigin)/archivePitch);
    vec2 archiveLimits=vec2(archiveStart+.265,archiveStart+archivePitch-.265)/11.68;
    #ifdef S09_APERTURE
      if(vS09Bounds.w>vS09Bounds.z)archiveLimits=vS09Bounds.zw;
    #endif
    archiveLimits=clamp(archiveLimits,vec2(-1.081408715),vec2(3.14159265));
    vec3 archiveEye=vec3(duskRing.x,duskRelY,duskRing.y);
    vec3 archiveDir=-vec3(wo.x*sign(vp.x),wo.y,wo.z*sign(vp.z));
    if(archiveLimits.y-archiveLimits.x>.05){
      vec3 localSun=vec3(0.);
      float sunReturn=0.;
      #ifdef S09_GLAZE
        localSun=vec3(s09SunDir.x*sign(vp.x),s09SunDir.y,s09SunDir.z*sign(vp.z));
        if(s09SunMode>.5) sunReturn=s09CloudTrans(vp)*(1.-smoothstep(.056,.122,archivePixel));
      #endif
      vec3 inside=f09Archive(archiveEye,archiveDir,archiveLimits,archiveRow,archiveWing,archivePixel,
                            localSun,sunReturn,duskPaneH);
      interior=mix(interior,inside,archiveFade);
    }
  }
`;

