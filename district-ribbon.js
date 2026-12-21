// Sealed clerestories, one common draw for the east thermal plant and
// the neighbouring service yards. A four-float instance attribute carries
// the *actual* divisions used by the mullions. Geometry, shadows and culling
// remain the same as the rest of the district. There is no scene grab.
export function stripGlass(T) {
 const mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.337,metalness:.046});
 mat.customProgramCacheKey=()=> 'lineworks-insulated-clerestory-1';
 mat.onBeforeCompile=program=>{
  program.vertexShader=`
    attribute vec4 bayDims;
    varying vec4 vDoorLite;
    varying vec4 vRepetition;
    varying vec3 vLiteDirection;
  `+program.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    #ifdef USE_INSTANCING
      // The inner short edge of the box is painted zinc. Long elevations
      // use one coherent U, whichever side of the block they face.
      float endOn=step(.5,bayDims.z);
      float face=abs(mix(normal.z,normal.x,endOn));
      vec3 tangent=normalize(mat3(modelMatrix)*mix(instanceMatrix[0].xyz,instanceMatrix[2].xyz,endOn));
      vLiteDirection=tangent;
      vDoorLite=vec4((vec2(mix(position.x,position.z,endOn),position.y)+.5)*bayDims.xy,bayDims.xy);
      vRepetition=vec4(bayDims.w,face,instanceMatrix[3].y,dot(instanceMatrix[3].xz,vec2(.52,.17)));
    #else
      vDoorLite=vec4(0.,0.,1.,1.);
      vRepetition=vec4(1.,0.,0.,0.);
      vLiteDirection=vec3(1.,0.,0.);
    #endif
  `);
  program.fragmentShader=`
   varying vec4 vDoorLite;
   varying vec4 vRepetition;
   varying vec3 vLiteDirection;
   #define S09_APERTURE apertureRibbon
   float ribbonHash(vec2 p){
     vec3 f=fract(p.xyx*vec3(.1531,.1375,.1653));
     f+=dot(f,f.yzx+20.17);
     return fract((f.x+f.y)*f.z);
   }
   float ribbonRect(vec2 p,vec2 halfWidth,vec2 blur){
      vec2 q=1.-smoothstep(halfWidth-blur,halfWidth+blur,abs(p));
      return q.x*q.y;
   }
  `+program.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   bool workshop=vRepetition.x<0.;
   float bayCount=max(abs(vRepetition.x),1.),bayPitch=vDoorLite.z/bayCount;
   vec2 litePlane=vDoorLite.xy,liteBounds=vec2(bayPitch,vDoorLite.w);
   vec2 liteAA=clamp(.53*fwidth(litePlane)+.001,vec2(.001),liteBounds*vec2(1.1,1.7));
   float liteIndex=clamp(floor(litePlane.x/bayPitch),0.,bayCount-1.);
   vec2 liteCentre=litePlane-vec2((liteIndex+.5)*bayPitch,vDoorLite.w*.5);
   float unfiltered=1.-smoothstep(.34,.97,max(liteAA.x/bayPitch,liteAA.y/vDoorLite.w)*2.);
   vec2 liteTag=vec2(vRepetition.zw)+vec2(liteIndex+.321,liteIndex*3.771);
   float roomSeed=ribbonHash(liteTag);
   float roomHeat=smoothstep(.896,.936,ribbonHash(liteTag.yx+.316));
   vec3 sheetNormal=normalize(vNormal*mat3(viewMatrix));
   vec3 sheetEye=normalize((isOrthographic?vec3(0.,0.,1.):vViewPosition)*mat3(viewMatrix));
   float viewCos=abs(dot(sheetEye,sheetNormal));
   vec2 shear=vec2(dot(sheetEye,vLiteDirection),sheetEye.y)/max(.085,viewCos);
   // Project an eye ray backwards into a 37 cm lined louvre well.
   // The recessed end plate, lateral reveals and rear baffle have
   // different responses, strongest at shallow inspection angles.
   float axial=.371+roomSeed*.073;
   vec2 atPlate=liteCentre-shear*axial;
   vec2 wash=liteAA+min(abs(fwidth(atPlate-liteCentre)),liteBounds)*.45;
   float backFace=ribbonRect(atPlate,vec2(.493,.76)*liteBounds,wash);
   vec2 rearFilter=vec2((roomSeed-.5)*.175,(.19+.075*roomSeed)*vDoorLite.w);
   float ventLamp=ribbonRect(atPlate-rearFilter,vec2(.276*bayPitch,.038),wash);
   float gasket=ribbonRect(liteCentre,.5*liteBounds-vec2(.011,.013),liteAA);
   float lowerFace=1.-smoothstep(-.04,.14,litePlane.y+.06*roomSeed);
   float drainage=1.-smoothstep(.003+liteAA.y,.052+liteAA.y*2.,abs(litePlane.y-.018));
   float rivetStreak=1.-smoothstep(.16-.01,.16+liteAA.x+.029,abs(abs(liteCentre.x)-bayPitch*.443));
   float condensate=unfiltered*(.237*lowerFace+.57*drainage+.193*lowerFace*rivetStreak);
   float underseal=(1.-unfiltered)*.035+unfiltered*(1.-gasket);
   float plateTone=mix(.69,1.09,backFace)*(.91+.18*roomSeed);
   float lightSlot=step(.5,vRepetition.y);
   float readable=unfiltered*lightSlot;
   float film=mix(.028,.063*lowerFace+.043*roomSeed,readable)+.077*condensate;
   float workshopInsert=0.,workshopHead=0.,workshopToe=0.,workshopL=0.,workshopR=0.,workshopTrim=0.; vec3 workshopBacking=diffuseColor.rgb;
   diffuseColor.rgb*=mix(.88,mix(.926,plateTone,unfiltered)*(1.-.627*underseal),lightSlot);
   diffuseColor.rgb+=condensate*.072*vec3(.82,.91,1.);
   // The head and the transoms shield the reflected sky, without
   // suppressing the direct daylight already occluded by their meshes.
   float passSide=1.-smoothstep(.5*bayPitch-liteAA.x,.5*bayPitch+liteAA.x,abs(liteCentre.x-.028*shear.x));
   float passUp=1.-smoothstep(.5*vDoorLite.w-liteAA.y,.5*vDoorLite.w+liteAA.y,liteCentre.y-.035*shear.y);
   float apertureRibbon=mix(.833,passSide*passUp,readable);
   // One warm line or a pair of cooler relays behind the slotted tray.
   // At distance use its projected radiant area, not an unfiltered dot.
   float dropScreen=1.-smoothstep(.012+liteAA.x,.036+liteAA.x,abs(atPlate.x-.088));
   float shadowQ=1.-.69*dropScreen*step(.46,roomSeed);
   float spill=ribbonRect(atPlate-rearFilter,vec2(.307*bayPitch,.074),wash+vec2(.102,.077));
   float occupancy=viewCos*.21+.79;
   float litSlot=backFace*(.071+.15*spill+shadowQ*ventLamp)*roomHeat*occupancy;
   vec3 fixture=mix(vec3(.188,.114,.061),vec3(.101,.134,.149),smoothstep(.64,.691,roomSeed));
   if(workshop){
      // No invented rear louvre, illuminated room or baked-in blue highlight.
      // The rough, dark workshop behind the pane contributes a small diffuse return;
      // otherwise use the same view-dependent, parallax-occluded winter sky as the scene.
      float paneSeal=unfiltered*(1.-gasket);
      // Two warm recessed workshop inserts in the owner reference. Their true material
      // cannot be recovered from RGB: represent an unlit ochre lining behind the pane,
      // with a 74 mm zinc-toned reveal instead of baking an amber highlight or lamp.
      vec2 innerPlane=liteCentre-shear*.074;
      vec2 insetSize=.5*liteBounds-vec2(.056,.044);
      float lining=ribbonRect(innerPlane,insetSize,liteAA+min(abs(fwidth(innerPlane-liteCentre)),liteBounds)*.49);
      float paneLining=mix(.823,lining,unfiltered)*lightSlot;
      float footDust=unfiltered*(1.-smoothstep(.008,.095,litePlane.y));
      diffuseColor.rgb=workshopBacking*mix(.87,(.34+.16*footDust)*(.974+.045*roomSeed),lightSlot)
                       +lightSlot*footDust*vec3(.013,.012,.011);
      workshopInsert=paneLining;
      // The reference normal has one continuous tilted head across each bank;
      // these are sub-metre bezel seats, not a light stripe per mullion. Filter
      // by pixel footprint, preserving highlight energy in the distant hero.
      vec2 ed=.52*max(fwidth(litePlane),vec2(.003));
      float a=vDoorLite.w-litePlane.y,b=litePlane.y,c=litePlane.x,d=vDoorLite.z-litePlane.x;
      workshopHead=lightSlot*clamp((min(.071,a+ed.y)-max(0.,a-ed.y))/(2.*ed.y),0.,1.);
      workshopToe=lightSlot*clamp((min(.038,b+ed.y)-max(0.,b-ed.y))/(2.*ed.y),0.,1.);
      workshopL=lightSlot*clamp((min(.044,c+ed.x)-max(0.,c-ed.x))/(2.*ed.x),0.,1.);
      workshopR=lightSlot*clamp((min(.044,d+ed.x)-max(0.,d-ed.x))/(2.*ed.x),0.,1.);
      workshopTrim=max(max(workshopHead,workshopToe),max(workshopL,workshopR));
      apertureRibbon=mix(1.,min(passSide,passUp),readable);
      film=.047+.24*footDust+.018*roomSeed;
      underseal=paneSeal;
   }else totalEmissiveRadiance+=fixture*mix(.010,litSlot,unfiltered)*lightSlot;
  `).replace('#include <color_fragment>',`
   #include <color_fragment>
   if(workshopInsert>.0||workshopTrim>.0){
      // Instance paint is applied AFTER map_fragment in Three. Override only
      // this lining's physical reflectance here; keep its slight preexisting batch variation.
      float tintGain=1.;
      #ifdef USE_INSTANCING_COLOR
        tintGain=clamp(vColor.g/.09990,.9,1.1);
      #endif
      vec3 insetBacking=vec3(.558,.227,.041)*(.95+.10*roomSeed)*tintGain;
      diffuseColor.rgb=mix(diffuseColor.rgb,insetBacking,workshopInsert);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.153,.158,.157),workshopTrim);
   }
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(mix(.69,.236+film+.16*underseal,lightSlot),.228,.78);
   roughnessFactor=mix(roughnessFactor,.47,workshopTrim);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   // Centre bow is bounded by the actual sheet and fades below a pixel.
   vec2 sheetBow=liteCentre/liteBounds*(.006+.005*roomSeed)*readable;
   normal=normalize(normal+mat3(viewMatrix)*(vLiteDirection*sheetBow.x+vec3(0.,sheetBow.y,0.)));
   if(workshopTrim>.0)
      normal=normalize(normal+mat3(viewMatrix)*(vec3(0.,.81*workshopHead-.32*workshopToe,0.)+vLiteDirection*(.39*workshopR-.39*workshopL)));
  `);
 };
 return mat;
}

