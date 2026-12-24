// Export the same batched models used by the board, then reload each in GLTFLoader.
const {chromium}=require('playwright-core')
const fs=require('node:fs'),{buildSync}=require('esbuild'),assert=require('node:assert/strict')
const pair=process.argv.includes('--pair')
const read=s=>fs.readFileSync(s,'utf8')
const js=buildSync({stdin:{contents:read('game.js').replaceAll('requestAnimationFrame(frame)','void 0')+'\n'+read('export-units.js')+'\nwindow.squad=troops.map(u=>({id:u.id,side:u.side,slot:u.slot,name:u.name,gun:u.gun}));',resolveDir:process.cwd()},bundle:true,minify:true,write:false}).outputFiles[0].text
const html=read('shell.html').replace('/* team-style */',()=>read('team.css')).replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
   const p=await b.newPage()
   p.on('pageerror',e=>console.error(e.message))
   await p.setContent(html)
   const units=await p.evaluate(()=>window.squad)
   assert.equal(units.length,20)
   const dir=pair?'node_modules/.cache/editor-rigs':'v11-glb'
   fs.mkdirSync(dir,{recursive:true})
   for(const u of units){
    const code=(u.side?'R':'B')+(u.slot+1).toString().padStart(2,'0')
    if(pair&&!['B03','R01'].includes(code))continue
    const path=dir+'/'+code+(pair?'':'-'+u.name)+'.glb'
    const buf=Buffer.from(await p.evaluate(([i,t])=>window.exportUnit(i,t),[u.id,pair]),'base64')
    assert.equal(buf.subarray(0,4).toString(),'glTF')
    assert.equal(buf.readUInt32LE(8),buf.length)
    fs.writeFileSync(path,buf)
    console.log(code,u.name,buf.length)
   }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
