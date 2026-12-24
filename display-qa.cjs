const {chromium}=require('playwright-core'), assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const url=require('node:url').pathToFileURL(path.resolve('index.html')).href
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
 for(const variant of ['before','after','cpu']){
  if(variant==='before'&&!fs.existsSync('infi-sim-3d-v0.14.zip'))continue
  const page=await b.newPage({viewport:{width:319,height:579},deviceScaleFactor:2})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.addInitScript(cpu=>{
   if(cpu){const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){return t==='webgl2'?null:get.call(this,t,...args)}}
   let fn,time=0
   window.requestAnimationFrame=f=>{fn=f;return 1}
   window.paintTest=()=>fn(time+=60)
  },variant==='cpu')
  if(variant==='before'){
   const html=require('node:child_process').execFileSync('unzip',['-p','infi-sim-3d-v0.14.zip','index.html'],{maxBuffer:10e6}).toString()
   await page.goto('about:blank');await page.setContent(html)
  }else await page.goto(url+'#standard')
  const paint=()=>page.evaluate(()=>{window.paintTest();const c=document.querySelector('canvas');return [c.width,c.height]})
  console.log(variant,await paint())
  const image=async name=>page.screenshot({path:'v16-'+name+'.png'})
  await image(variant)
  if(variant!=='before'){
   const click=s=>page.locator(s).click({timeout:3000})
   assert.deepEqual(await paint(),[638,1158])
   await click('[data-panel="roster"]')
   assert.equal(await page.locator('#roster button').count(),10)
   await click('[data-panel="tools"]');await click('#quality')
   await click('[data-quality-choice="ultra"]')
   assert.deepEqual(await paint(),[957,1737])
   await click('#qualityReturn');await click('#centerView')
   for(let i=0;i<11;i++)await paint()
   await image(variant+'-focus')
   await page.reload();assert.deepEqual(await paint(),[957,1737])
   await page.setViewportSize({width:1280,height:720})
   await page.evaluate(()=>window.dispatchEvent(new Event('resize')))
   console.log('desktop',variant,await paint())
   await click('#quality')
   await click('[data-quality-choice="native"]');await click('#qualityReturn')
   await page.reload();await paint()
   if(variant==='after')await image('desktop')
   assert.deepEqual(errors,[])
  }
  await page.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
