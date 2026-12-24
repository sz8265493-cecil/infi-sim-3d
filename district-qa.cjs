const {chromium}=require('playwright-core'),fs=require('fs'),{buildSync}=require('esbuild')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:1500,height:920}})
 let errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error'){console.error(e.text());errors.push(e.text())}})
 const js=fs.readFileSync('game.js','utf8').replaceAll('requestAnimationFrame(frame)','void 0')+String.raw`
 frame(100)
 window.view=(eye,focus,fov,fog)=>{
   cam.position.set(...eye);cam.lookAt(V(...focus));cam.fov=fov;cam.near=.2
   cam.updateProjectionMatrix();scene.fog.density=fog
   renderer.render(scene,cam)
   return {triangles:renderer.info.render.triangles,calls:renderer.info.render.calls}
 }
 `
 const code=buildSync({stdin:{contents:js,resolveDir:process.cwd()},bundle:true,write:false,minify:true}).outputFiles[0].text
 await p.setContent(fs.readFileSync('shell.html','utf8').replace('/* bundle */',()=>code.replaceAll('</script','<\\/script')))
 await p.screenshot({path:'district-hud.png'})
 await p.addStyleTag({content:'body>div{display:none!important}'})
 for(let [key,eye,focus,fov,fog] of [
  ['harbor',[28,39,50],[0,1,-1],41,.004],
  ['street',[4,3,12],[0,1,-6],55,.013],
  ['teahouse',[9,3.8,12],[14,2,4],48,.012],
  ['overhead',[.0,65,.02],[0,0,0],42,.001],
  ['promenade',[-11,3.45,8],[-16,2,17],52,.012],
  ['road',[.12,4.1,22],[-.3,1,-4],55,.015],
  ['plaza',[11.5,10.8,13.8],[-2,1,0],58,.012]
 ]){
   let stats=await p.evaluate(args=>view(...args),[eye,focus,fov,fog])
   console.log(key,stats)
   await p.screenshot({path:key+'.png'})
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
