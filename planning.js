// Six buildable clearings, not a camera overlay. District demand and admission are
// discrete: a housing block can open only when all 64 members have heat and transit.
export const sites=[[9,-114,14,12],[68,-116,12,12],[-62.5,-64,12,10],[85,23,13,12],[-94,31,11,11],[49,93,13,12]];
export function capacity(state) {
 const count=id=>state.filter(n=>n===id).length;
 const beds=count(1)*64,heat=64+count(2)*128,bus=64+count(3)*64;
 return {beds,heat,bus,active:Math.min(192,beds,heat,bus)};
}
const labels=['Свободно','Жилой блок','Котельная','Депо'];
const slot='foundry.sector09.sites.v1';

export function blocks({THREE:T,scene,registerCollider,registerGround,compact,sunsetWeather},facade){
 const group=new T.Group();group.name='Район / застройка';scene.add(group);
 const box=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,compact?10:18);
 let concrete=facade||new T.MeshLambertMaterial({color:0xffffff});
 // Glazing is a box at a real recess, not a glowing wall. Stamp data are
 // stable across build/undo. Even six occupied homes fit this reusable slot.
 const panels=new T.BoxGeometry();
 const stamp=new T.InstancedBufferAttribute(new Float32Array(3*sites.length*128),3);
 panels.setAttribute('roomStamp',stamp);
 const lit=new T.MeshBasicMaterial({color:0xffffff});
 const sky=scene.getObjectByName('SKY · Зимняя дымка')?.material?.uniforms;
 if(sky?.uCloud&&sky?.s09Clouds){
   lit.customProgramCacheKey=()=> 'plotted-room-return-01';
   lit.onBeforeCompile=shader=>{
     for(const key of ['uCloud','uHorizon','uSun','s09Clouds','s09CloudClock','s09CloudShift','s09SunDir','s09SunMode'])
       shader.uniforms[key]=sky[key];
     const shared='varying vec3 p09Tag,p09World,p09Normal; varying vec4 p09Size;\n';
     shader.vertexShader='attribute vec3 roomStamp;\n'+shared+
       shader.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       vec3 ext=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
       p09World=(mvPosition.xyz * mat3(viewMatrix))+cameraPosition;
       p09Tag=roomStamp;
       p09Normal=normal;
       vec3 tang=vec3(normal.z,0.,-normal.x);
       p09Size=vec4(dot(tang,position*ext),position.y*ext.y,max(ext.x,ext.z),ext.y);
       if(dot(abs(normal),ext)>min(ext.x,ext.z)+.001)p09Tag.x=-1.;
     `);
     shader.fragmentShader=shared+`
       uniform sampler2D uCloud,s09Clouds;
       uniform vec3 uHorizon,uSun,s09SunDir;
       uniform vec2 s09CloudShift;
       uniform float s09SunMode,s09CloudClock;
       vec3 p09Pane(vec3 tint){
         if(p09Tag.x<-.5)return vec3(.028,.031,.036);
         if(p09Tag.x<.5)return tint*1.22;
         vec3 n=normalize(p09Normal),t=vec3(n.z,0.,-n.x);
         vec3 v=normalize(isOrthographic?vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):cameraPosition-p09World);
         float cosine=clamp(dot(v,n),.064,1.);
         vec2 uv=p09Size.xy,h=.5*p09Size.zw;
         float rnd=p09Tag.z, power=p09Tag.y;
         // First wall intersection of the eye ray, 1.5–3.3 m behind the glass.
         vec2 slope=vec2(dot(v,t),v.y)/cosine;
         vec2 depth=(h+sign(slope)*uv)/max(abs(slope),vec2(.00001));
         float back=1.52+1.74*rnd,hit=min(back,min(depth.x,depth.y));
         vec2 room=uv-slope*hit;
         float reveal=smoothstep(.0,.108,hit);
         float side=(hit<back&&depth.x<depth.y)?1.:0.;
         float soffit=(hit<back&&depth.y<=depth.x)?1.:0.;
         float variation=.54+.27*side+.22*soffit+.10*room.y;
         float seam=abs(uv.x-slope.x*.12);
         float shade=mix(.42,1.,1.-smoothstep(.47,.57,seam/h.x+.48*(rnd-.5)));
         float glow=1.-smoothstep(.09,.62,abs(hit-(.57+.66*rnd)));
         float strip=1.-smoothstep(.16,.224,abs(room.x-.55*(rnd-.5)));
         float lamp=glow*strip*soffit*step(0.,room.y);
         vec3 roomCol=mix(vec3(.012,.014,.016),vec3(.028,.031,.038),rnd);
         if(power>.001)roomCol=tint*power*(variation*shade+lamp*.99);
         roomCol*=mix(.40,1.,reveal);
         if(p09Tag.x>1.5){
           float flute=.5+.5*sin(uv.x*135.);
           float fine=1.-smoothstep(.013,.041,fwidth(uv.x));
           float soft=.66+.25*(uv.y/h.y)+.11*flute*fine;
           roomCol=mix(roomCol,tint*(.19+.81*power)*soft,.72);
         }
         // The same low-frequency weather field as the skyline, sampled
         // along the reflected direction. No screen texture or second view.
         vec3 r=reflect(-v,n);
         float alt=max(r.y,0.);
         vec2 travel=r.xz/(alt+.12);
         vec3 reflected;
         if(s09SunMode>.5){
           vec2 foot=(p09World.xz+max(0.,194.-p09World.y)*r.xz/max(.112,alt)
                     +vec2(3.66,1.44)*s09CloudClock+s09CloudShift)/1440.;
           float cover=textureLod(s09Clouds,foot,2.5).r;
           float mu=max(0.,dot(r,s09SunDir));
           reflected=mix(vec3(.102,.155,.200),vec3(.237,.23,.21),smoothstep(.24,.65,cover));
           reflected+=vec3(.61,.39,.182)*pow(mu,38.)*(1.-.63*cover);
         }else{
           float cloud=texture2D(uCloud,travel*vec2(.128,.20)+.47).r;
           vec3 skyTint=mix(vec3(.195,.302,.435),vec3(.707,.767,.825),.78*smoothstep(.30,.76,cloud));
           reflected=mix(uHorizon,skyTint,pow(alt,.4));
           reflected+=vec3(.308,.246,.182)*pow(max(0.,dot(r,uSun)),9.);
         }
         vec3 ground=mix(vec3(.083,.092,.103),vec3(.385,.454,.514),smoothstep(.24,.77,-r.y));
         reflected=mix(ground*mix(1.,.41,s09SunMode),reflected,smoothstep(.028,.33,r.y));
         float fresnel=.047+.67*pow(1.-cosine,5.);
         float border=min(h.x-abs(uv.x),h.y-abs(uv.y));
         vec3 result=mix(roomCol,reflected,fresnel);
         float frost=1.-smoothstep(.008,.068,border);
         return mix(result,vec3(.14,.16,.18),frost*.13);
       }
     `+shader.fragmentShader.replace('#include <color_fragment>',`
         #include <color_fragment>
         diffuseColor.rgb=p09Pane(diffuseColor.rgb);
       `);
   };
 }
 // Use the existing mineral program and noise map. The canopy illuminates
 // only its own lower wall and doorstep, never the back wall or roof.
 const baseStone=facade||concrete;
 const origins=new T.InstancedBufferAttribute(new Float32Array(4*sites.length*512),4);
 box.setAttribute('lotStamp',origins);
 if(facade&&sky){
   const key=facade.customProgramCacheKey(),coat=facade.onBeforeCompile;
   concrete=facade.clone();
   concrete.customProgramCacheKey=()=>key+'-steps-return-1';
   concrete.onBeforeCompile=function(shader,r){
     coat.call(this,shader,r);
     if(!shader.uniforms.winterSilt)return;
     const common='varying vec4 v09Lot;\n';
     shader.vertexShader='attribute vec4 lotStamp;\n'+common+
       shader.vertexShader.replace('#include <begin_vertex>',`
         #include <begin_vertex>
         v09Lot=lotStamp;
       `);
     shader.fragmentShader=common+shader.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       vec2 l09=slabPos.xz-v09Lot.xy;
       float d09=v09Lot.z,b09=abs(v09Lot.w);
       bool shed09=v09Lot.w<0.;
       float face09=l09.y-d09;
       float offset09=abs(l09.x)-b09;
       float dx09=shed09?abs(abs(l09.x)-.452*b09):abs(l09.x);
       vec3 norm09=normalize(vNormal*mat3(viewMatrix));
       // The 20 cm step is salted in front of each door. Flanking snow
       // survives along the exposed edge and in leeward corners. No extra
       // geometry or additional texture upload; this is a thin coating.
       if(abs(slabPos.y-.20)<.003 && norm09.y>.91){
         float edge09=max(offset09,abs(l09.y)-d09);
         float noise09=texture2D(winterSilt,slabPos.xz*.314).r;
         float fine09=texture2D(winterSilt,slabPos.xz*1.74).r;
         float strip09=dx09-(shed09?b09*.288:.715);
         float grit09=(noise09-.51)*.44+(fine09-.5)*.17;
         float traffic09=(face09>0.?1.:0.)*(1.-smoothstep(-.27,.67,strip09+grit09*2.));
         float spread09=smoothstep(.315,.69,edge09+grit09);
         float lip09=1.-smoothstep(.19,.42,edge09+grit09*.45);
         float frost09=max(spread09,lip09*.72)*(1.-traffic09);
         vec3 wet09=diffuseColor.rgb*(.89+.17*noise09-.49*traffic09);
         diffuseColor.rgb=mix(wet09,vec3(.621,.650,.684)*(.85+.26*fine09),frost09);
       }
       if(shed09 && abs(face09-.084)<.002 && slabPos.y>.312 && slabPos.y<4.346 && norm09.z>.91){
         float pitch09=(4.346-.312)/23.;
         float track09=(slabPos.y-.312)/pitch09;
         float base09=fract(track09+.5)-.5;
         float fw09=max(.002,fwidth(track09));
         float joint09=(1.-smoothstep(.003,.046+.53*fw09,abs(base09)))*(.072/max(.072,fw09));
         float return09=(1.-smoothstep(.006,.073+.37*fw09,abs(base09-.085)))*(.1/max(.10,fw09));
         float contour09=mix(-.064,-.78*joint09+.195*return09,1.-smoothstep(.25,.8,fw09));
         float grime09=1.-smoothstep(.24,.82,slabPos.y);
         diffuseColor.rgb*=1.+contour09-.27*grime09;
       }
       if(abs(face09)<.002 && slabPos.y>.87 && slabPos.y<3.56 && !shed09){
         // Two ties and board joint placed relative to the door bay.
         float edgeX=abs(l09.x)-1.24;
         float gap09=max(.61,b09-1.24);
         float pitch09=gap09/ceil(gap09/2.52);
         float joint09=abs(fract(edgeX/pitch09+.5)-.5)*pitch09;
         float foot09=max(fwidth(l09.x),.004);
         float groove09=(1.-smoothstep(.003,.013+foot09,joint09))*(.011/max(.011,foot09));
         diffuseColor.rgb*=1.-.33*groove09*smoothstep(.47,.53,edgeX);
       }
     `).replace('#include <emissivemap_fragment>',`
       #include <emissivemap_fragment>
       if(face09>-.134 && slabPos.y<(shed09?4.513:2.835)){
         float halfBar=shed09?b09*.388-.306:.6195;
         vec3 beam=vec3(-sign(shed09?abs(l09.x)-.452*b09:l09.x)*max(dx09-halfBar,0.),
                         (shed09?4.513:2.835)-slabPos.y,(shed09?.259:.48)-face09);
         if(shed09 && l09.x<0.)beam.x=-beam.x;
         float r2=dot(beam,beam);
         float scatter=(.15+.85*max(dot(norm09,beam),0.)*beam.y/max(.049,r2));
         float cut=1.-smoothstep(1.12,5.9,max(dx09-halfBar,0.)+r2*.22);
         float area=(shed09?1.01:1.31)*scatter*cut/(.49+r2);
         totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.604,.30)*area;
       }
     `);
   };
 }
 const unregister=[],pose=new T.Object3D();
 // A single live floor follows construction, removal and undo. The paving
 // projects beyond the wall collision, and is a step, not an obstacle.
 const plates=[];
 registerGround?.((x,z)=>{
   for(const [cx,cz,u,v] of plates)
     if(Math.abs(x-cx)<=u&&Math.abs(z-cz)<=v)return .2;
 });
 function build(state) {
   plates.length=0;
   for(const remove of unregister)remove?.();
   unregister.length=0;
   group.children.forEach(m=>m.dispose());group.clear();
   let open=capacity(state).active,seed=344;
   const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
   const bins=[[],[],[]],heights=[],mouths=[];
   // Geometry is packed in three GPU draws for all six sites together.
   state.forEach((id,i)=>{
     const [cx,cz,width,depth]=sites[i],w=width-1.55,d=depth-2.1;
     const h=[0,24.8,8.9,5.6][id];heights.push([0,26.3,20.4,7.1][id]);
     if(!id)return;
     // Coordinate system local to the existing surveyed plot. +Z is the
     // door face. All pads, sills, doors and roof caps meet at real heights.
     seed=Math.imul(17537,i+1)+id*9001;
     const B=w*.5,D=d*.5, pair=[-1,1];
     const wall=[0,0xaaa494,0x95897b,0x929093][id],snow=0xdedfe2,edge=0x454448,sill=0x777371,iron=0x353438;
     const galvanized=0x8b8983,rubber=0x222125,oxide=0x935335,ivory=0xc7c4b9,shade=0x57504c;
     const occupied=id===1&&open>0;if(occupied)open-=64;
     // All six modules share the original three material batches.
     function p(x,y,z,sx,sy,sz,tint,k=0,kind=0,power=0){
       pose.position.set(cx+x,y,cz+z);pose.scale.set(sx,sy,sz);pose.updateMatrix();
       bins[k].push([pose.matrix.clone(),new T.Color(tint).multiplyScalar(.955+rand()*.082),kind,power,rand(),cx,cz,D,id===3?-B:B]);
     }
     const box=(x,sx,a,b,z0,z1,tint,k,l,v)=>p(x,(a+b)*.5,(z0+z1)*.5,sx,b-a,z1-z0,tint,k,l,v);
     const panel=(x,sx,a,b,z0,z1,tint,k,l,v)=>box(x,sx,a,b,D+z0,D+z1,tint,k,l,v);
     const face=(s,x,sx,a,b,z0,z1,tint,k,l,v)=>p(x,(a+b)*.5,s*(D+.5*(z0+z1)),sx,b-a,z1-z0,tint,k,l,v);
     const stack=(x,z,a,b,diameter,color)=>p(x,(a+b)*.5,z,diameter,b-a,diameter,color,1);
     const slab=(a,b,lip,c)=>box(0,w+2*lip,a,b,-D-lip,D+lip,c);
     const bare=(x,sx,lo,hi,z0,z1)=>panel(x,sx,lo,hi,z0,z1,0xffcf8b,2);
     registerCollider&&unregister.push(registerCollider(cx-B-.19,cz-D-.19,cx+B+.19,cz+D+.22,-1,h+.45));
     const rx=.5*(width-.27),rz=.5*(depth-.27);
     // Lot 03 is tangent to the turning radius of the service loop.
     // Its two short precast returns clear the tyre sweep. Floor queries
     // use exactly the same dimensions, including when the lot is rebuilt.
     function paving(x0,x1,z1){
       const x=(x0+x1)*.5,z=(z1-rz)*.5,u=x1-x0,v=z1+rz;
       plates.push([cx+x,cz+z,u*.5,v*.5]);
       p(x,.10,z,u,.20,v,0x87837f);
     }
     if(i===2){
       paving(-rx,4.86,rz);paving(4.86,5.44,4.40);paving(5.44,rx,4.136);
     }else paving(-rx,rx,rz);
     const stem=(a,b,lip,c)=>box(0,w+2*lip,a,b,-D-lip,D-.18,c);
     stem(.2,.85,.18,shade);
     // Small enamel number by the active entrance. It always names this
     // actual lot (1–6), independently of the order in which it was built.
     function number(x,y,z){
       const span=.53;
       panel(x,span,y-.186,y+.186,z,z+.03,0x494343);
       panel(x,span-.027,y-.172,y+.172,z+.03,z+.036,id===2?0x794536:0x515754);
       const digits=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d];
       for(const [slot,digit] of [[-.096,0],[.096,i+1]]){
         let n=0;
         for(const [u,v,flat] of [[0,.11,1],[.063,.055,0],[.063,-.055,0],[0,-.11,1],[-.063,-.055,0],[-.063,.055,0],[0,0,1]]){
           if(!(digits[digit]&(1<<n++)))continue;
           const dy=flat?.0105:.043;
           panel(x+slot+u,flat?.12:.021,y+v-dy,y+v+dy,z+.036,z+.041,0xd8d2bf);
         }
       }
     }
     // Thin folded downpipe. Brackets touch both the backing wall and
     // pipe and only occur on the opaque piers, never across the glazing.
     function leader(x,a,b){
       panel(x,.124,a,b,.038,.139,0x585454);
       for(let y=a+.39;y<b-.09;y+=2.95){
         panel(x,.164,y,y+.056,0,.038,iron);
         panel(x,.164,y,y+.056,.139,.159,galvanized);
       }
       panel(x,.151,b,b+.074,0,.155,edge);
     }
     if(id!==3){
       stem(.85,3.56,0,wall);
       const leaf=1.13,cut=1.24;
       for(const s of pair){
         panel(s*(B+.18+cut)*.5,B+.18-cut,.2,.85,-.18,.18,shade);
         panel(s*(B+cut)*.5,B-cut,.85,2.84,-.18,0,wall);
         panel(s*(leaf+cut)*.5,cut-leaf,.2,2.72,-.18,.118,edge);
         panel(s*(leaf+.045),.035,.2,2.72,.118,.137,sill);
       }
       panel(0,w,2.84,3.56,-.18,0,wall);
       panel(0,2*cut,2.72,2.84,-.18,.118,edge);
       panel(0,2*leaf,.2,.247,-.18,.145,galvanized);
       panel(0,2*leaf,.247,2.72,-.18,-.051,rubber);
       for(const s of pair){
         const c=s*.565;
         panel(c,1.101,.258,2.707,-.051,.012,id===1?0x555950:0x695249);
         panel(c,1.101,.26,.46,.012,.026,0x777776);
         panel(c,.66,1.598,2.13,.012,.044,iron);
         panel(c,.591,1.633,2.095,.044,.057,occupied||id===2?0xe8ba80:0x56616b,2,2,occupied||id===2?.58:0);
         panel(c,.685,1.579,1.598,.012,.067,sill);
         for(const v of [.945,1.307])panel(s*.124,.037,v-.022,v+.022,.012,.096,edge);
         panel(s*.124,.036,.914,1.337,.096,.134,galvanized);
         for(const v of [.763,2.40])panel(s*1.058,.085,v-.063,v+.063,.012,.034,sill);
       }
       number(-1.75,1.744,0);
       panel(1.478,.19,1.177,1.508,0,.075,edge);
       panel(1.478,.137,1.331,1.464,.075,.087,iron);
       bare(1.478,.096,1.417,1.435,.087,.090);
       for(const s of pair){
         panel(s*1.36,.085,2.70,2.93,0,.113,iron);
         panel(s*1.36,.085,2.84,2.93,.113,.876,edge);
         leader(s*(B-.289),.85,h-.399);
       }
       // Projecting drip edge and a shielded lamp actually attached to it.
       panel(0,3.11,2.93,3.044,0,1.165,edge);
       panel(0,3.11,2.89,2.93,1.126,1.165,sill);
       panel(0,3.16,3.044,3.112,0,1.183,snow);
       panel(0,1.31,2.862,2.93,.392,.568,sill);
       bare(0,1.239,2.835,2.862,.42,.54);
     }
     if(id===1){
       // Each bay is recessed 107 mm behind its pier; glass and inset
       // joinery follow the same 2.95 m floor pitch, including at the sides.
       let last=3.56;
       for(let j=0;j<7;j++){
         const y=4.72+j*2.95,a=y-.83,b=y+.83;
         slab(last,a-.152,0,wall);
         slab(a-.152,a,0,sill);
         box(0,w-.32,a,b,-D+.18,D-.18,edge);
         for(const s of pair){
           face(s,0,w-1.49,a-.117,a,-.0,.172,edge);
           face(s,0,w-1.49,a,a+.032,0,.172,snow);
           const n=5,span=w-1.58,step=span/n;
           face(s,0,span,a,b,-.18,-.134,rubber);
           for(const jx of pair)face(s,jx*(B-.395),.79,a,b,-.18,0,wall);
           for(let q=0;q<n;q++){
             const x=(q-2)*step,primary=rand()<.267&&occupied,frac=rand(),gain=.66+.39*rand();
             const glass=primary?(frac<.3?0xecbe8f:0xf2c686):0x39495b;
             const level=primary?gain:0;
             face(s,x-.0565,step-.113,a+.08,b-.076,-.134,-.107,glass,2,1,level);
             face(s,x+step*.14,.051,a+.08,b-.076,-.107,-.066,edge);
             face(s,x+step*.5-.0565,.113,a,b,-.134,-.024,edge);
           }
           const wing=d*.38,zc=-d*.093;
           const left=-D+.18,right=D-.18,L=zc-wing*.5,H=zc+wing*.5;
           box(s*(B-.08),.16,a,b,left,L,wall);
           box(s*(B-.08),.16,a,b,H,right,wall);
           box(s*(B-.138),.044,a,b,L,H,rubber);
           for(let q=0;q<3;q++){
             const sideLit=rand()<.16&&occupied,zz=L+q*wing/3;
             box(s*(B-.101),.03,a+.08,b-.076,zz+.052,zz+wing/3-.052,sideLit?0xe3ad75:0x354550,2,1,sideLit?.64:0);
           }
         }
         last=b;
       }
       slab(last,h-.325,0,wall);
     }else if(id===2){
       slab(3.56,5.19,0,wall);
       box(0,w,5.19,7.92,-D+.205,D-.205,wall);
       for(const s of pair){
         face(s,0,w-1.19,5.19,7.92,-.205,-.147,iron);
         const span=w-1.19;
         for(const jx of pair)face(s,jx*(B-.2975),.595,5.19,7.92,-.205,0,wall);
         for(let k=0;k<11;k++){
           const x=(k-5)*span/11;
           face(s,x-.0365,span/11-.073,5.27,7.84,-.147,-.113,k%4===0?0xd99957:0x424852,2,2,k%4===0?.76:0);
           face(s,x+span/22-.0365,.073,5.19,7.92,-.147,0,edge);
         }
         face(s,0,span,5.044,5.19,0,.192,edge);
         face(s,0,span,5.19,5.24,0,.192,snow);
         box(s*(B+.023),.046,1.29,4.61,-d*.31,d*.31,iron);
         for(let j=0;j<10;j++)box(s*(B+.115),.138,1.38+.311*j,1.557+.311*j,-d*.305,d*.305,sill);
       }
       slab(7.92,h-.325,0,wall);
     }else{
       const clear=w*.388,mid=w*.226,dock=mid+clear*.5,core=mid-clear*.5;
       stem(.85,4.346,0,wall);
       for(const s of pair){
         const x=s*mid;
         panel(s*(B+.18+dock)*.5,B+.18-dock,.2,.85,-.18,.18,shade);
         panel(s*(B+dock)*.5,B-dock,.85,4.346,-.18,0,wall);
         panel(x,clear,.2,4.346,-.18,-.012,rubber);
         panel(x,clear,.2,.312,-.012,.104,edge);
         const pitch=(4.346-.312)/23;
         // Pressed upper and lower curtains retain a real inspection
         // strip. Subpixel gaps between 46 separate slats caused broken
         // racing stripes. Filter the folds in the shared mineral program.
         const a=.312+11*pitch,b=a+pitch;
         panel(x,clear-.058,.312,a,-.012,.084,0x676967);
         panel(x,clear-.058,b,4.346,-.012,.084,0x676967);
         for(let kx=0;kx<4;kx++){
           const X=x+clear*((kx+.5)/4-.5);
           panel(X,clear*.25-.105,a+.009,b-.009,-.012,.055,0x5c625f,2,2,.16);
         }
         for(const v of pair){
           panel(x+v*(clear*.5-.024),.048,.312,4.346,.084,.127,edge);
           panel(x+v*(clear*.5-.23),.18,.2,.59,.104,.158,rubber);
         }
         panel(x,clear-.51,4.562,4.744,.145,.373,iron);
         bare(x,clear-.612,4.513,4.562,.167,.351);
         box(s*(B+.044),.088,1.86,4.18,-d*.38,d*.38,edge);
         for(let k=0;k<6;k++)box(s*(B+.115),.054,1.947,4.086,d*(-.37+k*.125),d*(-.26+k*.125),0x475052,2,2,0);
       }
       panel(0,2*core,.2,4.346,-.18,.061,edge);
       number(0,1.66,.061);
       slab(4.346,h-.325,0,wall);
       panel(0,w-.33,4.744,4.936,0,.85,shade);
       panel(0,w-.27,4.936,5.046,0,.9,snow);
     }
     slab(h-.325,h-.178,.157,edge);slab(h-.178,h-.036,.182,sill);slab(h-.036,h+.09,.181,snow);
     const deck=h+.09;
     if(id===1){
       const z=-d*.2;
       box(0,5.02,deck,deck+.136,z-1.743,z+1.743,edge);
       box(0,4.82,deck+.136,deck+.996,z-1.612,z+1.612,sill);
       for(let n=0;n<8;n++)box(.843,2.49,deck+.256+n*.073,deck+.301+n*.073,z+1.612,z+1.715,edge);
       box(0,5.04,deck+.996,deck+1.061,z-1.70,z+1.7,iron);
       box(0,5.033,deck+1.061,deck+1.145,z-1.702,z+1.702,snow);
       for(let k=0;k<3;k++){
         const x=-1.66+k*.777;
         stack(x,z,deck+1.145,deck+1.218,.610,edge);
         stack(x,z,deck+1.218,deck+1.332,.392,sill);
         stack(x,z,deck+1.332,deck+1.368,.547,iron);
         stack(x,z,deck+1.368,deck+1.410,.55,snow);
       }
     }else if(id===2){
       for(const s of pair){
         const x=s*w*.21,z=-d*.19;
         stack(x,z,deck,9.42,2.09,edge);
         stack(x,z,9.42,9.57,2.16,galvanized);
         stack(x,z,9.57,10.19,1.77,sill);
         let a=10.19;
         for(let j=0;j<5;j++){
           const b=a+2.0192;
           stack(x,z,a,a+.11,1.537,iron);
           stack(x,z,a+.11,b,1.347,j===3?oxide:0x827770);
           a=b;
         }
         stack(x,z,a,a+.10,1.617,edge);stack(x,z,a+.10,a+.114,1.312,rubber);
         mouths.push([cx+x,a+.114,cz+z]);
       }
     }else{
       for(const s of pair){
         const x=s*w*.225;
         box(x,1.78,deck,deck+.175,-d*.375,d*.375,edge);
         box(x,1.553,deck+.175,deck+.684,-d*.361,d*.361,sill);
         for(let k=0;k<5;k++)box(x+s*.805,.057,deck+.235,deck+.607,d*(-.344+k*.14),d*(-.225+k*.14),0x3b4349,2,2,0);
         box(x,1.765,deck+.684,deck+.716,-d*.375,d*.375,iron);
         box(x,1.799,deck+.716,deck+.813,-d*.376,d*.376,snow);
       }
     }
   });
   bins.forEach((parts,k)=>{
     if(!parts.length)return;
     const batch=new T.InstancedMesh(k===1?cylinder:k===2?panels:box,k===2?lit:k===1?baseStone:concrete,parts.length);
     parts.forEach(([m,c,kind,power,r,x,z,d,b],i)=>{
       batch.setMatrixAt(i,m);batch.setColorAt(i,c);
       if(k===2)stamp.setXYZ(i,kind,power,r);
       if(k===0)origins.setXYZW(i,x,z,d,b);
     });
     if(k===2)stamp.needsUpdate=true;
     if(k===0)origins.needsUpdate=true;
     batch.castShadow=batch.receiveShadow=k!==2;batch.name=['Фасады','Трубы','Свет в окнах'][k];group.add(batch);
   });
   if(sunsetWeather?.setHeatReturns){
     // The original plant serves 64 beds. Beyond that each pair of
     // stacks shares 128 beds. Idle boilers retain a small frost load.
     const fraction=mouths.length?Math.max(0,capacity(state).active-64)/(64*mouths.length):0;
     sunsetWeather.setHeatReturns(mouths,.32+.68*fraction);
   }
   return heights;
 }
 return build;
}

