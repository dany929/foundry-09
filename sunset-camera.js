import {BRIDGE} from './bridge-registration.js';

// Foundry 09 — stationary, inspectable late-day composition.
// D's orthographic reference camera is deliberately outside this module.
const nativeFov = 46.912;
const from = Object.freeze([4.60, 18.029, 142.00]);
const target = Object.freeze([0, 39.969, 18.0]);

// Use the established width on standard displays; protect more of the
// façade in narrow windows without forcing letterbox bars or changing aspect.
export function sunsetCameraFov(THREE, aspect) {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 16/9;
  const tallWindowFit = Math.max(1, 1.56/a);
  return Math.min(91, THREE.MathUtils.radToDeg(2*Math.atan(
    Math.tan(THREE.MathUtils.degToRad(nativeFov * .5))*tallWindowFit
  )));
}

// No side effects on player progress / gate / orchestration state. Call with
// a separate PerspectiveCamera; caller handles FOV changes on viewport resize.
export function configureSunsetCamera(THREE, camera) {
  camera.fov = sunsetCameraFov(THREE, camera.aspect);
  camera.zoom = 1;
  camera.position.set(...from);
  camera.up.set(0, 1, 0);
  camera.lookAt(...target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}

// Optional ground-safe return from the elevated observer. Local bridge width
// here is ample; floor datum stays exactly 10. Stand next to the centre line.
export const sunsetWalkAnchor = Object.freeze({
  from: Object.freeze([BRIDGE.centerX, 11.74, 104]),
  at: Object.freeze([0, 29.9, 18])
});

// Unlike a rail, this observer never changes position by itself. Mouse / touch
// input inspects geometry from the photographed position; C exactly restores
// the authored camera. T changes the lighting only, including when zoomed.
export function createFacadeRig(T,camera) {
 const {clamp,degToRad}=T.MathUtils;
 let yaw=0,pitch=0,magnification=1;
 const orientation=new T.Euler(0,0,0,'YXZ');
 function home() {
   yaw=pitch=0; magnification=1;
   configureSunsetCamera(T,camera);
   orientation.setFromQuaternion(camera.quaternion,'YXZ');
 }
 function apply(){
   if(!yaw&&!pitch)configureSunsetCamera(T,camera);
   else camera.rotation.set(orientation.x+pitch,orientation.y+yaw,0,'YXZ');
   camera.zoom=magnification;
   camera.fov=sunsetCameraFov(T,camera.aspect);
   camera.updateProjectionMatrix();
   camera.updateMatrixWorld(true);
 }
 home();
 return {home,resize(aspect){camera.aspect=aspect;apply()},
   zoom(step){magnification=clamp(magnification*step,.71,5.3);apply()},
   look(dx,dy,height){
     const travel=2*Math.atan(Math.tan(degToRad(camera.fov*.5))/magnification)/Math.max(1,height);
     yaw-=dx*travel;
     pitch=clamp(orientation.x+pitch-dy*travel,-1.4,1.4)-orientation.x;
     apply();
   }};
}
