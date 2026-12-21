import {installCornerDecals} from './corner-decals.js';
import {createMirrorBins} from './mirror-bins.js';
import buildCinematicDistrict from './cinema-district.js';
import buildSunsetVfx from './sunset-vfx.js';
import { createFacadeRig, sunsetWalkAnchor } from './sunset-camera.js';
import {createCinematicSound} from './cinematic-sound.js';
import { createFrameProfile } from './cinematic-profile.js';
import { createAuditPass } from './cinematic-audit.js';
import { createCinematicMirror } from './cinematic-mirror.js';
import { adaptiveScale } from './cinematic-quality.js';
import { createGate } from './gate.js';
import buildInteriorShell from './interior-shell.js';
import { createInteriorMaterials } from './interior-materials.js';
import buildInteriorMachine from './interior-machine.js';
import buildInteriorLighting from './interior-light.js';
import buildInteriorDressing from './interior-dressing.js';
import buildPlanner from './planning.js';
import * as THREE from 'three';
import makeSoftware from './software.js';
import buildLighting from './lighting.js';
import buildStructure from './structure.js';
import buildEnvironment from './environment.js';
import buildDetails from './details.js';
import buildTraffic from './traffic.js';
import buildDeck from './deck.js';

// Let the baked maps finish decoding before the initial beauty frame. A bad
// local decoder never prevents entry; WebGL keeps rendering its safe defaults.
let assetsReady=true;
// Allow async decoders a real event-loop turn even on a slow CPU. Charging
// synchronous assembly and first shader compilation against the loading
// watchdog could reveal an unlit room before its atlas had time to decode.
let assetWaitStart=null,booted=false;
const manager=THREE.DefaultLoadingManager;
manager.onStart=()=>{assetsReady=false};
manager.onLoad=()=>{assetsReady=true};
const $ = s => document.querySelector(s);
const canvas = $('canvas'), loading = $('#loading'), hud = $('#hud'), help = $('#instructions');
const opts=new URLSearchParams(location.search);
const qa=opts.get('qa')==='1'||opts.get('profile')==='1',audit=opts.has('audit');
let auditDrawn=false;
if(audit)document.body.dataset.audit='true';

const telemetry=qa?document.createElement('output'):null;
if(qa){
 telemetry.id='telemetry';telemetry.setAttribute('aria-label','Статистика сцены');
 telemetry.style.cssText='position:fixed;left:12px;bottom:10px;max-width:94vw;pointer-events:none;font:13px/1.4 monospace;color:#fff;background:#12171ad9;padding:5px 8px;white-space:pre-wrap;z-index:10';
 document.body.append(telemetry);
}
const coarse = window.matchMedia('(pointer:coarse)').matches;
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const sound=createCinematicSound(),soundButton=$('#sound');
soundButton.disabled=!sound.available||audit;
async function toggleSound(){
 if(!sound.available||audit)return;
 const enabled=await sound.toggle();
 soundButton.textContent=enabled?'Звук: включён':'Звук: выключен';
 soundButton.setAttribute('aria-pressed',String(enabled));
}
soundButton.onclick=toggleSound;

const resolutionButton=$('#render-size');
const detailButton=$('#max-light');
let fineLight=opts.get('max')==='1';
let requestNative=opts.get('native')==='1';
let actualResolution='adaptive';
const gl=canvas.getContext('webgl2',{antialias:false,powerPreference:'high-performance',alpha:false,depth:true});
const renderer=gl ? new THREE.WebGLRenderer({canvas,context:gl,antialias:false,powerPreference:'high-performance',alpha:false}) : makeSoftware(canvas,THREE);
const maxFramebuffer=gl?.getParameter(gl.MAX_RENDERBUFFER_SIZE)||8192;
let profile=opts.get('profile')==='1'?createFrameProfile(renderer):null;
const scene=new THREE.Scene(), plan=new THREE.OrthographicCamera(-100,100,60,-60,.1,1200);
const eye=new THREE.PerspectiveCamera(63,1,.09,1800);
const front=new THREE.PerspectiveCamera(40,1,.09,1800);
eye.rotation.order='YXZ';
const facadeRig=createFacadeRig(THREE,front);
const vec=THREE.Vector3,clamp=THREE.MathUtils.clamp;
let camera=plan, mode='overview', yaw,pitch;
const inspectPass=audit?createAuditPass(renderer,scene,opts.get('pass')):null;

const cinemaState={enabled:false,preset:'walk',scale:1,strength:{value:0}};
const qualityButton=$('#quality'),lookButton=$('#sunset-look'),frontButton=$('#facade');
const requestedLook=opts.get('look');
const weatherSecond=opts.has('weatherTime')?Number(opts.get('weatherTime')):NaN;
const fixedWeather=Number.isFinite(weatherSecond)?clamp(weatherSecond,0,43200):null;
const sunsetState={look:'day',enabled:false,time:0,fixed:fixedWeather!==null,shadows:opts.get('clouds')!=='off'};
// Optional unpaused material review at a real cloud phase. Unlike
// weatherTime (deterministic and frozen), this is only the initial clock;
// the camera, dome, exposure and cloud advection are untouched.
const previewWeatherStart=opts.has('weatherStart')?Number(opts.get('weatherStart')):0;
let liveWeather=Number.isFinite(previewWeatherStart)?clamp(previewWeatherStart,0,43200):0;


