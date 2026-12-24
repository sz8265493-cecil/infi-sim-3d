const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:process.argv.includes('--cpu')?['--disable-webgl']:['--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage({viewport:{width:1249,height:814},offline:true}),errors=[]
 page.on('pageerror',e=>{console.log(e.stack.slice(0,300));errors.push(e)})
 page.setDefaultTimeout(18000)
 await page.goto(url+'?v=200&unit=131#its18')
 const click=s=>page.locator(s).first().click()
 await page.waitForSelector('#hacViews')
 assert.match(await page.innerText('.pLens'),/诡道/)
 console.log('HAC TAO',await page.innerText('.pLens'),await page.locator('#pScreen canvas').getAttribute('data-renderer'))
 const cpu=process.argv.includes('--cpu')
 for(const [i,n] of ['front','side','back','portrait'].entries()){
  await click('[data-hac="'+i+'"]')
  await page.waitForTimeout(280)
  if(!cpu)await page.locator('#pScreen').screenshot({path:'v20-'+n+'.png'})
 }
 await click('[data-unit="0"]');assert.equal(await page.locator('#hacViews').count(),0)
 await click('[data-unit="3"]');await click('[data-hac="0"]')
 if(!cpu)await page.screenshot({path:'v20-roster.png'})
 await click('[data-example="5"]')
 assert.equal(await page.locator('[data-unit]').count(),15)
 assert.match(await page.innerText('[data-unit="9"]'),/流星/)
 assert.deepEqual(errors,[])
 console.log('PASS · 4 views / roster / CPU='+cpu)
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1})
