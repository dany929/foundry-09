// As-built transverse joints, z in metres. The machine bed and the doorway
// interrupt different pours. Re-use these datums for both steel and concrete.
export const HALL_JOINTS=Object.freeze([-12.42,-9.22,-5.92,-2.51,.83,4.14,7.33]);
export const LOCK_JOINTS=Object.freeze([8.10,10.21,12.19,13.72]);
export const STEEL=Object.freeze({
  hallOffset:6.35, hallSpan:5.99, hallWidth:.029,
  lockSpan:7.48, lockWidth:.062,
  // The sloping shoe sits inside the 5.5 mm gasket beside the top face.
  splay:.0041
});

// Lock drains, including the 32 mm zinc rails either side. The outboard
// landing and the machine hall share the actual painted and metal datums.
export const DRAINS=Object.freeze([
  Object.freeze({z:13.62,span:6.05}),
  Object.freeze({z:8.41,span:5.58})
]);
export const DRAIN=Object.freeze({width:.30,rail:.032,end:.0105,clearance:.004});
export function lockOpening(z){
  const cut=DRAINS.find(b=>Math.abs(z-b.z)<DRAIN.width*.5+STEEL.lockWidth*.5+STEEL.splay);
  return cut?cut.span*.5+DRAIN.end+DRAIN.clearance:0;
}

// Static entrance sign: brackets and face use the same local coordinates.
export const BORE_PLATE=Object.freeze({y:13.565,z:8.818,depth:.0385,tilt:.47,dx:.600,w:1.48,h:.315});
