// Bundle the supplied simulator locally. The lesson store never touches an
// existing saved game or downloads rule data at runtime.
import {build} from 'esbuild'
import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
const read=p=>fs.readFileSync('faq-sim/'+p,'utf8')
export async function faqBundle(){
 const files=['skill-catalog.json','templates.json','assets/army-103.json','assets/army-yujing.json']
 const data=Object.fromEntries(files.map(p=>['./'+p,JSON.parse(read(p))]))
 const pics={}
 for(const p of fs.readdirSync('faq-sim/assets',{recursive:true})){
  const ext=p.split('.').at(-1).toLowerCase(),type={jpg:'jpeg',jpeg:'jpeg',svg:'svg+xml',png:'png',webp:'webp'}[ext]
  if(!type)continue
  pics['assets/'+p]='data:image/'+type+';base64,'+fs.readFileSync('faq-sim/assets/'+p).toString('base64')
 }
 const shim='const assets='+JSON.stringify(data)+',pics='+JSON.stringify(pics)+
 ';const offlineFile=async url=>{const json=assets[String(url).split("?")[0]];if(!json)throw Error("演练数据缺失");return {ok:true,json:async()=>structuredClone(json)}};'+
 'const mem=new Map,lessonStore={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};const picture=url=>pics[url]||pics["assets/unavailable.svg"];'
 const code=read('app.js')
  .replace('svg.innerHTML=s;T.updateMapTokenHover(svg,hover);','svg.innerHTML=s;T.updateMapTokenHover(svg,hover);scheduleBoard();')
  .replace('function boardPoint(ev){','function boardPoint(ev){if(ev.faqPoint)return ev.faqPoint;')
  .replace('});lobby.show();','});')
  .replaceAll('safeText(localImage(u.logo||\'assets/\'+u.slug+\'.svg\'))','picture(localImage(u.logo||\'assets/\'+u.slug+\'.svg\'))')
  .replace('href="${K.marker(n)?','href="${picture(K.marker(n)?')
  .replace("n.slug+'.svg')}\" x=","n.slug+'.svg'))}\" x=")
  .replaceAll('src="\${t.icon}"','src="\${picture(t.icon)}"')
 const result=await build({stdin:{contents:code+'\n'+fs.readFileSync('faq-bridge.js','utf8'),resolveDir:process.cwd()+'/faq-sim'},
  plugins:[{name:'inline-icons',setup(b){b.onLoad({filter:/state-ui\.js$/},args=>({contents:fs.readFileSync(args.path,'utf8')
   .replaceAll('\${t.icon}','\${picture(t.icon)}').replaceAll('\${icon}','\${picture(icon)}')}))}}],
  logOverride:{'duplicate-object-key':'silent'},define:{fetch:'offlineFile',localStorage:'lessonStore'},format:'esm',target:'es2022',bundle:true,minify:true,write:false})
 const html=read('index.html').replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+read('style.css')+fs.readFileSync('faq-screen.css','utf8')+'</style>')
 .replace(/<script type="module" src="app.js[^>]*><\/script>/,()=>'<script type="module">'+shim+result.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>')
 return gzipSync(html).toString('base64')
}