const target=new vec(),deltaV=new vec(),offset=new vec(),start=new vec();
const colliders=[],floors=[],gateState={progress:0,target:0};
const gate=createGate(gateState);
const gateButton=$('#gate-action'),gateVerb=$('#gate-verb'),where=$('#where');
const glances = {
 vestibule:{from:[0,11.74,11.8],at:[0,12.65,-3]},
 hall:{from:[4.75,11.74,5.95],at:[-1,13.4,-5.7]},
 overlook:{from:[-7.65,15.94,-8.65],at:[1,13.8,-2.4]}
};
function neighborhood(x,y,z){
 return y>=9.9&&y<31 && Math.abs(x)<10.4&&z>=-14.5&&z<14.1;
}
const ctx={THREE,scene,renderer,camera,cinematic:false,cinemaState,referenceAudit:audit,reducedMotion,sunset:sunsetState,compact:coarse||navigator.deviceMemory<=4,allowResolve:opts.get('taa')!=='off',allowBakedGI:!audit&&opts.get('gi')!=='0',allowCineProbes:!audit&&opts.get('probe')!=='0',allowReflectionCrop:opts.get('mirror')!=='full',allowReflectionCull:opts.get('bins')!=='off',allowDeckMirror:opts.get('brine')!=='off',
 registerCollider(x1,z1,x2,z2,b=-1e4,t=1e4) {
  const item={x1:Math.min(x1,x2),z1:Math.min(z1,z2),x2:Math.max(x1,x2),z2:Math.max(z1,z2),b,t};
  colliders.push(item);return ()=>{const i=colliders.indexOf(item);if(i!==-1)colliders.splice(i,1)};
 },
 registerGround(fn){floors.push(fn)},
 gateState,getShutterOpen:()=>gateState.progress,
 isInteriorView:(c=ctx.camera)=>c?.isPerspectiveCamera===true&&c.position.y>=9.5&&c.position.y<33&&Math.abs(c.position.x)<14&&c.position.z>-17&&c.position.z<23

};
const light=buildLighting(ctx);
const interiorLight=buildInteriorLighting(ctx);
ctx.interiorMaterials=createInteriorMaterials(THREE,{renderer});
const exterior=buildStructure(ctx);
const shell=buildInteriorShell(ctx);
const machine=buildInteriorMachine(ctx);
const dressing=buildInteriorDressing(ctx);
const mirror=createCinematicMirror(ctx,{enabled:false});
const weather=buildCinematicDistrict(ctx);
const sunsetVfx=renderer.isWebGLRenderer&&!audit?buildSunsetVfx(ctx):null;
sunsetVfx?.setEnabled(false,true);
const extra=[weather].filter(Boolean);
// CINEMA_ADDONS: static architectural add-ons can join this list once audited.


