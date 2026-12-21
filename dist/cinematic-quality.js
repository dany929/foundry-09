// Frame cadence is an outcome, not a GPU timer: displays, browsers and the
// embedder can cap it. Treat a resolution change as a short reversible trial.
export function adaptiveScale(apply,fixed=false){
 const tier=[1,.885,.780,.675],last=tier.length-1,span=940;
 let at=0,on=false,settle=0,clock=0,samples=[],trial=null,rejectedDown=null,rejectedUp=null,fast=0,pressure=null;
 const clear=()=>{clock=0;samples=[];};
 function profile(a){
  const q=[...a].sort((x,y)=>x-y),n=q.length;
  const lo=q[Math.floor(.1*(n-1))],hi=q[Math.ceil(.9*(n-1))];
  // Winsorize only extreme scheduling spikes; a mixed 16/33ms cadence still
  // counts as faster than a uniformly 33ms cadence.
  const center=q[Math.round(.5*(n-1))];
  return {mid:center,tail:q[Math.round(.82*(n-1))],
          mean:q.reduce((v,x)=>v+Math.max(lo,Math.min(hi,x)),0)/n};
 }
 const like=(a,b)=>b&&Math.abs(a.mean-b.mean)<Math.max(3.1,.12*b.mean)&&
             Math.abs(a.mid-b.mid)<Math.max(3.2,.13*b.mid)&&
             Math.abs(a.tail-b.tail)<Math.max(5.1,.22*b.tail);
 function issue(next,before){
   trial={from:at,to:next,before};apply(tier[next]);settle=350;fast=0;pressure=null;clear();
 }
 function measure(a){
  const pace=profile(a),dur=clock;
  clear();
  if(trial){
   const {from,to,before,lower,phase}=trial;trial=null;
   const down=to>from;
   const first=profile(a.slice(0,Math.floor(a.length/2)));
   const lastHalf=profile(a.slice(Math.floor(a.length/2)));
   const post={pace,worst:Math.max(first.mean,lastHalf.mean)};
   const enough=a.length>=12;
   function gains(paced,baseline){
    return paced.pace.mean<=baseline.mean-Math.max(2.2,.092*baseline.mean)&&
           paced.worst<=baseline.mean-Math.max(1.25,.046*baseline.mean);
   }
   if(phase==='reverse'){
    // Confirm a benefit at the original buffer too. If external pacing
    // improved during B and A now runs just as fast, leave A untouched.
    if(enough&&like(pace,before)&&gains(lower,pace)){
     at=to;apply(tier[to]);settle=850;rejectedDown=rejectedUp=null;
    }else{
     settle=1030;rejectedDown=pace;
    }
   }else if(down&&enough&&gains(post,before)){
    trial={from,to,before,lower:post,phase:'reverse'};
    apply(tier[from]);settle=350;
   }else if(!down&&enough&&Math.max(pace.mid,post.worst)<=22.6&&pace.mean<=before.mean+3.6){
    at=to;settle=1000;rejectedDown=rejectedUp=null;
   }else{
    apply(tier[from]);settle=1030;
    if(down)rejectedDown=before;else rejectedUp=before;
   }
   return;
  }
  if(rejectedDown&&!like(pace,rejectedDown))rejectedDown=null;
  if(rejectedUp&&!like(pace,rejectedUp))rejectedUp=null;
  if(a.length<12)return;
  const sustained=pace.mid>27.3&&pace.mean>28.7;
  const consistent=sustained&&like(pace,pressure);
  pressure=sustained?pace:null;
  if(consistent&&at<last&&!rejectedDown){issue(at+1,pace);return;}
  if(pace.mid<19.25&&pace.tail<21.2&&pace.mean<19.55)fast+=dur;else fast=0;
  // Recover quality only after a longer clear interval, and verify this
  // reverse trial too, rather than oscillating on the 60/30 boundary.
  if(fast>7100&&at>0&&!rejectedUp)issue(at-1,pace);
 }
 return {
  reset(active){on=!!active;at=0;settle=1260;trial=rejectedDown=rejectedUp=pressure=null;fast=0;clear();},
  tick(ms){
   if(!on||fixed||!Number.isFinite(ms)||ms<=0)return;
   if(ms>500){
    // Discontinuity from backgrounding/stall isn't scene performance.
    if(trial){apply(tier[trial.from]);trial=null;}
    settle=1260;pressure=null;fast=0;clear();return;
   }
   if(settle>0){settle-=ms;return;}
   clock+=ms;samples.push(ms);
   if(clock>=span&&samples.length>=12)measure(samples);
  }
 };
}
