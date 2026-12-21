// Opt-in GPU time queries. No driver identity, no blocking readback, no installed
// profiler. Distinguish actual reflection captures from cached frames explicitly.
export function createFrameProfile(renderer) {
 const gl=renderer.isWebGLRenderer?renderer.getContext():null;
 let ex=null;
 try{if(gl?.createQuery)ex=gl.getExtension('EXT_disjoint_timer_query_webgl2')}catch{}
 const buckets={beauty:[],wetMirror:[]}, pending=[];
 const timing={status:ex?'warming':'unsupported',beauty:null,wetMirror:null};
 let sampled=false,active=null,serial=0;
 function collect(){
  if(!ex)return;
  const error=!!gl.getParameter(ex.GPU_DISJOINT_EXT);
  if(error){timing.status='disjoint';for(const b of Object.values(buckets))b.length=0;timing.beauty=timing.wetMirror=null}
  for(let i=pending.length-1;i>=0;i--){
   const p=pending[i];
   if(!gl.getQueryParameter(p.id,gl.QUERY_RESULT_AVAILABLE))continue;
   if(!error&&p.accept){
    const elapsed=gl.getQueryParameter(p.id,gl.QUERY_RESULT)/1e6;
    if(Number.isFinite(elapsed)&&elapsed>=0){
     const bin=buckets[p.key];bin.push(elapsed);if(bin.length>18)bin.shift();
     const v=bin.slice().sort((a,b)=>a-b);
     timing[p.key]=v[v.length>>1];timing.status='ready';
    }
   }
   gl.deleteQuery(p.id);pending.splice(i,1);
  }
  sampled=serial++%12===0&&pending.length<=3&&!error;
 }
 function begin(key){
  if(!sampled||!ex||active)return;
  const id=gl.createQuery();if(!id)return;
  try{gl.beginQuery(ex.TIME_ELAPSED_EXT,id);active={id,key,accept:true}}catch{gl.deleteQuery(id)}
 }
 function end(accept=true){
  if(!active)return;
  gl.endQuery(ex.TIME_ELAPSED_EXT);
  if(active){active.accept=accept;pending.push(active);active=null;}
 }
 return {collect,begin,end,timing};
}