gate.bind(exterior?.setGate,renderer.isSoftwareRenderer,()=>{renderer.shadowMap.needsUpdate=true});
// Update the shadow before either real mirror, including the first frame
// after changing light or opening a gate. Avoid a frame of old sun on water.
// A private, colourless 1×1 pass uses the normal Three shadow lifecycle.
const prelight=renderer.isWebGLRenderer&&!ctx.compact&&!audit?{
 target:new THREE.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false}),
 // The micro-frustum sits outside authored geometry. Sun shadows use the
 // directional light frustum, not this sliver. Match only camera layers.
 probe:new THREE.PerspectiveCamera(1,1,.1,.15),
 hidden:new THREE.MeshBasicMaterial({depthWrite:false,colorWrite:false})
}:null;
function prepareMirrors(active){
 if(!prelight||!ctx.cinematic||!active.isPerspectiveCamera||!renderer.shadowMap.needsUpdate)return;
 const temp=renderer.getRenderTarget(),old=scene.overrideMaterial;
 try{
  prelight.probe.position.set(0,1024,0);
  prelight.probe.layers.mask=active.layers.mask;
  scene.overrideMaterial=prelight.hidden;renderer.setRenderTarget(prelight.target);
  renderer.render(scene,prelight.probe);
  ctx.lightRevision=(ctx.lightRevision||0)+1;
 }finally{scene.overrideMaterial=old;renderer.setRenderTarget(temp);}
}
const world=[exterior,buildDetails(ctx),buildEnvironment(ctx),buildTraffic(ctx),buildDeck(ctx),shell,machine,dressing,...extra,light,interiorLight].filter(Boolean);
installCornerDecals(ctx);
for (const part of world) if(part.groundAt && !floors.includes(part.groundAt))floors.push(part.groundAt);
const district=scene.getObjectByName('DECEMBER / perimeter district');
const facade=district?.children.find(m=>m.isInstancedMesh && m.material.isMeshLambertMaterial)?.material;
const planner=buildPlanner(ctx,{bake:()=>light.bake?.(),visit,facade});
world.push(planner);
ctx.mirrorBins=createMirrorBins(ctx);
// Room draw lists are culled as a group. The original exterior overview never
// renders walls and fixtures through the unbroken roof.
const roomRoots=[];
if(renderer.isWebGLRenderer)scene.traverse(object=>{
 if(object.userData.interior&&!object.parent?.userData.interior)roomRoots.push(object);
});
function drawRooms(cam=camera,force=false){
 if(!roomRoots.length)return;
 const visible=cam.isPerspectiveCamera&&(force||ctx.isInteriorView(cam)||gateState.progress>.045);
 for(const r of roomRoots)r.visible=visible&&(!r.userData.cinematicOnly||ctx.cinematic);
}
if(gate.available())interiorLight?.bake?.();
light.bake?.();
function ground(x,z,y=10) {
 let h=0;
 for (const fn of floors) { const v=fn(x,z,y);if(Number.isFinite(v))h=Math.max(v,h); }
 return h;
}
const HEIGHT=1.74,RADIUS=.32;
function valid(x,z,y) {
 if(Math.abs(x)>149 || Math.abs(z)>149) return false;
 if(gate.blocks(x,y,z,RADIUS,HEIGHT))return false;
 for (const a of colliders) if(x>a.x1-RADIUS && x<a.x2+RADIUS && z>a.z1-RADIUS && z<a.z2+RADIUS && a.t>y+.19 && a.b<y+HEIGHT+.1)return false;
 return true;
}
let footY=10;
function step(x,z){
 const h=ground(x,z,footY);
 if (Math.abs(footY-h)>.39 || !valid(x,z,h))return false;
 footY=h;eye.position.x=x;eye.position.z=z;return true;
}
let registeredPlan=false;
function home(){
 // Optional original oblique shot; R and construction always restore the true north-up frame.
 const oblique=audit||registeredPlan;
 yaw=oblique?-Math.asin(.4067):0;pitch=oblique?Math.asin(.485):Math.PI/2;
 plan.zoom=1;target.set(oblique?4.75:0,oblique?21.14:0,oblique?2.11:0);
 movePlan();plan.updateProjectionMatrix();
}
function movePlan() {
 // x points right, -z points up, and elevation is never projected into the plan.
 const oblique=audit||registeredPlan;plan.up.set(0,oblique?1:0,oblique?0:-1);
 offset.setFromSphericalCoords(440,Math.PI/2-pitch,yaw);
 plan.position.copy(target).add(offset);plan.lookAt(target);plan.updateMatrixWorld();
}
function canPinPixels(){return !audit&&renderer.isWebGLRenderer&&!ctx.compact&&ctx.cinematic;}
function hasNativePixels(){return requestNative&&canPinPixels();}
function syncRenderSizeButton(){
 const hasFine=!audit&&!!light.setDetail&&!ctx.compact;
 detailButton.hidden=!hasFine;
 detailButton.disabled=!hasFine;
 detailButton.setAttribute('aria-pressed',String(hasFine&&fineLight&&ctx.cinematic));
 detailButton.textContent=fineLight&&ctx.cinematic?'Тени и облака: максимум (X)':'Тени и облака: стандарт (X)';
 resolutionButton.disabled=!canPinPixels();
 resolutionButton.setAttribute('aria-pressed',String(hasNativePixels()));
 resolutionButton.textContent=hasNativePixels()?'Разрешение: фиксировано':'Разрешение: авто';
}
function toggleNativePixels(){
 if(!canPinPixels())return;
 requestNative=!requestNative;cinemaState.scale=1;
 governor.reset(ctx.cinematic);resize();
 if(!help.open)hint(requestNative?'Разрешение закреплено в пределах возможностей WebGL':'Разрешение подстраивается под скорость');
}
resolutionButton.onclick=toggleNativePixels;
function toggleDetail(){
 if(audit||contextLost||!light.setDetail||ctx.compact)return;
 const fine=!fineLight||!ctx.cinematic;
 if(!ctx.cinematic)setQuality('day');
 if(fineLight!==fine&&!light.setDetail(fine))return;
 fineLight=fine;
 syncRenderSizeButton();
 if(!help.open)hint(fine?'Тени и облака: максимум':'Тени и облака: стандарт');
}
detailButton.onclick=toggleDetail;
const governor=adaptiveScale(scale=>{cinemaState.scale=scale;resize()},
  qa||audit||opts.get('fixed')==='1');
