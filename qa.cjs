const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const {deployment,armyVersion}=require('./team.js')
const {size,units}=deployment('#classic')
const ordered=units.slice().sort((a,b)=>a.side-b.side||a.slot-b.slot)
const actor=ordered.find(u=>u.side===0&&u.slot===1)
const save=!!process.env.QA_SCREENSHOTS||process.argv[2]==='preview'
const file=name=>'v10-'+name+'.png'
const url=pathToFileURL(process.env.QA_INDEX||__dirname+'/index.html').href
;(async()=>{let b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{let p=await b.newPage({viewport:{width:1366,height:820}});const assert=require('node:assert/strict'),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
console.log('WebGL2',await p.evaluate(()=>!!document.createElement('canvas').getContext('webgl2')))
if(process.argv[2]==='probe')return
await p.goto(url+'#classic');p.setDefaultTimeout(38000)
const snap=async name=>{await p.waitForTimeout(1100);if(save)await p.screenshot({path:file(name)})}
const key=k=>p.keyboard.press(k), bottom=()=>p.locator('#bottom').innerText()
await p.waitForSelector('body[data-models=ready]')
assert.equal(await p.getAttribute('body','data-squad'),String(size))
await snap('command')
const pin=()=>p.locator('.badge.on').boundingBox()
let origin=await pin()
await p.keyboard.down('Shift')
await p.mouse.move(550,390);await p.mouse.down();await p.mouse.move(658,465,{steps:4});await p.mouse.up()
await p.waitForFunction(o=>{const r=document.querySelector('.badge.on').getBoundingClientRect();return r.x>o.x+75&&r.y>o.y+48},origin)
let shifted=await pin()
assert.ok(shifted.x>origin.x+75&&shifted.y>origin.y+48)
await p.mouse.click(840,410);await p.keyboard.up('Shift')
await p.waitForFunction(x=>document.querySelector('.badge.on').getBoundingClientRect().x<x-90,shifted.x)
assert.ok((await pin()).x<shifted.x-90)
await key('Home');await p.waitForFunction(x=>Math.abs(document.querySelector('.badge.on').getBoundingClientRect().x-x)<5,origin.x)
assert.ok(Math.abs((await pin()).x-origin.x)<5)
await p.mouse.move(630,420);await p.mouse.down();await p.mouse.move(735,420);await p.mouse.up()
await p.mouse.wheel(0,-240);await p.waitForFunction(x=>Math.abs(document.querySelector('.badge.on').getBoundingClientRect().x-x)>35,origin.x)
assert.ok(Math.abs((await pin()).x-origin.x)>35)
await key('Home');await p.waitForTimeout(1200)
assert.match(await bottom(),/命令池/)
console.log('Shift drag, click, reset, orbit, zoom passed')

await p.click('#inspect')
await snap('armory')
assert.equal(await p.locator('#slots button').count(),units.length)
const pictures=[]
for(const [i,u] of ordered.entries()){
 await p.locator('#slots button').nth(i).click()
 const id=await p.textContent('#identity'),specs=await p.textContent('#specs')
 assert.ok(id.includes(u.name)&&id.includes(u.roman),id)
 assert.ok(specs.includes(u.gun)&&specs.includes(u.points+' PT')&&specs.includes(u.swc+' SWC'),specs)
 const clip={x:350,y:83,width:666,height:620}
 if(save||!i){
   await p.waitForTimeout(320)
   pictures.push(await p.screenshot({clip,...(save?{path:file('unit'+i)}:{})}))
 }
}
const originalStatus=await p.textContent('#status')
assert.ok(originalStatus.includes(armyVersion),originalStatus)
if(save){
const strip=await b.newPage({viewport:{width:1600,height:624}})
const roles=ordered.filter(u=>!u.side).map(u=>[u.name,u.roman,u.gun])
await strip.setContent('<style>body{background:#152a38;color:#fff;font-family:system-ui;margin:0}header{background:#10202b;font: bold 17px monospace;letter-spacing:3px;padding:20px 30px;color:#f5ba55}article{display:inline-block;box-sizing:border-box;vertical-align:top;width:400px;overflow:hidden;text-align:center}img{height:446px;display:block;margin-left:-40px}strong{font-size:24px}p{color:#88d2db;font: bold 15px monospace;letter-spacing:2px}</style><header>YU JING　 /　 玉京　　04　 ·　 S2　　25 × 40 mm</header>'+roles.map(([name,en,gun],i)=>'<article><img src="data:image/png;base64,'+pictures[i].toString('base64')+'"><strong>'+name+'　'+en+'</strong><p>'+gun+'</p></article>').join(''))
await strip.screenshot({path:file('Yu-Jing')});await strip.close()
}
if(process.argv[2]==='preview')return
await p.mouse.move(680,410);await p.mouse.down();await p.mouse.move(905,410);await p.mouse.up()
await snap('rear')
if(!await p.locator('#modelFiles').evaluate(e=>e.open))await p.click('#modelFiles summary')
await p.locator('#upload').setInputFiles([{name:'fixture.obj',mimeType:'text/plain',buffer:Buffer.from('v 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nvt 1 0\nvt 0 1\nf 1/1 2/2 3/3\n')},{name:'texture.png',mimeType:'image/png',buffer:pictures[0]}])
await p.waitForFunction(()=>document.querySelector('#status').innerText.includes('本机 OBJ'))
await p.click('#rotateModel');await p.click('#clearModel')
assert.equal(await p.textContent('#status'),originalStatus)
await key('Escape')
console.log(units.length,'slots and OBJ texture passed')
await p.click('#help');await p.getByText('返回战场',{exact:true}).click()
await key('2');await key('Space');await snap('field')
await p.keyboard.down('w');await p.waitForFunction(m=>parseFloat(document.querySelector("#move")?.textContent)<m,actor.move);await p.waitForTimeout(300);await p.keyboard.up('w')
await key('f');await snap('aim');assert.match(await bottom(),/开火/)
await key('Enter')
const phase=step=>p.waitForFunction(step=>document.querySelector('#movie').dataset.step===step,step,{timeout:150000})
await phase('action')
await phase('reaction')
await key('Space');if(save)await p.screenshot({path:file('reaction')})
await p.click('#speedFilm');await key('Space')
await phase('roll')
await p.waitForSelector('#movie',{state:'hidden',timeout:150000})
assert.match(await bottom(),/命令池/)
await p.click('#journal');assert.ok((await p.locator('#modal').innerText()).includes(actor.name))
await p.click('[data-replay="0"]');await phase('action');await key('Enter')
await p.getByText('返回战场',{exact:true}).click()
console.log('field & aim passed')
await p.setViewportSize({width:960,height:620})
let redSeen=0
for(let i=0;i<5;i++){
await p.getByText('结束回合',{exact:true}).click()
for(let j=0;j<2*size;j++){
 await p.waitForFunction(()=>!document.querySelector('#movie').hidden||document.querySelector('#modal').open||document.querySelector('#score').innerText.includes('我方行动'),null,{timeout:90000})
 if(await p.locator('#movie').isHidden())break
 if(!redSeen){await snap('enemy');console.log('AI animation',await p.textContent('#beats'))}
 redSeen++
 await key('Enter')
}
console.log(await p.locator('#score').innerText())
if(await p.locator('#modal').isVisible())break
}
const report=await p.locator('#modal').innerText()
console.log(report)
const scores=await p.locator('#score b').evaluateAll(list=>list.map(e=>e.textContent.match(/\d+$/)[0]))
assert.ok(report.includes(scores.map(Number).join(' ∶ ')),report)
await p.getByText('再次部署').click()
await p.waitForSelector('#bottom button')
assert.match(await bottom(),/命令池/)
await p.setViewportSize({width:1366,height:820})
await p.click('#drill');await p.click('#switchScene')
await p.waitForFunction(()=>document.querySelector('#drill').innerText==='标准部署')
await key('Space');await snap('drill');await key('c');await phase('action');await p.waitForTimeout(260);if(save)await p.screenshot({path:file('contact')});await key('Enter')
await p.click('#journal');assert.match(await p.locator('#modal').innerText(),/近战/)
await snap('order-log')
assert.deepEqual(errors,[]);console.log('rounds, result & restart passed')
}finally{await b.close()}})()
