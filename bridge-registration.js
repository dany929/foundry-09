// Foundry viaduct coordinate system, in metres.
// X is the same transverse datum as the chamber, gate and inner promenade.
// The authored 16 m cast section is rigid. The oblique reference may be
// compared as an image; it must never shear the structure in world space.
export const BRIDGE = Object.freeze({
  centerX:0,halfWidth:8,headZ:36,rampZ:115,toeZ:147.5,levelY:10,
  railX:7.85,lampZ0:36.28,lampPitch:158/19,lampsPerSide:10,
  lampX:7.583,lampY:10.36
});
const edges = Object.freeze([BRIDGE.centerX-BRIDGE.halfWidth,BRIDGE.centerX+BRIDGE.halfWidth]);
export const bridgeFit = _z => edges;
export const bridgeX = (localX,_z) => BRIDGE.centerX+localX;
export const bridgeLocalX = (worldX,_z) => worldX-BRIDGE.centerX;
export const bridgeContains = (x,z,pad=0) => x>=edges[0]+pad && x<=edges[1]-pad;
export function bridgeDeckY(z){
  const ramp=Math.max(0,Math.min(1,(z-BRIDGE.rampZ)/(BRIDGE.toeZ-BRIDGE.rampZ)));
  return BRIDGE.levelY*(1-ramp);
}
// The receiver/surface shaders cannot invent a separate fitted deck.
const gl=n=>Number.isInteger(n)?n.toFixed(1):String(n);
export const BRIDGE_FRAME_GLSL=`
#ifndef F09_BRIDGE_FRAME
#define F09_BRIDGE_FRAME
const vec2 f09DeckEdges=vec2(${gl(edges[0])},${gl(edges[1])});
const vec3 f09DeckStations=vec3(${gl(BRIDGE.headZ)},${gl(BRIDGE.rampZ)},${gl(BRIDGE.toeZ)});
const float f09DeckCenter=${gl(BRIDGE.centerX)};
const float f09DeckTop=${gl(BRIDGE.levelY)};
const vec4 f09DeckLamp=vec4(${gl(BRIDGE.lampX)},${gl(BRIDGE.lampY)},${gl(BRIDGE.lampZ0)},${gl(BRIDGE.lampPitch)});
const float f09DeckLampLast=${gl(BRIDGE.lampsPerSide-1)};
float f09DeckY(float z) {
  return f09DeckTop*(1.-clamp((z-f09DeckStations.y)/(f09DeckStations.z-f09DeckStations.y),0.,1.));
}
#endif
`;
