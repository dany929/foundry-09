// Deterministic surface identity across the build script and the browser.
// Tied to authored buffers, not scene traversal order or UI object IDs.
export function receiverID(mesh) {
 if(!mesh?.isMesh||mesh.isInstancedMesh||!mesh.geometry?.attributes?.position)return '';
 if(!(mesh.name.startsWith('Section / ')||mesh.parent?.name==='C-04 / Turbine-condensing train'))return '';
 const g=mesh.geometry,f=mesh.material;
 if(!f?.isMeshStandardMaterial||!g.attributes.normal||(g.attributes.position.count<40&&!mesh.name.startsWith('Section')))return '';
 const p=g.attributes.position, id=g.index;
 const stem=[mesh.name,f.color.getHexString(),p.count,id?.count||0];
 // Quantise a handful of points; submillimetre floating point differences
 // between trig implementations must not determine the lookup.
 for(let i=0;i<9;i++){
   let k=(i*157+Math.floor(.838*i*p.count))%p.count;
   stem.push(Math.round(p.getX(k)*50),Math.round(p.getY(k)*50),Math.round(p.getZ(k)*50));
 }
 let hash=2166136261;
 for(const c of stem.join('|'))hash=Math.imul(hash^c.charCodeAt(0),16777619);
 return (hash>>>0).toString(36);
}
