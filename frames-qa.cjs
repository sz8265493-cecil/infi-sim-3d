const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const file=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:1276,height:824},offline:true}),errors=[]
 p.setDefaultTimeout(12000)
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack.slice(0,350))})
 await p.goto(file+'?roster=mo1026#its18')
 const {frameLabel,frameFor}=await import('./loadouts18.js')
 const {readArmy,examples}=await import('./army17.js')
 const {d}=await import('./roster-fixtures.mjs')
 const seen=new Set()
 for(const i of [4,2,3]){
  const army=readArmy(examples[i].code,d,{practice:true})
  await p.click('[data-example="'+i+'"]')
  for(const u of army.units){
   const model=frameFor(u)
   if(seen.has(model)||!frameLabel[model])continue
   await p.click('[data-unit="'+u.slot+'"]')
   const name=await p.innerText('.pLens')
   assert(name.includes(frameLabel[model]),name)
   await p.locator('#pScreen').screenshot({path:'v18-'+model+'.png'})
   seen.add(model)
   console.log(i,u.slot,model)
  }
 }
 assert.deepEqual([...seen].sort(),Object.keys(frameLabel).sort())
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
