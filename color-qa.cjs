// Exercise the shipped offline page. Only advance its clock and observe canvas
// operations. Read the deployment and nominal bursts for independent checks.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {deployment}=require('./team.js')
const {WEAPONS}=require('./legacy.js')
const url=pathToFileURL(process.env.QA_INDEX||path.join(__dirname,'index.html')).href
const {units}=deployment('#classic')
const profiles=units.slice().sort((a,b)=>b.name.length-a.name.length)
const scout=units.find(u=>u.side===0&&u.slot===1)
const sentry=units.find(u=>u.side===1&&u.slot===0)

function observeCanvas(){
  let frame,time=0,centers=[],last=''
  window.requestAnimationFrame=fn=>{frame=fn;return 1}
  const ctx=CanvasRenderingContext2D.prototype
  const clear=ctx.clearRect,write=ctx.fillText
  ctx.clearRect=function(...args){
    if(this.canvas.id==='tray')centers=[]
    return clear.apply(this,args)
  }
  ctx.fillText=function(text,x,y,...args){
    if(this.canvas.id==='tray'&&this.font.includes('900 20px')){
      const point=this.getTransform().transformPoint(new DOMPoint(x,y))
      centers.push({value:Number(text),x:point.x,y:point.y})
    }
    return write.call(this,text,x,y,...args)
  }
  window.advance=(frames,ms)=>{
    for(let i=0;i<frames;i++)frame(time+=ms)
    const movie=document.querySelector('#movie'),tray=document.querySelector('#tray')
    const step=movie.hidden?'':movie.dataset.step
    if(!movie.matches('[data-step="roll"][data-landed="true"],[data-step="save"][data-landed="true"]')||!step){
      last=''
      return {step}
    }
    const part=Number(movie.dataset.part),id=step+':'+part
    if(last===id)return {step}
    last=id
    const pair=movie.dataset.pair.split('|')
    const label=tray.getAttribute('aria-label'),rect=tray.getBoundingClientRect()
    const width=tray.width,height=tray.height,scale=width/rect.width
    const pixels=tray.getContext('2d').getImageData(0,0,width,height).data
    const dice=centers.map(({x,y,value},i)=>{
      // Sample a ring around the inset number. Ignore dark edges, neutral
      // highlights, glyphs and status text. Never use CSS or the fill style
      // of the draw call to infer the team's color.
      const nearest=Math.min(...centers.map((c,j)=>i===j?Infinity:Math.hypot(c.x-x,c.y-y)))
      const radius=Math.min(30*scale,nearest*.4)
      let red=0,blue=0,samples=0
      for(let py=Math.floor(y-radius);py<=y+radius;py++){
        for(let px=Math.floor(x-radius);px<=x+radius;px++){
          const d=Math.hypot(px-x,py-y)
          if(d<radius*.56||d>radius||px<0||py<0||px>=width||py>=height)continue
          samples++
          const k=4*(py*width+px),r=pixels[k],g=pixels[k+1],b=pixels[k+2]
          if(pixels[k+3]<180)continue
          if(b-r>45&&b>=g-22)blue++
          if(r-b>45&&r-g>(r-b)*.45)red++
        }
      }
      const screenX=rect.left+x/scale,screenY=rect.top+y*rect.height/height
      return {value,x:Math.round(screenX),y:Math.round(screenY),
        half:screenX<innerWidth/2?'blue':'red',red,blue,samples}
    })
    return {step,part,id,label,dice,pair}
  }
}

function groups(label){
  return label.split(' / ').map(part=>{
    const match=part.match(/^(.+?)\s+\[([0-9 ]+)\]$/)
    assert.ok(match,'Invalid tray label '+part)
    const title=match[1],values=match[2].split(' ').map(Number)
    const profile=profiles.find(u=>title.startsWith(u.name+' ')),owner=profile?.name
    assert.ok(owner,'Missing owner '+part)
    assert.ok(values.every(v=>Number.isInteger(v)&&v>=1&&v<=20),part)
    return {title,owner,values,profile,side:profile.side?'red':'blue'}
  })
}

