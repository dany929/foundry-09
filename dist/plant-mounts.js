// Shared survey marks. The same physical lips are used for both atmospheres.
// Keep full precision in metres: only the shader-literal writer rounds to 0.1 mm.
import {westCheckpoint as W} from './apron-service.js';
export const flue=Object.freeze([W.x-.58,6.320,W.z+1.07]);
export const tankElbow=Object.freeze([96.,5.85+.79+.121*.5,15.60]);
export const exchanger=Object.freeze([39.,8.520,-51.40]);
export const lipGLSL=point=>'vec3('+point.map(x=>x.toFixed(4)).join(',')+')';
