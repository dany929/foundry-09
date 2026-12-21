// The same mechanical aperture drives the moving shutter, passability and
// spill light. It has no hidden teleport. Distances are actual scene metres.
export const portal={halfWidth:3.915,front:14.53,back:13.94,floor:10,top:15.2};
export function createGate(state){
 let phase=0,apply=null,sw=false,dirty=()=>{};
 function bind(fn,software=false,invalidate=()=>{}){
   apply=typeof fn==='function'?fn:null;sw=software;dirty=invalidate;
   if(apply)apply(state.progress);
 }
 const walkable=state=>state.progress>=.96;
 const near=(x,y,z)=>Math.abs(x)<portal.halfWidth-.35&&Math.abs(y-portal.floor)<.35&&z>portal.back-2.7&&z<portal.front+2.8;
 const inSweep=(x,y,z)=>Math.abs(x)<portal.halfWidth+.35&&Math.abs(y-portal.floor)<.55&&z>portal.back-.52&&z<portal.front+.52;
 function request(x,y,z){
   if(!apply||!near(x,y,z))return false;
   if(state.target>0&&inSweep(x,y,z))return false;
   state.target=1-state.target;
   return true;
 }
 function reset(open){
   phase=state.target=state.progress=open?1:0;
   apply?.(phase);if(sw)dirty();
 }
 function update(dt,x,y,z){
   if(!apply)return;
   if(!state.target&&phase>0&&inSweep(x,y,z))state.target=1;
   if(state.target===phase)return;
   const speed=state.target>phase?.69:.78;
   phase=sw?state.target:Math.min(1,Math.max(0,phase+Math.sign(state.target-phase)*dt*speed));
   state.progress=phase*phase*(3-2*phase);
   apply(state.progress);
   if(sw)dirty();
 }
 function blocks(x,y,z,r,h){
   return !!apply&&!walkable(state)&&x>-(portal.halfWidth+r)&&x<portal.halfWidth+r&&z>portal.back-r&&z<portal.front+r&&portal.top>y+.19&&portal.floor<y+h+.1;
 }
 // A visitor's authored shot must not consume gameplay gate intent, phase or
 // safety. Preview the very same leaf, then recover the in-flight state exactly.
 function checkpoint(){return {phase,target:state.target,progress:state.progress}}
 function preview(progress,target=progress){
   const p=Math.min(1,Math.max(0,progress)), changed=p!==state.progress;
   state.target=target;state.progress=p;
   if(changed){apply?.(p);if(sw)dirty()}
 }
 function restore(v){phase=v.phase;preview(v.progress,v.target)}
 return {bind,near,inSweep,request,reset,update,blocks,checkpoint,preview,restore,available:()=>!!apply};
}

