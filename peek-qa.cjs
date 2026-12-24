// The real offline HTML, real Chrome and real Web Crypto. Control only frame timing.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {deployment}=require('./team.js')
const {WEAPONS}=require('./legacy.js')
const {units}=deployment('#peek')
const blue=units.find(u=>!u.side&&u.slot===1),red=units.find(u=>u.side===1&&u.slot===0)
const burst=WEAPONS[blue.key].b
const steps=Math.min(11,Math.floor(blue.move/.46)),distance=steps*.23
const half=distance.toFixed(2),full=(distance*2).toFixed(2)
;(async()=>{
 const dir=process.argv[2]
 if(dir){fs.mkdirSync(dir,{recursive:true});assert.equal(fs.readdirSync(dir).length,0)}
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
    const rand=crypto.getRandomValues.bind(crypto)
    window.throws=[]
    crypto.getRandomValues=a=>{rand(a);throws.push(...Array.from(a).filter(x=>x<240).map(x=>x%20+1));return a}
    let cb,t=0
    window.requestAnimationFrame=fn=>{cb=fn;return 1}
    window.advance=ms=>{
      cb(t+=ms)
      const m=document.getElementById('movie')
      return m.hidden?'':m.dataset.step+' '+document.getElementById('headline').textContent
    }
  })
  const url=pathToFileURL(process.env.QA_INDEX||__dirname+'/index.html').href+'#peek'
  const step=(ms=50)=>p.evaluate(ms=>advance(ms),ms),key=k=>p.keyboard.press(k)
  const snap=name=>process.env.QA_SCREENSHOTS?p.screenshot({path:'v10-'+name+'.png'}):null
  const read=id=>p.evaluate(id=>document.getElementById(id)?.innerText||'',id)
  const draws=()=>p.evaluate(()=>throws)
  let file=0
  const record=async (n=1)=>{
    if(!dir)return
    const buffer=await p.screenshot({type:'jpeg',quality:92})
    while(n--)fs.writeFileSync(dir+'/'+String(file++).padStart(4,'0')+'.jpg',buffer)
  }
  const walk=async (k,show=false)=>{
    await p.keyboard.down(k)
    for(let i=0;i<steps;i++){await step();if(show)await record()}
    await p.keyboard.up(k)
  }
  const reset=async()=>{
    await p.goto(url);await step()
    const status=await read('bottom')
    assert.ok(status.includes(blue.name)&&status.includes(blue.gun),status)
    await key('Space')
    for(let i=0;i<10;i++)await step()
    assert.equal(parseFloat(await read('move')),blue.move)
    assert.match(await read('danger'),/0 人反应/)
  }
  await reset()
  await record(16);await walk('d',true);await key('f');await step()
  console.log('aim',await read('bottom'))
  assert.ok((await read('muzzle')).includes(half+' / '+half))
  const aim=await read('bottom')
  const shot=aim.match(/主动 B(\d+) ≤(\d+).*还击 B1 ≤(\d+)/s)
  assert.ok(shot&&aim.includes(red.name),aim)
  assert.equal(Number(shot[1]),burst)
  assert.ok(Number(shot[2])>0&&Number(shot[3])>0,aim)
  await snap('peek-aim');await record(28)
  await key('Space');await step()
  await record(17)
  await key('r')
  for(let i=0;i<9;i++)await step()
  const marked=await read('held')
  console.log(marked,await read('move'),await read('reactions'))
  assert.ok(marked.includes(half)&&marked.includes(full),marked)
  assert.match(await read('reactions'),/沿途射界/)
  assert.equal(parseFloat(await read('move')),Number((blue.move-distance*2).toFixed(1)))
  assert.equal(await p.evaluate(()=>document.getElementById('retrace').disabled),true)
  assert.deepEqual(await draws(),[])
  await snap('peek-return');await record(27)
  await key('Enter')
  const rolls=await draws()
  assert(rolls.length>=burst+1)
  const stages=[]
  let shown=''
  for(let i=0;i<530;i++){
    const line=await step(dir?50:170)
    if(!line)break
    const k=line.split(' ')[0]
    if(!shown&&k==='roll')shown=await p.evaluate(()=>document.querySelector('#movie').dataset.landed==='true'?document.querySelector('#tray').getAttribute('aria-label'):'')
    if(stages.at(-1)!==k){console.log(file,line);stages.push(k)}
    await record()
  }
  assert.deepEqual(stages.filter(k=>k!=='save'),['move','action','reaction','return','roll','outcome'])
  assert.equal(stages.includes('save'),rolls.length>burst+1)
  assert.ok(shown.includes(blue.name+' 主动 B'+burst+' BS ≤'+shot[2])&&shown.includes(red.name+' ARO B1 BS ≤'+shot[3]),shown)
  const displayed=[...shown.matchAll(/\[([\d ]+)\]/g)].flatMap(m=>m[1].split(' ').map(Number))
  assert.deepEqual(displayed,rolls.slice(0,burst+1))
  assert.deepEqual(await draws(),rolls)
  await p.evaluate(()=>document.getElementById('journal').click())
  const log=await read('modal')
  console.log(log)
  assert.ok(log.includes('蓝方主动')&&log.includes(blue.name)&&log.includes('B'+burst)&&log.includes(red.name+' B1'),log)
  const route='开火 '+half+'″ ／ 全程 '+full+'″'
  assert.ok(log.includes(route),log)
  assert.match(log,/沿途射界/)
  await snap('peek-log');await record(43)
  console.log('frames',file)
  await p.goto('about:blank')
  await reset();await walk('d');await walk('a');await key('f');await step()
  const initial=await read('muzzle')
  assert.ok(initial.includes(full),initial)
  await key('q');await step();const adjusted=await read('muzzle')
  assert.notEqual(initial,adjusted)
  await key('e');await step();assert.equal(initial,await read('muzzle'))
  const rect=await p.evaluate(()=>{const {x,y,width}=document.getElementById('firingSpan').getBoundingClientRect();return {x,y,width}})
  await p.mouse.click(rect.x+rect.width*.50,rect.y+3);await step()
  assert.ok((await read('muzzle')).includes(half+' / '+full))
  await snap('peek-select')
  assert.deepEqual(await draws(),[])
  await key('Enter');await step();assert((await draws()).length>=burst+1)
  await key('Enter');await step()
  await p.evaluate(()=>document.getElementById('journal').click())
  assert.ok((await read('modal')).includes(route))
  assert.deepEqual(errors,[])
  console.log('PASS mark, retrace, confirm, hidden endpoint, Q/E, timeline, journal and zero pre-rolls')
 }finally{await b.close()}
})()