function setQuality(wanted){
 const desired=wanted===true?'cinema':wanted===false?'walk':wanted;
 const preset=renderer.isWebGLRenderer&&['day','cinema'].includes(desired)?desired:'walk';
 const hi=preset!=='walk', changingBudget=hi!==ctx.cinematic;
 if(preset!==cinemaState.preset){
  cinemaState.preset=preset;ctx.cinematic=cinemaState.enabled=hi;
  cinemaState.strength.value=hi?1:0;
  if(hi)ctx.mirrorBins?.prepare();
  mirror?.setEnabled(hi&&!audit);
  light.setCinematic?.(preset==='cinema'&&!audit,fineLight?2:1);
  interiorLight?.setCinematic?.(hi&&!audit);
  for(const part of world)if(part!==light&&part!==interiorLight){
    const enable=part===weather?hi&&!audit:hi;
    part.setEnabled?.(enable,!enable);
  }
  if(changingBudget){cinemaState.scale=1;governor.reset(hi);resize();renderer.shadowMap.needsUpdate=true;}
 }
 document.body.dataset.quality=preset;
 qualityButton.setAttribute('aria-pressed',String(hi));
 qualityButton.textContent=!renderer.isWebGLRenderer?'Без WebGL 2':preset==='walk'?'Лёгкий':preset==='day'?'Высокое':'Кино';
 $('#cpu-advice').hidden=Boolean(renderer.isWebGLRenderer);
 qualityButton.disabled=!renderer.isWebGLRenderer;
 qualityButton.title=renderer.isWebGLRenderer?'Высокое / облегчённое качество (V)':'Упрощённая графика без WebGL 2';
 applyLook();syncRenderSizeButton();
}
const toggleQuality=()=>setQuality(cinemaState.preset==='walk'?'day':'walk');
function applyLook(){
 const live=renderer.isWebGLRenderer&&!audit&&sunsetState.look==='sunset'&&cinemaState.enabled&&Boolean(light.setSunset);
 if(live!==sunsetState.enabled){
  sunsetState.enabled=live;
  light.setSunset?.(live);
  sunsetVfx?.setEnabled(live,true);
  renderer.shadowMap.needsUpdate=true;
 }
 document.body.dataset.look=live?'sunset':'day';
 lookButton.setAttribute('aria-pressed',String(live));
 lookButton.disabled=audit||!renderer.isWebGLRenderer||!light.setSunset;
 lookButton.title=!renderer.isWebGLRenderer?'Вечерний свет требует WebGL 2':live?'Вернуться к дневному свету (T)':'Поздний свет и движущиеся облака (T)';
}
function setLook(wanted,{frame=false}={}){
 if(audit)return false;
 if(wanted==='sunset'&&(!renderer.isWebGLRenderer||!light.setSunset))return false;
 sunsetState.look=wanted==='sunset'?'sunset':'day';
 if(sunsetState.look==='sunset'&&!cinemaState.enabled&&frame)setQuality('day');
 applyLook();
 // The light switch must not change the angle, camera projection, player or gate.
 return sunsetState.enabled;
}
function toggleLook(){
 setLook(sunsetState.enabled?'day':'sunset',{frame:true});
}
function resize(){
 auditDrawn=false;
 const w=audit?2048:(canvas.clientWidth||innerWidth),h=audit?1152:(canvas.clientHeight||innerHeight),a=w/h;
 const height=Math.max(115.2,Math.min(204.8,147/a)),width=a*height;
 Object.assign(plan,{left:-width/2,right:width/2,top:height/2,bottom:-height/2});
 plan.updateProjectionMatrix();eye.aspect=a;eye.updateProjectionMatrix();
 facadeRig.resize(a);
 const pinned=hasNativePixels(), pixels=pinned?5500000:(ctx.cinematic&&ctx.compact?2000000:3600000);
 const browserRatio=devicePixelRatio||1, ratio=Math.min(pinned?2.75:coarse?1.6:2,browserRatio,
   Math.sqrt(pixels/(w*h)),maxFramebuffer/Math.max(w,h));
 actualResolution=audit?'audit':pinned?(ratio<browserRatio-.001?'native-capped':'native'):'adaptive';
 renderer.setPixelRatio(audit?1:ratio*(pinned?1:cinemaState.scale));renderer.setSize(w,h,false);
 syncRenderSizeButton();

}
window.addEventListener('resize',resize);resize();
const held = new Set(), joystick={x:0,y:0}, pointer=new Map();
let hintTimer;
function hint(message) {
 const h=$('#hint');h.textContent=message;h.classList.remove('fade');clearTimeout(hintTimer);hintTimer=setTimeout(()=>h.classList.add('fade'),5300);
}
function change(next,reference=false) {
 registeredPlan=!audit&&next==='overview'&&reference;
 document.body.dataset.cameraFrame=registeredPlan?'reference':next;

 const prev=mode;
 mode=next;document.body.dataset.mode=mode;
 frontButton.setAttribute('aria-pressed',String(next==='front'));
 $('#registered-quick').setAttribute('aria-pressed',String(registeredPlan));
 $('#registered-view').setAttribute('aria-pressed',String(registeredPlan));
 if(next!=='walk'){gateButton.hidden=true;where.hidden=true;$('#interior-quick').setAttribute('aria-pressed',false)}
 if(next==='overview')gate.reset(false);

 for(const b of document.querySelectorAll('[data-mode]'))if(b.tagName==='BUTTON')b.setAttribute('aria-pressed',b.dataset.mode===mode);
 planner.show(next==='build');
 if(next==='front') {
  camera=front;facadeRig.home();
  hint(coarse?'Потяните для осмотра · Щипок для приближения':'Тяните для осмотра · Колесо приблизит · W — на мост · H скроет интерфейс');
 } else if(next==='build') {
  camera=plan;home();target.set(0,.6,-15);
  plan.zoom=Math.min(.793,(plan.right-plan.left)/236);
  movePlan();plan.updateProjectionMatrix();
 } else if (next==='overview') {
  camera=plan;home();
  if(registeredPlan)hint('Референс · исходная косая проекция · R — строгий план');
  else hint(coarse?'Строгий вид сверху · Свайп сдвигает план · Щипок для масштаба':'Строгий вид сверху · Перетащить план · Колесо масштаба · C — фасад');
 } else {
  camera=eye;eye.fov=64.5;eye.updateProjectionMatrix();
  if(next==='walk'){
   footY=10;
   if(prev==='front') {eye.position.set(...sunsetWalkAnchor.from);eye.lookAt(...sunsetWalkAnchor.at);}
   else {eye.position.set(0,footY+HEIGHT,86);eye.rotation.set(.345,0,0,'YXZ');}
   hint(coarse?'Слева движение · Справа обзор':'WASD идти · Shift быстрее · Тяните мышь для обзора');
  } else {
   if(prev!=='walk'){eye.position.set(-50,73,114);eye.lookAt(0,36,0)}
   hint(coarse?'Слева движение · Справа обзор · + / − высота':'WASD полёт · Q / E высота · Shift быстрее');
  }
 }
 ctx.camera=camera;
}
// Fixed landings on known walkable surfaces. Keep the same independent eye-height
// controller when switching to pedestrian inspection from the district plan.
// Inspection shortcuts; the original front, registered plan, bridge and all
// walking/collision transforms are untouched. 7 is recovered from the user's
// R3 image, not a reframe used to hide an architectural asymmetry.
function materialReview(){
 change('fly');eye.position.set(-1.97,41.86,87.30);eye.rotation.set(-.286348,-.005705,0,'YXZ');
 eye.fov=63.955;eye.updateProjectionMatrix();
 hint('Материалы фасада · 6 опора · 8 кромки лестницы · WASD полёт');
}
// Read-only material study stops. They only position the existing cameras;
// no quality, lens, world time, engine geometry or collision is modified.
const studyStops=Object.freeze({
 'study-plate':{mode:'fly',p:[-45.15,12.8,38.9],look:[-44.80,11.28,30.29],caption:'Сталь · графитовое покрытие и загнутый край листа'},
 'study-shaft':{mode:'fly',p:[-39.90449,20.72,21.10449],look:[-35.6972,20.,16.8972],caption:'Бетон · стык отливок и огибающая цилиндр фактура'},
 'study-wall':{mode:'walk',p:[-63.85,1.74,8.46],look:[-7.33,21.,6.15],caption:'Бетон · плиты подпорной стены и кромка отлива'},
 'study-snow':{mode:'fly',p:[-58.25,3.62,29.60],look:[-56.03,2.35,28.39],caption:'Снег · край наста на подветренной стороне опоры'},
 'study-bridge':{mode:'walk',p:[-4.90,11.74,82.75],look:[-7.26,10.07,79.82],caption:'Снег · тонкий слой на плитах мостовой'},
 'study-roof':{mode:'fly',p:[-36.13,51.66,24.23],look:[-34.93,50.22,21.79],caption:'Снег · ветер оголяет наружную кромку кровли'}
});
function studyStop(id) {
 const it=studyStops[id];if(!it)return;
 change(it.mode); const [x,y,z]=it.p;
 if(it.mode==='walk'){footY=ground(x,z,y-HEIGHT);eye.position.set(x,footY+HEIGHT,z)}else eye.position.set(x,y,z);
 eye.lookAt(...it.look);hint(it.caption);
}
function spot(name) {
 change('walk');
 // Both real approaches now share the chamber axis. This shortcut lands
 // on the forecourt, before the actual gate, without inheriting hero offset.
 if(name==='corners'){const x=11.05,z=46.94;footY=ground(x,z,3.62);eye.position.set(x,footY+HEIGHT,z);eye.lookAt(12.65,footY+.72,44.75);hint('Лестница · проверка кромок бетона · WASD идти')}
 if(name==='gate'){eye.position.set(0,footY+HEIGHT,34.4);eye.rotation.set(.43,0,0,'YXZ')}
 // Optional, measured landing on the apron; normal entry and reference cameras are unchanged.
 if(name==='bearing'){footY=ground(-56.5,20.4,2.3);eye.position.set(-56.5,footY+HEIGHT,20.4);eye.lookAt(-53.55,3.52,27.36);hint('Юго-западная опора · WASD идти · Тяните мышь для обзора')}
 if(name==='street'){footY=ground(-71.52,2.31,0);eye.position.set(-71.52,footY+HEIGHT,2.31);eye.lookAt(-15,21,0)}
}
function interiorSpot(name='hall'){
 if(!gate.available())return;
 const ip=glances[name]||glances.hall;
 change('walk');
 gate.reset(true);footY=ip.from[1]-HEIGHT;
 eye.position.set(...ip.from);eye.lookAt(...ip.at);
 hint(name==='overlook'?'Балкон цеха · Мост: 2':'Цех · WASD идти · Тяните мышь для обзора');
}
for(const b of document.querySelectorAll('[data-spot]')){
 const at=b.dataset.spot,inside=Object.hasOwn(glances,at) || at==='interior';
 b.hidden=inside&&!gate.available();
 b.onclick=()=>inside?interiorSpot(at==='interior'?'hall':at):spot(at);
}
function requestGate(){
 if(mode!=='walk')return;
 if(!gate.request(eye.position.x,footY,eye.position.z) && gate.inSweep(eye.position.x,footY,eye.position.z))
   hint('Освободите проём, чтобы закрыть шлюз');
}
gateButton.onclick=requestGate;
function gateFrame(dt){
 if(!gate.available())return;
 const {x,y,z}=eye.position;
 if(mode==='walk')gate.update(dt,x,footY,z);
 const near=mode==='walk'&&gate.near(x,footY,z);
 if(gateButton.hidden!==!near)gateButton.hidden=!near;
 if(near){
   const label=gateState.target===1?(gateState.progress>=.96?'Закрыть шлюз':'Шлюз открывается'):(gateState.progress<.04?'Открыть шлюз':'Шлюз закрывается');
   if(label!==gateVerb.textContent)gateVerb.textContent=label;
 }
 const inside=mode==='walk'&&neighborhood(x,y,z);
 if(where.hidden!==!inside){where.hidden=!inside;$('#interior-quick').setAttribute('aria-pressed',inside)}
 if(inside){
   const u=y>=14.8?'ВЕРХНЯЯ ГАЛЕРЕЯ':z>8?'ТАМБУР':'МАШИННЫЙ ЗАЛ';
   if(where.textContent!==u)where.textContent=u;
 }
}