// The UI is deliberately absent outside build mode. All writes stay in this browser.
export default function planning(ctx,{bake,visit,facade}){
 const make=blocks(ctx,facade),$=s=>document.querySelector(s);
 let active=false,selected=0,state=sites.map(()=>0),history=[],persist=true;
 try{
   const saved=JSON.parse(localStorage.getItem(slot));
   if(Array.isArray(saved)&&saved.length===6&&saved.every(n=>Number.isInteger(n)&&n>=0&&n<=3))state=saved;
 }catch{persist=false}
 let heights=make(state);
 const pinLayer=$('#pins'),anchor=new ctx.THREE.Vector3();
 const pins=sites.map((_,i)=>{
   const b=document.createElement('button');b.className='pin';b.textContent='0'+(i+1);
   b.onclick=()=>pick(i);pinLayer.append(b);return b;
 });
 const actions=[...document.querySelectorAll('button[data-tool]')];
 function pick(i) {
   selected=(i+6)%6;
   pins.forEach((b,j)=>{
     const name='Участок 0'+(j+1)+' · '+labels[state[j]];
     b.setAttribute('aria-label',name);b.title=name;
     b.setAttribute('aria-pressed',j===selected);b.classList.toggle('built',!!state[j]);
   });
   const id=state[selected],s=capacity(state);
   $('#lot').textContent='0'+(selected+1)+' · '+labels[id];
   $('#admitted').textContent='Смена '+s.active+' / 192';
   $('#supply').textContent='Мест: '+s.beds+'  ·  Тепло: '+s.heat+'  ·  Транспорт: '+s.bus;
   const condition=s.active===192?'Все 192 места обеспечены':s.beds===s.active?'Нужно жильё':s.heat===s.active?'Нужна котельная':'Нужно депо';
   $('#shortage').textContent=condition+(persist?'':' · без сохранения');
   for(const b of actions)b.disabled=id===+b.dataset.tool;
   $('#undo').disabled=!history.length;
 }
 function commit(){
   try{localStorage.setItem(slot,JSON.stringify(state))}catch{persist=false}
   heights=make(state);bake();pick(selected);
 }
 function build(id){
   if(id===state[selected])return;
   history.push([selected,state]);if(history.length>48)history.shift();
   state=state.slice();state[selected]=id;commit();
 }
 for(const b of actions)b.onclick=()=>build(+b.dataset.tool);
 $('#prev').onclick=()=>pick(selected-1);
 $('#next').onclick=()=>pick(selected+1);
 $('#inspect').onclick=()=>visit(sites[selected],heights[selected],selected);
 $('#undo').onclick=()=>{if(!history.length)return;[selected,state]=history.pop();commit()};
 function update(dt,time,cam){
   if(!active)return;
   const cw=innerWidth,ch=innerHeight;
   sites.forEach(([x,z],i)=>{
     anchor.set(x,Math.min(heights[i]+.55,8),z).project(cam);
     const b=pins[i],u=(.5+.5*anchor.x)*cw,v=(.5-.5*anchor.y)*ch;
     b.hidden=(u<18||u>cw-18||v<18||v>ch-18);
     const pos='translate3d('+Math.round(u)+'px,'+Math.round(v)+'px,0) translate(-50%,-50%)';
     if(b.style.transform!==pos)b.style.transform=pos;
   })
 }
 function show(on){active=on;if(active)pick(selected)}
 return {update,show};
}

