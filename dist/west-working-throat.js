// Front-west upper work bed only. Cut the oversized rear shelf to expose
// the original drum stem. Static visual reconstruction of a cradle and
// rails; the reference does not identify a powered motion or its purpose.
const core=[[4,0,14.95,19.08,9.9,.55],[11.96,0,13.30,18.95,9.55,.52],
 [20.63,0,7.38,11.49,9.21,.48],[26.6,0,2.63,6.44,8.87,.35],[29.16,0,2.28,3.93,8.58,.25]];
const table=[[4,16.78],[6.79,17.00],[8.08,17.26],[10.13,17.71],[11.63,18.25],[12.83,18.77],
 [14.05,18.93],[15.12,17.91],[18.84,13.99],[20.63,11.57],[21.84,10.72]];
const stations=[...new Set([...core.map(v=>v[0]),...table.slice(0,10).map(v=>v[0])])].sort((a,b)=>a-b);
function at(rows,t){
 let k=1;while(k<rows.length-1&&rows[k][0]<t)k++;const a=rows[k-1],b=rows[k],u=(t-a[0])/(b[0]-a[0]);return a.map((q,i)=>q+(b[i]-q)*u);
}
export function westWorkingThroat({Q,arm,rings,beam,capture}){
 // The new broad chassis is a strict subset of the old body's assembly
 // envelope. Its lower socket, lower toe and fixed lateral rails are not
 // edited; only the rear top table is taken down. Trim preserves baseline
 // bevels (important where this solid beds into the drum).
 const h=t=>Math.min(at(core,t)[3],t<=20.63?at(table,t)[1]:100);
 const web=stations.map(t=>{const n=at(core,t);return [t,0,n[2],h(t),n[4],n[5]];});
 arm(web,'#25272b');
 const seat=t=>at(web,t)[3];
 // Same exact table breaks for all shared interfaces, including times at
 // which the new plane crosses the underlying old crown. The raised local
 // sill fits BETWEEN the two existing guideways, not inside their solid.
 const tt=[8.08,10.13,11.63,11.96,12.83,14.05,15.12,18.84,20.63,21.84];
 const joints=[];
 for(let k=1;k<tt.length;k++){
  const a=tt[k-1],b=tt[k],d=at(table,a)[1]-at(core,a)[3],e=at(table,b)[1]-at(core,b)[3];
  if(d*e<0)joints.push(a+(b-a)*d/(d-e));
 }
 const S=[...tt,...joints].sort((a,b)=>a-b);
 const L=t=>seat(t)+.117+Math.max(0,at(table,t)[1]-seat(t))*.72;
 const H=t=>L(t)+.101+Math.max(0,at(table,t)[1]-seat(t))*.28;
 const w0=t=>Math.min(6.26,5.53+(t-8.08)*.542)-Math.max(0,t-20.63)*.91;
 const w1=t=>Math.min(5.94,4.97+(t-8.08)*.612)-Math.max(0,t-20.63)*.91;
 arm(S.map(t=>[t,0,seat(t),L(t),w0(t),.040]),'#55555a');
 arm(S.map(t=>[t,0,L(t),H(t),w1(t),.035]),'#414248',11);
 for(const x of [-4.07,-3.41,3.41,4.07]){
  const rf=x>0?'#6d6d70':'#56575b';
  function f(t){
   const y=seat(t);
   return [[x-.063,y],[x+.063,y],[x+.063,y+.112],[x-.063,y+.112]].map(([i,z])=>Q(i,t,z));
  }
  rings([...new Set([8.20,...stations.filter(t=>t>8.20&&t<20.8),20.8])].map(f),rf,true);
 }
 // Preserve the lower guide/foot, but the upper straps now belong to the
 // actual shaped casing. No fictitious strap intersects the new crest.
 for(const d of [-1,1]){
  beam(Q(3.47*d,23.2,9.34),Q(3.48*d,30.66,3.16),.45,.51,'#525357',.13);
 }
 capture?.({web,top:S});
}