function visit([x,z,w,d],height,index){
 // Prefer the door-facing side; reject obstructed or elevated arrival points.
 const choices=[[.28,.96],[0,1],[-.41,.91],[1,0],[-1,0],[0,-1]];
 const distances=[15.5,12,10,8,Math.max(w,d)*.5+1.25];
 const arrivals=distances.flatMap(r=>choices.map(([dx,dz])=>[r,dx,dz])); if(index===2)arrivals.unshift([10,-.41,.91]);
 for(const [r,dx,dz] of arrivals){
   const px=x+dx*r,pz=z+dz*r;
   let ok=true;
   for(let a=Math.max(w,d)/2+.45;a<r+.33;a+=.3){
      const qx=x+dx*a,qz=z+dz*a;
      if(!valid(qx,qz,0)||ground(qx,qz,0)>.17){ok=false;break}
   }
   if(!ok || !valid(px,pz,0))continue;
   change('walk');footY=ground(px,pz,0);eye.position.set(px,footY+HEIGHT,pz);
   eye.lookAt(x,Math.max(1.1,Math.min(height*.39,r*.61)),z);
   hint('Участок 0'+(index+1)+' · Вернуться к плану: '+(coarse?'Строить':'4'));
   return;
 }
}
qualityButton.onclick=toggleQuality;
lookButton.onclick=toggleLook;
frontButton.onclick=()=>change('front');
const toggleHelp=()=>{cancelInput();if(help.open)help.close();else help.showModal()};
$('#help').onclick=toggleHelp;$('#close').onclick=toggleHelp;
$('#home').onclick=()=>change('overview');
$('#material-view').onclick=()=>{if(help.open)help.close();materialReview()};
$('#corner-view').onclick=()=>{if(help.open)help.close();spot('corners')};
for(const btn of document.querySelectorAll('[data-study]'))btn.onclick=()=>{if(help.open)help.close();studyStop(btn.dataset.study);canvas.focus()};
$('#registered-view').onclick=()=>{if(help.open)help.close();change('overview',true)};
$('#registered-quick').onclick=()=>change('overview',true);
for(const b of document.querySelectorAll('button[data-mode]')) b.onclick=()=>change(b.dataset.mode);
window.addEventListener('keydown',e=>{
 if (audit||e.altKey||e.ctrlKey||e.metaKey||help.open)return;
 const code=e.code;if(e.repeat)return;
 if(code==='Slash'){toggleHelp();return}
 if(code==='KeyH'){hud.hidden=!hud.hidden;return}
 if(code==='KeyC'){change('front');return}
 if(code==='Digit7'){materialReview();return}
 if(code==='Digit8'){spot('corners');return}
 if(code==='Digit6'){spot('bearing');return}
 if(code==='Digit5'){change('overview',true);return}
 if(code==='KeyM'){toggleSound();return}
 if(code==='KeyV'){toggleQuality();return}
 if(code==='KeyT'){toggleLook();return}
 if(code==='KeyU'){toggleNativePixels();return}
 if(code==='KeyX'){toggleDetail();return}
 if(code==='KeyR'||code==='Digit1'||code==='Escape')change('overview');
 if(code==='Digit2')change('walk');
 if(code==='Digit3')change('fly');
 if(code==='KeyI'&&gate.available()){interiorSpot('hall');return}
 if(code==='KeyE'&&mode==='walk'){requestGate();return}

 if(code==='Digit4'||code==='KeyB')change('build');
 if((mode==='overview'||mode==='front') && ['KeyW','KeyA','KeyS','KeyD'].includes(code)) change('walk');
 held.add(code);
});
window.addEventListener('keyup',e=>held.delete(e.code));
window.addEventListener('blur',cancelInput);
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{if(audit)return;canvas.setPointerCapture(e.pointerId);pointer.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.button})};
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>pointer.delete(e.pointerId);
function zoom(v){
 if(camera===front){facadeRig.zoom(v);return;}
 if(camera===plan)plan.zoom=clamp(plan.zoom*v,mode==='build'?.23:.58,4.7);
 else eye.fov=clamp(eye.fov/v,30,88);
 camera.updateProjectionMatrix();
}
canvas.onwheel=e=>{e.preventDefault();if(audit)return;zoom(Math.exp(-clamp(e.deltaY,-160,160)*.0015))};
function pan(dx,dy){
 const unit=(plan.right-plan.left)/plan.zoom/canvas.clientWidth;
 target.x=clamp(target.x-unit*(dx*Math.cos(yaw)+dy*Math.sin(yaw)/Math.sin(pitch)),-105,105);
 target.z=clamp(target.z+unit*(dx*Math.sin(yaw)-dy*Math.cos(yaw)/Math.sin(pitch)),-105,105);movePlan();
}
function look(dx,dy){
 if(camera===front){facadeRig.look(dx,dy,canvas.clientHeight||innerHeight);return;}
 if(camera===plan){if(!audit)pan(dx,dy)}
 else{const f=eye.fov*.000046;eye.rotation.y-=dx*f;eye.rotation.x=clamp(eye.rotation.x-dy*f,-1.5,1.5)}
}
canvas.onpointermove=e=>{
 const p=pointer.get(e.pointerId);if(!p)return;
 const x=e.clientX,y=e.clientY,dx=x-p.x,dy=y-p.y;
 if(pointer.size>1){
  const q=[...pointer.values()].find(v=>v!==p),before=Math.hypot(p.x-q.x,p.y-q.y),after=Math.hypot(x-q.x,y-q.y);
  if (before>.1)zoom(after/before);
  if(camera===plan)pan(dx*.5,dy*.5);
 }else if(camera===plan&&(p.button!==0 || e.shiftKey))pan(dx,dy);
 else look(dx,dy);
 Object.assign(p,{x,y});
};
const stick=$('#stick');
let stickOwner=null;
function cancelInput(){
 held.clear();pointer.clear();resetStick();
}
function joy(e){
 if(e.pointerId!==stickOwner||!stick.hasPointerCapture(e.pointerId))return;
 const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,len=Math.max(32,Math.hypot(x,y));
 joystick.x=x/len;joystick.y=y/len;stick.firstElementChild.style.transform='translate('+x*30/len+'px,'+y*30/len+'px)';
}
// A second touch may look around or open a menu, but must not steal
// the held axis. Ignore late moves after losing focus, even if a browser
// still reports pointer capture until the next physical release.
function resetStick(){stickOwner=null;joystick.x=joystick.y=0;stick.firstElementChild.style.transform=''}
stick.onpointerdown=e=>{
 if(stickOwner!==null||help.open||document.hidden)return;
 stick.setPointerCapture(e.pointerId);stickOwner=e.pointerId;joy(e);
};
stick.onpointermove=joy;
stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
 if(e.pointerId===stickOwner)resetStick();
};
for(const b of document.querySelectorAll('button[data-code]')){b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);held.add(b.dataset.code)};b.onlostpointercapture=()=>held.delete(b.dataset.code)}
const key=k=>held.has(k)?1:0;
function motion(dt){
 const dx=key('ArrowRight')-key('ArrowLeft'),dy=key('ArrowDown')-key('ArrowUp');
 if(dx||dy)look(dx*dt*420,dy*dt*400);
 if(camera===plan||camera===front)return;
 const x=key('KeyD')-key('KeyA')+joystick.x,z=key('KeyS')-key('KeyW')+joystick.y;
 const boost=key('ShiftLeft')||key('ShiftRight');
 const enclosed=mode==='walk'&&neighborhood(eye.position.x,eye.position.y,eye.position.z);
 const speed=mode==='walk'?(boost?(enclosed?6.6:9.5):coarse?5.2:3.8):(boost?45:16);

 deltaV.set(x,0,z).divideScalar(Math.max(1,Math.hypot(x,z)));
 if(mode==='fly'){
  deltaV.applyQuaternion(eye.quaternion);deltaV.y+=key('KeyE')-key('KeyQ');eye.position.addScaledVector(deltaV,speed*dt);
  eye.position.clamp(start.set(-157,1.2,-157),offset.set(157,185,157));
 }else {
  deltaV.applyAxisAngle(THREE.Object3D.DEFAULT_UP,eye.rotation.y).multiplyScalar(dt*speed);
  const count=Math.ceil(deltaV.length()/.14);
  for(let n=0;n<count;n++){
   const p=eye.position;step(p.x+deltaV.x/count,p.z);step(p.x,p.z+deltaV.z/count);
  }
  eye.position.y=THREE.MathUtils.damp(eye.position.y,footY+HEIGHT,20,dt);
 }
}
const requestQuality=opts.get('quality');
setQuality(audit?(opts.get('audit')==='base'?'walk':'day'):
 requestQuality==='cinema'||requestQuality==='cinematic'?'cinema':
 requestQuality==='day'||(!requestQuality&&!ctx.compact)?'day':'walk');
