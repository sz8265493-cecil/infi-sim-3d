// Real keyboard traversal of all six staircases, both directions. Start each
// independent fixture at the same distance from an entrance. No manual
// position change occurs between key-down and key-up.
const {chromium}=require('playwright-core')
const {buildSync,stop}=require('esbuild')
const assert=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url')
const file=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
const dir=fs.mkdtempSync(require('node:os').tmpdir()+'/infi-stairs-')
const hook=`
let fixture,sign,beginning
window.setWalk=({index,dir,key})=>{
 fixture=walls.stairs[index]
 sign=dir
 const s=fixture
 mode='map';enemy=false;orders=10;end='';report=null;keys={};active=blueTeam[0]
 for(const u of troops)if(u!==active){u.hp=0;u.state='dead';u.hidden=true}
 const start=sign>0?s.foot:s.top
 const axis=Math.atan2(-sign*s.cs,-sign*s.sn)
 const keyAxis={w:-Math.PI/2,a:-Math.PI,d:0,s:Math.PI/2}[key]
 Object.assign(active,{x:start.x+sign*.54*s.sn,y:start.y+sign*.54*s.cs,z:start.z,wall:null,
  facing:(axis-keyAxis)*180/Math.PI-90})
 beginning=clock
 paint()
 return {name:s.name,height:s.height}
}
window.walkRead=()=>{
 const s=fixture,u=active
 return {t:(s.foot.x-u.x)*s.sn+(s.foot.y-u.y)*s.cs,z:u.z,
   side:(u.x-s.foot.x)*s.cs-(u.y-s.foot.y)*s.sn,moved,left,split:aro.split,mode,
   tilt:u.base.quaternion.angleTo(new T.Quaternion()),
   base:u.base.position.y,hips:u.root.position.y,
   controls:Object.keys(keys).filter(k=>keys[k])}
}
window.walkAdvance=n=>{
 let out=[]
 for(let j=0;j<n;j++){
   window.tick((clock+.030)*1000)
   let p=walkRead()
   out.push(p)
   if(sign>0?p.t>=fixture.h+R+.01:p.t<=-R-.01)break
 }
 return out
}
window.lookAtStairs=(side)=>{
 const u=active,s=fixture,along=side?-.4:3.3,sweep=side?3.8:1.65
 cam.position.set(u.x+along*s.sn+sweep*s.cs,u.z+2.14,u.y+along*s.cs-sweep*s.sn)
 cam.lookAt(u.x,u.z+.78,u.y);cam.fov=49;cam.updateProjectionMatrix()
 renderer.render(scene,cam)
}
`
const source=file('game.js').replaceAll('requestAnimationFrame(frame)','window.tick=frame')
  .replaceAll('renderer.render(scene,cam)','void 0')+hook
const js=buildSync({stdin:{contents:source,resolveDir:__dirname},bundle:true,minify:true,write:false}).outputFiles[0].text
stop()
const tmp=path.join(dir,'walk.html')
fs.writeFileSync(tmp,file('shell.html').replace('/* team-style */','body > div{display:none!important}')
 .replace('/* bundle */',()=>js.replaceAll('</script','<\\/script')))
async function run(){
 console.log('Stair keyboard tests',dir)
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
   const page=await browser.newPage({viewport:{width:1024,height:640}})
   const faults=[]
   page.on('pageerror',e=>{faults.push(e.message);console.error(e.message)})
   await page.goto(pathToFileURL(tmp).href+'#standard')
   await page.waitForFunction(()=>!!window.walkRead)
   const photo=async(n,side)=>{
     await page.evaluate(side=>window.lookAtStairs(side),side)
     await page.screenshot({path:path.join(dir,n+'.png')})
   }
   let runs=0,worst=0
   for(const index of [0,1,2,3,4,5])for(const dir of [1,-1])for(const key of ['w','a','s','d']){
     const spec={index,dir,key}
     const {height}=await page.evaluate(a=>window.setWalk(a),spec)
     await page.keyboard.press('Space')
     await page.keyboard.press('g')
     await page.keyboard.down(key)
     let steps=await page.evaluate(()=>window.walkAdvance(11))
     if(key==='w'&&dir===1&&[0,1,3].includes(index)){
       await photo(index+'-side',true)
       await photo(index+'-stair',false)
     }
     steps.push(...await page.evaluate(()=>window.walkAdvance(60)))
     await page.keyboard.up(key)
     const p=steps.at(-1)
     assert(Math.abs(p.z-(dir===1?height:0))<.001,JSON.stringify({spec,p}))
     assert(Math.abs(p.split-6)<.001)
     const want=2*Math.hypot(1.14,height/2)+1.16+.54+.54+(dir===1?p.t-3.98:-p.t)
     worst=Math.max(worst,Math.abs(p.moved-want))
     assert(Math.abs(p.moved-want)<.004,JSON.stringify({spec,p,want}))
     assert(steps.every((q,i)=>Math.abs(q.side)<1e-5&&q.mode==='field'&&q.controls.includes('Key'+key.toUpperCase())&&
       (!i||dir*(q.z-steps[i-1].z)>=-1e-5)))
     assert(steps.some(q=>q.tilt>.1))
     assert(p.tilt<.005)
     if(key==='w'&&dir===1&&[0,1,3].includes(index))await photo(index+'-roof',true)
     runs++
   }
   assert.deepEqual(faults,[])
   console.log({runs,worstDistanceError:worst})
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
