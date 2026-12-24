// Offline Chrome against the shipped page. Drive the visual timeline by hand.
// The RNG, audio clock, AudioBufferSourceNodes and stereo panners remain native.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const {deployment}=require('./team.js')
const {WEAPONS}=require('./legacy.js')
const drill=deployment('#drill')
const shooter=drill.units.find(u=>!u.side&&u.slot===1)
const burst=WEAPONS[shooter.key].b
const url=pathToFileURL(process.env.QA_INDEX||path.join(__dirname,'index.html')).href

function observe(){
 let frame,time=0
 window.requestAnimationFrame=cb=>{frame=cb;return 1}
 window.step=n=>{for(let i=0;i<n;i++)frame(time+=100)}
 const original=crypto.getRandomValues.bind(crypto)
 window.draws=[]
 crypto.getRandomValues=a=>{original(a);draws.push(...Array.from(a).filter(x=>x<240).map(x=>1+x%20));return a}

 const ctx=CanvasRenderingContext2D.prototype
 const write=ctx.fillText,clear=ctx.clearRect
 ctx.clearRect=function(...args){
   if(this.canvas.id==='tray')window.faces=[]
   return clear.apply(this,args)
 }
 ctx.fillText=function(text,x,y,...args){
   if(this.canvas.id==='tray'&&this.font.includes('900 20px')){
     const m=this.getTransform(),pixel=m.transformPoint(new DOMPoint(x,y)),rect=this.canvas.getBoundingClientRect()
     const left=rect.left+pixel.x*rect.width/this.canvas.width,top=rect.top+pixel.y*rect.height/this.canvas.height
     const visible=left>=8&&left<=innerWidth-8&&top>=8&&top<=innerHeight-8
     const readable=Math.abs(m.b)+Math.abs(m.c)<.03&&m.a>0&&Math.abs(m.a/m.d-1)<.03
     window.faces.push(visible&&readable?Number(text):-1)
   }
   return write.call(this,text,x,y,...args)
 }

 const links=new WeakMap(),voices=new WeakMap()
 const connect=AudioNode.prototype.connect,prototype=AudioBufferSourceNode.prototype
 const start=prototype.start,stop=prototype.stop
 window.notes=[]
 window.channels={}
 AudioNode.prototype.connect=function(to,...args){
   links.set(this,to)
   return connect.call(this,to,...args)
 }
 prototype.start=function(when=0,...args){
   const gain=links.get(this),pan=links.get(gain),ac=this.context
   const movie=document.getElementById('movie')
   const side=pan.pan.value<0?'blue':'red'
   // Tap the live stereo signal *after* panning, with no path back to output.
   if(!channels[side]?.length){
     const split=ac.createChannelSplitter(2)
     connect.call(pan,split)
     const meters=[0,1].map(i=>{
       const m=ac.createAnalyser()
       m.fftSize=32768
       connect.call(split,m,i)
       return m
     })
     channels[side]??=[]
     const sample=()=>{
       const peaks=meters.map(m=>{
         const data=new Float32Array(m.fftSize)
         m.getFloatTimeDomainData(data)
         let peak=0
         for(const x of data)peak=Math.max(peak,Math.abs(x))
         return peak
       })
       if(peaks.every(v=>v>0)){
         if(!channels[side].length || Math.max(...peaks)>Math.max(...channels[side]))channels[side]=peaks
       }
       else if(ac.currentTime<when+.62)setTimeout(sample,30)
     }
     setTimeout(sample,45)
   }
   const note={side,part:movie.dataset.step+':'+movie.dataset.part,pan:pan.pan.value,
     active:ac.state,gain:gain.gain.value,routed:links.get(pan)===ac.destination,
     duration:this.buffer.duration,peak:this.buffer.getChannelData(0).reduce((m,v)=>Math.max(m,Math.abs(v)),0)}
   voices.set(this,note)
   const result=start.call(this,when,...args)
   notes.push(note)
   return result
 }
 prototype.stop=function(...args){
   if(voices.has(this))voices.get(this).stopped=true
   return stop.apply(this,args)
 }
}
const parse=label=>[...label.matchAll(/\[([\d ]+)\]/g)].flatMap(m=>m[1].split(' ').map(Number))
const asc=(a,b)=>a-b

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:1280,height:760}})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(observe)
  const run=n=>p.evaluate(n=>{
    step(n)
    const get=id=>document.getElementById(id),m=get('movie')
    return {
     stage:m.hidden?'':m.dataset.step,part:Number(m.dataset.part),pair:m.dataset.pair,
     landed:!m.hidden&&m.dataset.landed==='true',pause:m.dataset.paused,
     title:get('headline').textContent,tray:get('tray').getAttribute('aria-label'),
     faces:window.faces||[],numbers:draws.slice(),buttons:get('bottom').textContent,
     bar:get('playhead').style.transform,roster:get('roster').textContent,
     audio:notes.length,sound:get('soundFilm').textContent,
     result:m.dataset.step==='outcome'?[...get('beats').children].map(el=>({
       name:el.querySelector('span').textContent,line:el.querySelector('small').textContent
     })):null
    }
  },n)
  const key=k=>p.keyboard.press(k)
  const click=selector=>p.evaluate(s=>document.querySelector(s).click(),selector)
  const snap=async filename=>{if(process.env.QA_SCREENSHOTS)await p.screenshot({path:'v10-'+filename+'.png'})}
  let load=0
  async function start(route,action){
   await p.goto(url+'?run='+(++load)+route)
   assert.equal(await p.getAttribute('body','data-squad'),String(deployment(route).size))
   await run(2);await key('Space')
   if(action==='shot'){await key('f');await key('Enter')}
   else await key(action)
   return run(1)
  }

  async function watch(r,replay=false){
    const seen=new Set(),landed=new Map(),stats={roll:0,save:0}
    const audioStart=r.audio
    let prev='',n=0,paused=false,result
    for(let i=0;r.stage&&i<500;i++,r=await run(1)){
      const id=r.stage+':'+r.part,tag=id+r.title
      if(tag!==prev){prev=tag;n=0;seen.add(r.stage);if(!replay)console.log(id,r.title)}
      n++
      if(!replay){
        if(n===5&&r.stage==='action')await snap('volley')
        if(n===5&&r.stage==='reaction'&&r.title.includes('还击'))await snap('return-'+r.title.slice(0,2))
        if(n===5&&r.stage==='reaction'&&r.title.includes('闪避'))await snap('evade')
        if(n===5&&r.stage==='roll'&&r.part===1)await snap('toss')
        if(n===12&&r.stage==='outcome')await snap('impact')
        if(!paused&&r.audio>audioStart){
          // Let a scheduled contact actually start on the real audio clock.
          await p.waitForFunction(()=>channels[notes[0].side]?.length===2,null,{polling:20,timeout:4000})
          await key('Space')
          const frozen=await run(6)
          assert.equal(frozen.pause,'true')
          assert.equal(frozen.bar,r.bar)
          assert.equal(frozen.audio,r.audio)
          await key('Space')
          assert.equal((await run(0)).audio,r.audio)
          paused=true
        }
      }
      if(r.result&&!result){
        result=r.result
        for(const {name,line} of result){
          const u=drill.units.find(u=>u.name===name)
          assert.ok(u&&line.startsWith(u.stat+' '+u.max+' → '),name+' '+line)
        }
      }
      if(!r.landed||landed.has(id))continue
      assert.equal(r.part,++stats[r.stage],id)
      const groups=r.tray.split(' / ')
      assert.equal(groups.length,r.title.includes('对抗')?2:1,r.tray)
      assert.deepEqual(r.faces,parse(r.tray),id+' '+r.tray)
      assert.ok(r.faces.length>0&&r.faces.every(v=>v>=1&&v<=20))
      const expected=groups.flatMap(g=>Array(3).fill(g.startsWith(r.pair.split('|')[0]+' ')?'blue':'red'))
      landed.set(id,{id,tray:r.tray,expected})
      if(!replay){
        console.log(id,r.tray)
        await snap((r.stage==='roll'?'dice':'saves')+(r.part===1?'':'-'+r.part))
      }
    }
    assert.equal(r.stage,'','film did not finish')
    assert.ok(['action','reaction','roll','outcome'].every(k=>seen.has(k)))
    assert.ok(stats.roll>1,'expected the drill to include independent reactions')
    const notes=await p.evaluate(start=>window.notes.slice(start),audioStart)
    for(const {id,expected} of landed.values()){
      const heard=notes.filter(note=>note.part===id)
      assert.deepEqual(heard.map(n=>n.side),expected,id+' audio')
      for(let k=0;k<heard.length;k+=3){
        const [first,next,last]=heard.slice(k,k+3)
        assert.ok(first.peak>next.peak&&next.peak>last.peak&&last.peak>0,id+' decay')
      }
    }
    assert.equal(notes.length,[...landed.values()].reduce((sum,s)=>sum+s.expected.length,0))
    for(const n of notes){
      assert.equal(n.active,'running')
      assert.ok(n.routed&&n.gain>0&&n.duration<=.45&&n.peak<=.48)
      assert.ok(Math.abs(n.pan-(n.side==='blue'?-.3:.3))<.001)
    }
    assert.ok(result?.length>=2)
    return {result,final:r,parts:[...landed.values()],audio:notes.map(({part,side,peak})=>[part,side,peak])}
  }
  const unique=new Set()
  for(let test=0;test<3;test++){
   const r=await start('#drill','shot')
   const draws=r.numbers
   assert.equal(r.stage,'action')
   assert.ok(draws.length>=burst+1)
   unique.add(draws.join())
   console.log('Web Crypto',draws.join(' '))
   if(test>0){await key('Enter');continue}
   assert.equal(r.sound,'音效 开')
   await click('#speedFilm');assert.equal(await p.textContent('#speedFilm'),'2×')
   await click('#speedFilm');assert.equal(await p.textContent('#speedFilm'),'0.5×')
   await click('#speedFilm')
   const first=await watch(r)
   assert.match(first.final.buttons,/命令池/)
   const attacker=first.parts[0].tray.split(' / ').find(g=>g.includes('主动'))
   assert.ok(attacker?.startsWith(shooter.name+' '),first.parts[0].tray)
   assert.equal(parse(attacker).length,burst,attacker)
   assert.deepEqual(first.parts.flatMap(s=>parse(s.tray)).sort(asc),draws.slice().sort(asc))
   const stereo=await p.evaluate(()=>channels)
   for(const [side,i] of [['blue',0],['red',1]]){
     const peaks=stereo[side]
     assert.ok(peaks?.length===2&&peaks[i]>1.3*peaks[1-i]&&peaks[1-i]>0,JSON.stringify(stereo))
   }
   console.log('Native Chrome stereo peaks',stereo)
   await click('#journal')
   const log=await p.textContent('#modal')
   assert.ok(log.includes(shooter.name)&&log.includes('B'+burst),log)
   await click('[data-replay="0"]')
   const replay=await watch(await run(1),true)
   assert.deepEqual(replay.parts,first.parts)
   assert.deepEqual(replay.result,first.result)
   assert.deepEqual(replay.audio,first.audio)
   assert.equal(log,await p.textContent('#modal'))
   for(const k of ['numbers','roster','buttons'])assert.deepEqual(replay.final[k],first.final[k],k)
   console.log('Replay matches each part and all '+first.audio.length+' contacts with no new dice, orders, health or log changes')

   await click('[data-replay="0"]')
   await click('#soundFilm')
   let silent=await run(1)
   assert.equal(silent.sound,'音效 关')
   assert.equal(silent.pause,'false')
   for(let i=0;i<120&&!silent.landed;i++)silent=await run(1)
   assert.equal(silent.stage,'roll')
   assert.equal(silent.landed,true)
   assert.equal(silent.audio,replay.final.audio)
   await click('#soundFilm')
   const live=await run(2)
   assert.equal(live.sound,'音效 开')
   assert.equal(live.audio,silent.audio,'muted contacts must not be replayed on unmute')
   await key('Enter')
   assert.equal(await p.evaluate(()=>document.querySelector('#modal').open),true)
   assert.equal((await run(2)).audio,live.audio)
  }
  assert.ok(unique.size>1)
  await p.setViewportSize({width:960,height:620})
  let r=await start('#drill','c');assert.equal(r.stage,'charge')
  r=await run(10);assert.equal(r.stage,'action');await snap('contact')
  for(let i=0;i<130&&!r.landed;i++)r=await run(1)
  assert.equal(r.stage,'roll');assert.deepEqual(r.faces,parse(r.tray));await snap('cc-dice')
  await key('Enter')
  assert.match((await run(2)).buttons,/命令池/)
  r=await start('#standard','x')
  assert.match(r.title,/闪避/)
  await key('Enter')
  assert.equal((await run(1)).stage,'')
  assert.deepEqual(errors,[])
  console.log('PASS: production cinematic parts, dice, replay, sound, charge and dodge')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
