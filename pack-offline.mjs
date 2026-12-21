import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {deflateSync,inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {packReceiverPlanes,unpackReceiverPlanes} from './dist/room-layout.js';
import {resolve, dirname, join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=dirname(fileURLToPath(import.meta.url)), dist=join(root,'dist');
const esbuild=await import(process.env.MEGA_ESBUILD || 'esbuild');
// Keep the source bake canonical. Only the portable bundle opts into a
// reversible plane scan; verify the very same decoder used at runtime.
const receiverPacking={name:'receiver-planes',setup(build){
 build.onLoad({filter:/room-transfer-data\.js$/},async({path})=>{
   const {roomMeta:m,roomZ}=await import(pathToFileURL(path).href);
   const raw=inflateSync(Buffer.from(roomZ,'base64'));
   const digest=x=>createHash('sha256').update(x).digest('hex');
   if(digest(raw)!==m.sha256||raw.length!==4*m.verts+2*m.w*m.h)throw Error('Source atlas verification failed');
   const copy=x=>x.buffer.slice(x.byteOffset,x.byteOffset+x.byteLength);
   const planes=packReceiverPlanes(copy(raw),m.verts);
   const packed=deflateSync(planes,{level:9});
   const restored=unpackReceiverPlanes(copy(inflateSync(packed)),m.verts);
   if(digest(Buffer.from(restored))!==m.sha256)throw Error('Lossless plane scan verification failed');
   console.log('Restored transfer SHA-256',m.sha256,'deflate bytes',Buffer.from(roomZ,'base64').length,'→',packed.length);
   return {contents:'export const roomMeta='+JSON.stringify({...m,planes:1})+';export const roomZ="'+packed.toString('base64')+'";',loader:'js'};
 });
}};
const result=await esbuild.build({plugins:[receiverPacking],entryPoints:[join(dist,'main.js')],write:false,bundle:true,minify:true,format:'iife',platform:'browser',target:'es2022',legalComments:'inline',alias:{three:join(dist,'vendor/three.module.min.js')},logLevel:'info'});
let html=await readFile(join(dist,'index.html'),'utf8');
html=html.replace(/<script\b[^>]*\btype=["']importmap["'][^>]*>[\s\S]*?<\/script>/gi,'');
const scripts=[...html.matchAll(/<script\b[^>]*\bsrc=["'][^"']*main\.js(?:\?[^"']*)?["'][^>]*>\s*<\/script>/gi)];
if(scripts.length!==1) throw new Error('Expected exactly one script src=main.js');
const bundled=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
html=html.replace(scripts[0][0],()=>'<script defer id="mega-entry"></script>').replace(/<script defer id="mega-entry"><\/script>/i,()=>'<script>window.addEventListener("DOMContentLoaded",()=>{\n'+bundled+'\n});</script>');
const links=[...html.matchAll(/<link\b[^>]*\brel=["']stylesheet["'][^>]*>/gi)];
for(const link of links){const href=link[0].match(/\bhref=["']([^"']+)["']/i)?.[1]; if(!href||/^(https?:|\/\/)/i.test(href)) continue; const css=await readFile(resolve(dist,href),'utf8'); html=html.replace(link[0],()=>'<style>'+css+'</style>');}
await mkdir(join(root,'release'),{recursive:true});
const target=resolve(process.argv[2]??join(root,'release','Foundry-09-Dawn.html'));
await writeFile(target,html);
console.log(target,Buffer.byteLength(html));
