// Use the bundled offline page and its actual file inputs.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('node:path')
const url=require('node:url').pathToFileURL(path.resolve('index.html')).href
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const p=await b.newPage({offline:true,viewport:{width:1380,height:830}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('external request')})
  await p.goto(url+'#standard')
  await p.click('#inspect')
  await p.click('#modelFiles summary')
  const upload=async(file,kind)=>{
   await p.locator('#upload').setInputFiles(file)
   await p.waitForFunction(q=>document.querySelector('#status').textContent.includes(q),kind,{timeout:5500})
  }
  for(const [i,key] of [[2,'B03'],[10,'R01']]){
   await p.locator('#slots button').nth(i).click()
   await upload('v16-'+key+'.glb','GLB · 关节动作')
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
   await p.screenshot({path:'v16-studio-'+key+'.png'})
   await p.click('#clearModel')
   assert.ok((await p.locator('#status').innerText()).includes('Army'))
   console.log('PASS',key)
  }
  await upload({name:'invalid.glb',mimeType:'model/gltf-binary',buffer:Buffer.from('bad data')},'导入失败')
  await upload({name:'generic.obj',mimeType:'text/plain',buffer:Buffer.from('v 0 0 0\nv 1 1 0\nv 2 0 0\nf 1 2 3\n')},'OBJ · 静态')
  await p.click('#rotateModel')
  await p.click('#clearModel')
  await p.click('#leave')
  assert.deepEqual(errors,[])
  console.log('PASS invalid input, OBJ, rotate, reset, leave, network 0')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