function verify(sample,active){
  const {step,label,dice,pair}=sample
  const entries=groups(label)
  if(step==='roll'){
    const actors=entries.filter(g=>g.title.includes('主动'))
    assert.ok(entries.length===1||entries.length===2,label)
    // Only the pair contesting this particular line of fire rolls together.
    // Another observer can make an independent check with one die.
    if(entries.length===2){
      assert.equal(actors.length,1,label)
      assert.equal(actors[0].side,active,label)
    }
    for(const g of entries){
      const main=g===actors[0]
      assert.ok(main?g.side===active:g.side!==active&&g.title.includes('ARO'),label)
      const burst=main&&g.title.includes('BS')?WEAPONS[g.profile.key].b:1
      assert.equal(g.values.length,burst,label)
    }
    if(active==='blue')assert.deepEqual(entries.map(g=>g.owner),[scout.name,sentry.name])
  }else{
    assert.equal(entries.length,1,label)
    assert.match(entries[0].title,/ 防 /)
    assert.ok(entries[0].values.length<=8,label)
  }
  for(const g of entries)assert.equal(g.owner,pair[g.side==='blue'?0:1],label)
  for(const side of ['blue','red']){
    const expected=entries.filter(g=>g.side===side).flatMap(g=>g.values)
    const visible=dice.filter(d=>d.half===side).sort((a,b)=>Math.abs(a.y-b.y)>5?a.y-b.y:a.x-b.x)
    assert.deepEqual(visible.map(d=>d.value),expected,side+' half of '+label)
    for(const die of visible){
      const count=die[side],other=die[side==='blue'?'red':'blue']
      assert.ok(die.samples>60&&count>=die.samples*.12&&count>other*4,
        side+' die color mismatch '+JSON.stringify(die)+' in '+label)
    }
  }
  console.log(active,sample.id,label,dice.map(d=>d.half+' '+d.value+' @'+d.x+' ('+d.blue+'B '+d.red+'R)').join(', '))
}

async function contest(browser,active){
  const p=await browser.newPage({viewport:{width:1280,height:760},deviceScaleFactor:1})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  try{
    await p.addInitScript(observeCanvas)
    await p.goto(url+(active==='blue'?'#peek':'#classic'))
    assert.equal(await p.getAttribute('body','data-squad'),'4')
    const step=(frames=1,ms=160)=>p.evaluate(([n,dt])=>window.advance(n,dt),[frames,ms])
    const press=k=>p.keyboard.press(k)
    await step(2,50)
    if(active==='blue'){
      await press('Space')
      await p.keyboard.down('d');await step(Math.min(11,Math.floor(scout.move/.46)),50);await p.keyboard.up('d')
      await press('f');await step(1,50);await press('Space');await step(1,50)
      await press('r');await step(9,50);await press('Enter')
    }else{
      await p.evaluate(()=>{
        const end=[...document.querySelectorAll('#bottom button')].find(b=>b.textContent.includes('结束回合'))
        end.click()
      })
    }
    let roll=null,finished=false
    const seen=new Map(),serial={roll:0,save:0},shown=[]
    for(let i=0;i<360;i++){
      const s=await step()
      if(!roll){
        // Ignore previous AI movement orders with only reactive checks.
        if(s.step!=='roll'||!s.label)continue
        const entries=groups(s.label)
        if(entries.length!==2||!entries.some(g=>g.side===active&&g.title.includes('主动')&&g.title.includes('BS')))continue
        roll=s
        if(process.env.QA_SCREENSHOTS)await p.screenshot({path:path.join(__dirname,'v10-'+active+'-contest.png')})
      }
      if(s.step==='outcome'){finished=true;break}
      if(!s.label||seen.has(s.id))continue
      assert.equal(s.part,++serial[s.step],s.label)
      seen.set(s.id,s.label)
      verify(s,active)
      if(s.step==='save'){
        const {owner,values}=groups(s.label)[0]
        shown.push(owner+' 保['+values.join(' ')+']')
      }
    }
    assert.ok(roll&&finished,active+' contest did not finish')
    // Read the full latest record, not the shortened reaction toast. A unit
    // may save twice with the very same result, so preserve multiplicity.
    const record=await p.evaluate(()=>{
      document.querySelector('#journal').click()
      return document.querySelector('#modal p')?.textContent||''
    })
    assert.ok(record.includes(active==='blue'?'蓝方主动':'红方主动'),record)
    const saves=[...record.matchAll(/ 保\[[0-9 ]+\]/g)].map(m=>{
      const owner=profiles.find(u=>record.slice(0,m.index).endsWith(u.name))
      assert.ok(owner,'Unrecognized save owner '+record)
      return owner.name+m[0]
    })
    assert.deepEqual(shown.sort(),saves.sort(),record)
    assert.deepEqual(errors,[])
  }finally{await p.close()}
}

;(async()=>{
  const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  try{
    await contest(b,'blue')
    await contest(b,'red')
    console.log('PASS: landed D20 values, counts, positions and faction colors')
  }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
