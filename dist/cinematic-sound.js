// Optional diegetic sound. All buffers synthesized locally, no network or music.
export function createCinematicSound(){
 let ac=null,output=null,engine=null,wind=null,gate=null,enabled=false,timeBase=0,gateLast=0,loadError=false;
 let node;
 function channel(f1,f2,name,seed){
  const len=ac.sampleRate*4, buffer=ac.createBuffer(1,len,ac.sampleRate);
  const data=buffer.getChannelData(0);
  let q=seed|0;
  for(let i=0;i<len;i++){
   q^=q<<13;q^=q>>>17;q^=q<<5;
   data[i]=q/2147483648;
  }
  // Crossfade the loop boundary so low rumble doesn't pop.
  for(let i=0;i<128;i++){const w=.5-.5*Math.cos(Math.PI*i/128);data[i]*=w;data[len-1-i]*=w;}
  const s=ac.createBufferSource(),g=ac.createGain(),p=ac.createStereoPanner();
  const a=ac.createBiquadFilter(),b=ac.createBiquadFilter();
  a.type='highpass';a.frequency.value=f1;a.Q.value=.5;
  b.type='lowpass';b.frequency.value=f2;b.Q.value=.52;
  s.buffer=buffer;s.loop=true;g.gain.value=0;
  s.connect(a).connect(b).connect(p).connect(g).connect(output);s.start();
  return {s,p,g,a,b,name};
 }
 function create(){
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!Audio)return false;
  ac=new Audio();
  output=ac.createGain();output.gain.value=0;output.connect(ac.destination);
  wind=channel(48,730,'wind',109312851);
  gate=channel(105,740,'gate',5328594);
  engine=channel(41,240,'engine',8316192);
  node=ac.createOscillator();
  node.type='triangle';node.frequency.value=42.1;
  const low=ac.createBiquadFilter();low.type='lowpass';low.frequency.value=170;
  node.connect(low).connect(engine.p);node.start();
  return true;
 }
 async function toggle(){
  if(loadError)return false;
  try{
   if(!ac&&!create())return false;
   enabled=!enabled;
   if(enabled)await ac.resume();
   output.gain.setTargetAtTime(enabled?.52:0,ac.currentTime,.085);
  }catch{loadError=true;enabled=false;}
  return enabled;
 }
 const tmp=[];
 const smooth=v=>Math.max(0,Math.min(1,v));
 function update(cam,gateOpen,dt,isPlaying=true){
  if(!ac||ac.state!=='running'||!enabled)return;
  const {x,y,z}=cam.position;
  if(!dt)dt=.016;
  timeBase+=dt;
  const t=ac.currentTime,indoor=cam.isPerspectiveCamera?smooth((15.5-z)/4)*smooth((10.8-Math.abs(x))/2)*smooth((y-9.2)/1.1)*smooth((31-y)/3)*smooth((z+14.8)/3):0;
  const along=cam.matrixWorld.elements,near=smooth(1-Math.hypot(x,y-12,z-14.3)/13);
  const engineNear=smooth(1-Math.hypot(x+1,y-13,z+5)/23);
  const pan=(tx,tz)=>smooth(.5+.40*((tx-x)*along[0]+(tz-z)*along[2])/Math.max(.2,Math.hypot(tx-x,tz-z)))*2-1;
  tmp[0]=.18*(1-.81*indoor)*(.72+.15*Math.sin(timeBase*1.17)+.085*Math.sin(timeBase*2.71));
  tmp[1]=.089*engineNear*(.13+.87*indoor);
  tmp[2]=.24*near*smooth(Math.abs(gateOpen-gateLast)/dt*1.6);
  wind.p.pan.setTargetAtTime(pan(-30,-35),t,.12);
  engine.p.pan.setTargetAtTime(pan(-1,-5),t,.12);
  gate.p.pan.setTargetAtTime(pan(0,14.3),t,.09);
  wind.b.frequency.setTargetAtTime(730-500*indoor,t,.2);
  wind.g.gain.setTargetAtTime(isPlaying?tmp[0]:0,t,.12);
  engine.g.gain.setTargetAtTime(isPlaying?tmp[1]:0,t,.2);
  gate.g.gain.setTargetAtTime(isPlaying?tmp[2]:0,t,.07);
  gateLast=gateOpen;
 }
 return {toggle,update,get enabled(){return enabled;},get available(){return !!(globalThis.AudioContext||globalThis.webkitAudioContext)}};
}