if(!audit&&requestedLook==='sunset'){
 if(!requestQuality&&!cinemaState.enabled&&renderer.isWebGLRenderer)setQuality('day');
 setLook('sunset',{frame:false});
}
else if(!audit&&requestedLook!=='day'&&cinemaState.enabled&&!ctx.compact)setLook('sunset',{frame:false});
const initial=opts.get('view');
if(audit)change('overview');
else if(gate.available()&&(initial==='interior'||Object.hasOwn(glances,initial)))interiorSpot(initial==='interior'?'hall':initial);
else if(['street','gate','bridge','bearing','corners'].includes(initial))spot(initial);
else if(initial==='material')materialReview();
else if(Object.hasOwn(studyStops,initial))studyStop(initial);
else if(initial==='reference')change('overview',true);
else if(initial==='front'||(sunsetState.enabled&&!initial))change('front');
else change(['walk','fly','build'].includes(initial)?initial:'overview');

if(audit||opts.get('clean')==='1')hud.hidden=true;
if(qa)renderer.info.autoReset=false;
let qaClock=performance.now(),qaFrames=0;
let last=performance.now(),elapsed=0;
const lastPose=new THREE.Matrix4(),lastLens=new THREE.Matrix4();
let motionEnd=-Infinity;
let contextLost=false,restorePending=false;
const surfaceState=$('#surface-state');let lastSurfaceState=-1;
function showSurfaceReadiness(){
 const a=ctx.n19Pour?.ready?.status,b=ctx.carriageDonor?.status;
 const state=(a==='error'||b==='error')?2:(a==='pending'||b==='pending')?1:0;
 if(state===lastSurfaceState)return;lastSurfaceState=state;surfaceState.hidden=!state;
 surfaceState.textContent=state===1?'Подгружаются карты материалов…':state===2?'Часть карт не загрузилась. Показан базовый материал.':'';
}
canvas.addEventListener('webglcontextlost',event=>{
 event.preventDefault();contextLost=true;cancelInput();
 loading.textContent='Графика приостановлена. Жду восстановления…';loading.hidden=false;
 sound.update(camera,gateState.progress,1/60,false);
});
canvas.addEventListener('webglcontextrestored',()=>{
 contextLost=false;restorePending=true;auditDrawn=false;
});

