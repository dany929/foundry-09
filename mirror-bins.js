// Exact CPU submission filter for the two independent water planes.
// The ordinary view, collision world, shadow bake and true scene transforms
// never see a reduced model. Only discard groups strictly outside the oblique
// reflected frustum; conservative world-space margins prevent hanging edges.
// No polling, GPU readback, new shading model, or duplicate vertex stream.
export function createMirrorBins(ctx){
 const {THREE:T,scene}=ctx;
 if(ctx.compact||ctx.referenceAudit||!ctx.renderer?.isWebGLRenderer||ctx.allowReflectionCull===false)return null;
 const pool=[], restore=[],frustum=new T.Frustum(),vp=new T.Matrix4(),last=new T.Matrix4();
 const staticMesh=new Set([
  'Citadel / metal','Citadel / concrete','Inspection apron +2.30 m',
  'Промышленный пояс','Этажные пояса и инженерные сети','Windblown snow / plough wakes',
  'Снежная корка · мост','Snow cartography','Permafrost','Gate ramp / textured grade',
  'Фибробетон','Распределение снега','Световые ленты'
 ]);
 const minY=9.96;
 const bounds=new T.Box3(),liveFrustum=new T.Frustum();
 const guard=3.75;
 // Camera movement inside the expanded clip region reuses the previous
 // index list, not an old image. Upper-bound the change in signed distance
 // over the entire retained district AABB. If any plane can uncover a point
 // that the previous list omitted, rebuild conservatively before rendering.
 function coherent(){
  if(!oldValid)return false;
  const a=bounds.min,b=bounds.max;
  for(let j=0;j<6;j++){
   const p=frustum.planes[j],q=liveFrustum.planes[j],n=p.normal,m=q.normal;
   const x=m.x-n.x,y=m.y-n.y,z=m.z-n.z;
   const gain=x*(x>0?b.x:a.x)+y*(y>0?b.y:a.y)+z*(z>0?b.z:a.z)+q.constant-p.constant;
   if(!(gain<guard-.10))return false;
  }
  return true;
 }
 let seeded=false,oldValid=false;
 const stats={visited:0,kept:0,bytes:0,swaps:0,allocated:0};
 function visibleBox(b){
   const max=b.max,min=b.min;
   for(let j=0;j<6;j++){
    const P=frustum.planes[j],n=P.normal;
    if(n.x*(n.x>0?max.x:min.x)+n.y*(n.y>0?max.y:min.y)+
       n.z*(n.z>0?max.z:min.z)+P.constant< -guard)return false;
   }
   return true;
 }
 function indexBins(o){
   const g=o.geometry,p=g.attributes.position;
   if(!p||p.itemSize!==3||p.isInterleavedBufferAttribute||g.groups.length&&Array.isArray(o.material))return;
   if(!g.boundingBox)g.computeBoundingBox();
   const reg=o.matrixWorld.clone();
   if(g.boundingBox.clone().applyMatrix4(reg).max.y<minY){
    pool.push({o,reg,all:true});return;
   }
   const ids=g.index?.array,count=ids?ids.length:p.count;
   if(count<600)return;
   // Keep source order for coplanar depth ties. Small groups commonly
   // correspond to a run of pipework or to one family of factory piers.
   const stride=3*64,pv=p.array,groups=[];
   const b0=new T.Vector3(),b1=new T.Vector3();
   let kept=0;
   for(let i=0;i<count;i+=stride){
    const end=Math.min(count,i+stride);
    b0.set(Infinity,Infinity,Infinity);b1.set(-Infinity,-Infinity,-Infinity);
    for(let k=i;k<end;k++){
     const j=3*(ids?ids[k]:k),x=pv[j],y=pv[j+1],z=pv[j+2];
     if(x<b0.x)b0.x=x;if(x>b1.x)b1.x=x;if(y<b0.y)b0.y=y;
     if(y>b1.y)b1.y=y;if(z<b0.z)b0.z=z;if(z>b1.z)b1.z=z;
    }
    const box=new T.Box3(b0.clone(),b1.clone()).applyMatrix4(reg);
    if(box.max.y<minY)continue;
    bounds.union(box);groups.push({i,end,box,src:ids?ids.subarray(i,end):null});kept+=end-i;
   }
   if(!kept){pool.push({o,reg,all:true});return;}
   const slim=new T.BufferGeometry();
   for(const k in g.attributes)slim.setAttribute(k,g.attributes[k]);
   if(!g.boundingSphere)g.computeBoundingSphere();
   slim.boundingBox=g.boundingBox;slim.boundingSphere=g.boundingSphere;
   const compact=p.count<=65534?new Uint16Array(kept):new Uint32Array(kept);
   stats.allocated+=compact.byteLength;
   const attr=new T.BufferAttribute(compact,1).setUsage(T.DynamicDrawUsage);
   slim.setIndex(attr);
   const show=new Uint8Array(groups.length);
   let n=0;
   function update(){
    let changed=false,proposed=0;
    for(let j=0;j<groups.length;j++){
     const use=visibleBox(groups[j].box)?1:0;
     if(use)proposed+=groups[j].end-groups[j].i;
     if(use!==show[j]){show[j]=use;changed=true;}
    }
    if(changed&&proposed>.72*count){
     n=count;
    }else if(changed){
     n=0;
     for(let j=0;j<groups.length;j++){
      if(!show[j])continue;
      const {i,end}=groups[j];
      if(ids){compact.set(groups[j].src,n);n+=end-i;}
      else{for(let k=i;k<end;k++)compact[n++]=k;}
     }
     slim.setDrawRange(0,n);
     if(n){attr.clearUpdateRanges();attr.addUpdateRange(0,n);attr.needsUpdate=true;stats.bytes+=n*compact.BYTES_PER_ELEMENT;}
    }
    stats.visited+=count/3;stats.kept+=n/3;
   }
   pool.push({o,reg,g,update,apply(){
     if(n===count)return;
     if(n)o.geometry=slim;else o.visible=false;
   }});
 }
 function instanceBins(o){
   const g=o.geometry;
   if(!o.count||!o.instanceColor||o.count<20||g.isInstancedBufferGeometry)return;
   if(!g.boundingBox)g.computeBoundingBox();
   const reg=o.matrixWorld.clone(),M=new T.Matrix4(),parts=[];
   for(let i=0;i<o.count;i++){
     o.getMatrixAt(i,M);M.premultiply(reg);
     const box=g.boundingBox.clone().applyMatrix4(M);
     if(box.max.y>=minY){
       bounds.union(box);
       const lastPart=parts[parts.length-1];
       if(lastPart&&lastPart.end===i&&lastPart.end-lastPart.i<8){
         lastPart.end++;lastPart.box.union(box);
       }else parts.push({box,i,end:i+1});
     }
   }
   if(!parts.length){pool.push({o,reg,all:true});return;}
   let capacity=0;
   for(const part of parts){
     capacity+=part.end-part.i;
     part.matrices=o.instanceMatrix.array.subarray(part.i*16,part.end*16);
     part.colours=o.instanceColor.array.subarray(part.i*3,part.end*3);
   }
   const proxy=new T.InstancedMesh(g,o.material,capacity);
   proxy.name=o.name+' / reflected subset';proxy.instanceMatrix.setUsage(T.DynamicDrawUsage);
   proxy.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
   proxy.instanceColor.setUsage(T.DynamicDrawUsage);
   proxy.matrixAutoUpdate=false;proxy.receiveShadow=o.receiveShadow;proxy.castShadow=false;
   proxy.frustumCulled=false;proxy.boundingSphere=o.boundingSphere;proxy.boundingBox=o.boundingBox;
   const keep=new Uint8Array(parts.length),C=proxy.instanceColor.array,A=proxy.instanceMatrix.array;
   stats.allocated+=A.byteLength+C.byteLength;
   let n=0;
   function update(){
     let changed=false;
     for(let j=0;j<parts.length;j++){
       const use=visibleBox(parts[j].box)?1:0;
       if(use!==keep[j]){keep[j]=use;changed=true;}
     }
     if(changed){
       n=0;

       for(let j=0;j<parts.length;j++){
         if(!keep[j])continue;
         const part=parts[j];
         A.set(part.matrices,n*16);C.set(part.colours,n*3);
         n+=part.end-part.i;
       }
       proxy.count=n;
       if(n){
        for(const attr of [proxy.instanceMatrix,proxy.instanceColor]){
         attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true;
        }
        stats.bytes+=n*19*4;
       }
     }
     const tris=(g.index?.count??g.attributes.position.count)/3;
     stats.visited+=o.count*tris;stats.kept+=n*tris;
   }
   pool.push({o,reg,proxy,update,apply(){
    o.visible=false;
    if(n){proxy.matrix.copy(o.matrix);proxy.material=o.material;o.parent.add(proxy);}
   }});
 }
 function seed(){
  scene.updateMatrixWorld();
  scene.traverse(o=>{
    if(!o.isMesh||!o.material||o.material.transparent||o.material.isShaderMaterial)return;
    if(o.isInstancedMesh){
     if(o.name.startsWith('Factory district · ')||o.name.startsWith('Cinematic / service district '))instanceBins(o);
    }else if(staticMesh.has(o.name))indexBins(o);
  });
  seeded=true;
 }
 function begin(cam){
   if(!seeded)seed();
   vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
   liveFrustum.setFromProjectionMatrix(vp);
   const fresh=!oldValid||(!vp.equals(last)&&!coherent());
   if(fresh){frustum.copy(liveFrustum);last.copy(vp);oldValid=true;stats.visited=stats.kept=0;}
   stats.bytes=stats.swaps=0;
   for(const v of pool){
     const o=v.o;
     if(fresh&&!v.all)v.update();
     if(!o.visible||!o.parent||!o.matrixWorld.equals(v.reg))continue;
     restore.push(v);
     if(v.all)o.visible=false;else v.apply();
     stats.swaps++;
   }
 }
 function end(){
  for(let i=restore.length-1;i>=0;i--){
    const v=restore[i];
    if(v.g)v.o.geometry=v.g;
    if(v.proxy?.parent)v.proxy.removeFromParent();
    v.o.visible=true;
  }
  restore.length=0;
 }
 return {begin,end,stats,prepare(){if(!seeded)seed();}};
}