// On a sleeping tab, do not simulate the seconds the player did not see.
document.addEventListener('visibilitychange',()=>{
 last=qaClock=performance.now();qaFrames=0;cancelInput();
 if(document.hidden)sound.update(camera,gateState.progress,1/60,false);
});
// Scale contact radii only near the real room, not the snowfields or the
// reference camera. These four smooth ramps avoid crossing a grading seam.
function postRoom(cam){
 if(!cam.isPerspectiveCamera)return 0;
 const {x,y,z}=cam.position,ss=THREE.MathUtils.smoothstep;
 const entry=1-ss(z,11.6,16.8),width=1-ss(Math.abs(x),9.05,11.4);
 const ceiling=ss(y,9.72,10.6)*(1-ss(y,26.5,30.3));
 const rear=ss(z,-15.5,-12.6),shutter=z>14.53?ss(gateState.progress,.01,.92):1;
 return entry*width*ceiling*rear*shutter;
}
function render(now){
 if(contextLost){last=now;requestAnimationFrame(render);return}
 if(restorePending){
  restorePending=false;last=now;qaClock=now;qaFrames=0;
  if(qa)renderer.info.autoReset=false;
  if(profile)profile=createFrameProfile(renderer);
  light.bake?.();renderer.shadowMap.needsUpdate=true;
  resize();loading.textContent='Подготовка сцены…';
 }
 if(audit&&auditDrawn){requestAnimationFrame(render);return}
 if(!booted&&!assetsReady){
  if(assetWaitStart===null)assetWaitStart=now;
  if(now-assetWaitStart<2400){last=now;requestAnimationFrame(render);return}
 }
 booted=true;
 const ms=now-last,dt=audit?0:clamp(ms/1000,0,.1);last=now;elapsed+=dt;
 if(!hasNativePixels())governor.tick(ms);
 if(qa)renderer.info.reset?.();
 motion(dt);gateFrame(dt);
 const active=camera;
 ctx.camera=active;
 if(!reducedMotion&&sunsetState.enabled)liveWeather+=dt;
 sunsetState.time=fixedWeather??liveWeather;
 drawRooms(active);active.updateMatrixWorld();
 for(const part of world)part.update?.(dt,elapsed,active);
 if(sunsetState.enabled&&weather?.groups?.wind)weather.groups.wind.visible=false;
 sunsetVfx?.update(sunsetState.fixed||reducedMotion?0:dt,sunsetState.time,active);
 if(!lastPose.equals(active.matrixWorld) || !lastLens.equals(active.projectionMatrix)){
  lastPose.copy(active.matrixWorld);lastLens.copy(active.projectionMatrix);motionEnd=now+180;
 }
 profile?.collect();
 sound.update(active,gateState.progress,dt,!document.hidden&&!help.open);
 prepareMirrors(active);
 const passesBefore=(mirror?.draws||0)+(ctx.deckMirror?.draws||0);
 profile?.begin('wetMirror');
 try{mirror?.update(active,elapsed);ctx.deckMirror?.update(active,elapsed)}
 finally{profile?.end((mirror?.draws||0)+(ctx.deckMirror?.draws||0)>passesBefore)}
 profile?.begin('beauty');
 try{
  if(inspectPass)inspectPass(active);
  else if(audit&&opts.get('audit')==='raw')renderer.render(scene,active);
  else if(light.render && !renderer.isSoftwareRenderer)light.render(active,!audit&&now<motionEnd,postRoom(active));
  else renderer.render(scene,active);
 }finally{profile?.end()}
 if(audit)auditDrawn=true;
 loading.hidden=true;showSurfaceReadiness();
 if(qa){
   qaFrames++;
   if(now-qaClock>=630 || !telemetry.textContent){
    const values=active.position.toArray().map(n=>n.toFixed(2)).join(', ');
    const frameTime=Math.max(0,now-qaClock)/Math.max(1,qaFrames);
    const label=renderer.isWebGLRenderer?'WebGL2':'CPU';
    const info=renderer.info.render;
    const calls=info.calls,triangles=info.triangles;
    const sample=qaFrames>1&&frameTime>.1?(1000/frameTime).toFixed(1)+' fps · '+frameTime.toFixed(1)+' ms':'измерение…';
    const line=label+' · '+mode+' · xyz '+values+' · '+canvas.width+'×'+canvas.height+'\n'+sample+' · '+calls+' draws · '+triangles+' tris';
    if(profile){
     const t=profile.timing,fmt=x=>x===null?'–':x.toFixed(1)+' ms';
     telemetry.textContent=line+'\nGPU '+t.status+' · beauty '+fmt(t.beauty)+' · wet mirror '+fmt(t.wetMirror);
     telemetry.dataset.gpuStatus=t.status;
     telemetry.dataset.gpuBeauty=t.beauty??'';
     telemetry.dataset.gpuMirror=t.wetMirror??'';
    }else telemetry.textContent=line;
    telemetry.dataset.mode=mode;telemetry.dataset.backend=label;telemetry.dataset.position=values;telemetry.dataset.gi=ctx.bakedGI?.status||'off';telemetry.dataset.probes=ctx.cineProbe?.status||'off';telemetry.dataset.transfer=ctx.roomTransfer?.status||'off';telemetry.dataset.receivers=String(ctx.roomTransfer?.claimed||0);telemetry.dataset.quality=cinemaState.preset;telemetry.dataset.scale=cinemaState.scale.toFixed(3);telemetry.dataset.reflections=String(mirror?.draws||0);telemetry.dataset.brine=String(ctx.deckMirror?.draws||0);telemetry.dataset.gate=gateState.progress.toFixed(3);telemetry.dataset.area=where.hidden?'outside':where.textContent;
    telemetry.dataset.look=sunsetState.enabled?'sunset':'day';telemetry.dataset.weatherTime=sunsetState.time.toFixed(3);
    const donor=light.sunsetState?.snowReturn;
    telemetry.dataset.concreteDecode=ctx.n19Pour?.ready?.status||'off';
    telemetry.dataset.snow=donor?(donor.value>0?'ready':'inactive'):'off';
    telemetry.dataset.resolution=actualResolution;telemetry.dataset.renderPixels=canvas.width+'×'+canvas.height;
    qaFrames=0;qaClock=now;
   }
 }
 requestAnimationFrame(render);
}
requestAnimationFrame(render);
