// Run with node aid-cinema-qa.cjs. No rebuilt index or screenshots required.
// Isolate the cinematic replay from the rules: freeze synthetic order reports
// on the real board, then advance the movie's own clock to each checkpoint.
const {buildSync}=require('esbuild')
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')

function observe(){
  // Only the test advances the board. Native Canvas, WebGL and audio remain on.
  window.requestAnimationFrame=()=>1
  window.voices=[]
  const links=new WeakMap(),connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(to,...args){
    links.set(this,to)
    return connect.call(this,to,...args)
  }
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
    const gain=links.get(this),pan=links.get(gain)
    const m=document.getElementById('movie').dataset
    const result=start.apply(this,args)
    voices.push({key:m.step,part:+m.part,pan:pan.pan.value,active:this.context.state,
      routed:links.get(pan)===this.context.destination&&gain.gain.value>0})
    return result
  }
  window.AudioContext=class extends AudioContext{
    constructor(...args){super(...args);window.soundContext=this}
  }
  const write=CanvasRenderingContext2D.prototype.fillText
  CanvasRenderingContext2D.prototype.fillText=function(str,x,y,...args){
    if(this.canvas.id==='tray'){
      if(this.font.includes('900 20px')){
        const m=this.getTransform(),p=m.transformPoint(new DOMPoint(x,y))
        window.faces.push({value:Number(str),x:p.x,y:p.y,upright:Math.abs(m.b)+Math.abs(m.c)<.03&&m.a>0})
      }
      window.words.push(String(str))
    }
    return write.call(this,str,x,y,...args)
  }
}

// Appended to game.js in memory so the tests use its real models, stage,
// camera, renderer, immutable report helper and controls. No debug globals
// are added to the distributed game.
function install(){
  const ok=(pass,msg)=>{if(!pass)throw Error(msg)}
  const same=(a,b,msg)=>ok(JSON.stringify(a)===JSON.stringify(b),msg+': '+JSON.stringify(a)+' vs '+JSON.stringify(b))
  const slab=$('movie'),tray=$('tray'),data=slab.dataset
  const fx=scene.children.find(o=>o.geometry?.attributes.tintAlpha)
  const baseline=()=>JSON.stringify([orders,medical.tokens,snapshot(),records.length,
    scene.children.length,troops.map(u=>[u.root.visible,u.base.visible])])
  dice=()=>{throw Error('A cinematic consumed a gameplay roll')}
  const random=crypto.getRandomValues.bind(crypto)
  let draws=0
  crypto.getRandomValues=a=>{draws++;return random(a)}

  function fixture({kind,result,side,nwi,retries,enemy}){
    const camp=troops.filter(u=>u.side===side)
    const medic=camp.find(u=>u.traits.doctor&&u.traits.medikit)
    // Also inject NWI on red to verify mirrored cinematics, even if the
    // current red roster has no VITA model with this optional ability.
    const ally=camp.find(u=>u!==medic&&!u.str&&u.traits.nwi===nwi)||camp[0]
    const foe=troops.find(u=>u.side!==side)
    const actor=medic.id,target=ally.id,far=kind==='medikit'
    const before=snapshot(),a=before[actor],p=before[target],v=before[foe.id]
    for(const u of before)if(![a,p,v].includes(u))Object.assign(u,{hp:0,state:'dead'})
    // Remote treatment occurs partway along an out-and-back path. The
    // opponent sees a different point. Both shots must keep their own origin.
    const home={x:far?1:0,y:21,d:0},origin={x:0,y:21,d:far?1:0}
    const path=far?[home,origin,{...home,d:2}]:[home]
    Object.assign(a,{x:home.x,y:home.y,rot:0})
    Object.assign(p,{x:0,y:21-2*R-(far?9:0),rot:1.15,state:nwi?'nwi':'unconscious',hp:0})
    Object.assign(v,{x:-5,y:21,rot:-Math.PI/2})
    const after=structuredClone(before)
    if(result==='revived')Object.assign(after[target],{hp:1,state:'normal'})
    if(result==='dead')after[target].state='dead'
    if(enemy)Object.assign(after[actor],{hp:0,state:'unconscious'})
    const rolls=[],saves=[]
    function test(k,sv,pass,reroll=false){
      // Deliberate ties catch accidental deduplication of consecutive parts.
      const values=[pass?7:20]
      rolls.push({medical:true,kind:k,id:k==='patient'?target:actor,to:target,
        point:{x:p.x,y:p.y},origin,sv,values,kept:pass?values:[],reroll,opposed:false,discarded:[]})
    }
    if(kind==='doctor'){
      for(let n=0;n<=retries;n++)test('doctor',medic.wip,n===retries&&result==='revived',n>0)
    }else{
      if(far)test('medikit',medic.bs,result!=='miss')
      if(result!=='miss')test('patient',ally.ph,result==='revived')
    }
    if(enemy){
      rolls.push({kind:'shot',id:v.id,to:actor,values:[7],sv:foe.bs,kept:[7],discarded:[],
        point:{x:far?.5:0,y:21},opposed:false})
      saves.push({id:actor,from:v.id,values:[20],sv:7,loss:1,weapon:foe.gun})
    }
    const medical={kind,patient:target,origin,range:far?9:0,modifier:0,cover:false,result,rerolls:retries}
    return freezeFilm({action:kind,actor,target,medical,path,before,after,rolls,saves,number:1,round:1})
  }

  function faceColor(d,side){
    ok(d.upright&&d.y>30&&d.y<tray.height-30&&Math.abs(d.x/tray.width-(side?.75:.25))<.04,'die on wrong half or tilted')
    const pixels=tray.getContext('2d').getImageData(Math.round(d.x)-30,Math.round(d.y)-30,60,60).data
    const counts=[0,0]
    for(let i=0;i<3600;i++){
      const r=Math.hypot(i%60-30,Math.floor(i/60)-30)
      if(r<17||r>30||pixels[i*4+3]<180)continue
      const [red,green,blue]=pixels.subarray(i*4,i*4+3)
      if(blue-red>45&&blue>=green-22)counts[0]++
      if(red-blue>45&&red-green>(red-blue)*.45)counts[1]++
    }
    ok(counts[side]>220&&counts[side]>4*counts[1-side],'incorrect die colors '+counts)
  }

  function watch(f,opts,replay){
    const {kind,result,side,retries,nwi,enemy}=opts
    const far=kind==='medikit',success=result==='revived'
    const story=aidStory(f),a=f.before[f.actor],p=f.before[f.target]
    const checks=[...f.rolls,...f.saves],expected=[...(far?['move']:[]),'action',...(enemy?['reaction']:[]),
      ...(far?['return']:[]),...f.rolls.map(()=>'roll'),...f.saves.map(()=>'save'),'outcome']
    same(story.scene.map(s=>s.key),expected,'scene order')
    const start=baseline(),previous=scene.children.length,randomAt=draws
    let finished=0,elapsed=0,ordinal=0
    const trace=[]
    voices.length=0
    movie.play(f,replay,()=>finished++)
    ok($('reel').textContent.includes(replay?'战报回放':'战地救援'),'wrong replay banner')
    const cast=scene.children.slice(previous)
    const root=u=>cast[2*u.id],base=u=>cast[2*u.id+1]
    const angleOf=u=>root(u).rotation.x
    for(const s of story.scene){
      const at=t=>{
        window.faces=[];window.words=[]
        const next=s.start+t
        ok(next>=elapsed&&t<s.length,'invalid checkpoint')
        movie.tick(next-elapsed);elapsed=next
        ok(data.step===s.key&&+data.part===(s.serial||0),'step/part drift '+data.step+' '+data.part)
        ok(Math.abs(+data.local-t)<.001,'local clock drift')
        ok(!/NaN|undefined/.test(slab.textContent+words.join('')),'invalid UI value')
      }
      if(s.groups){
        const roll=checks[ordinal++],u=f.before[roll.id],save=s.key==='save'
        const part=save?ordinal-f.rolls.length:ordinal
        const from=voices.length
        at(.25)
        ok(+data.part===part&&!tray.hidden&&data.landed==='false','early reveal')
        ok(tray.getAttribute('aria-label')==='正在掷骰','leaked roll before reveal')
        same(JSON.parse(data.cues).map(c=>[c.side,c.count,c.beat]),[0,1,2].map(b=>[u.side,1,b]),'audio cues')
        at(.69);at(.98);at(1.19)
        at(s.reveal+.32)
        const label=tray.getAttribute('aria-label')
        const stat={doctor:'WIP',patient:'PH',medikit:'BS',shot:'BS'}[roll.kind]
        ok(data.landed==='true'&&label.startsWith(u.name+' ')&&label.endsWith('≤'+roll.sv+' ['+roll.values[0]+']'),label)
        ok(save?label.includes(' 防 '):label.includes(' '+stat+' '),label)
        ok(data.pair.split('|')[u.side]===u.name,'wrong portrait '+data.pair)
        same(faces.map(d=>d.value),roll.values,'landed face')
        faceColor(faces[0],u.side)
        const summary=words.at(-1)
        if(roll.medical){
          ok(!label.includes('ARO')&&!data.pair.split('|')[1-side],'friendly duel '+label)
          ok(words.includes(roll.id===a.id?p.name:a.name)&&words.includes('医疗检定'),'missing care panel')
          if(roll.reroll)ok(words.includes('指挥令重掷 · 第 '+(part-1)+' 次'),'wrong token number')
          if(part<=retries)ok(summary.includes('重掷')&&!words.some(w=>w.includes('阵亡')),'premature death')
          else if(roll.kind==='medikit')ok(summary.includes(result==='miss'?(nwi?'不怕疼':'昏迷'):'检定 PH'),summary)
          else ok(summary.includes(success?'恢复 1 VITA':'伤员阵亡'),summary)
        }else ok(save?summary.includes('过保失败'):label.includes('ARO')&&summary.includes('命中'),summary)
        const notes=voices.slice(from)
        ok(notes.length===3&&notes.every(v=>v.key===s.key&&v.part===part&&v.active==='running'&&v.routed&&
          Math.abs(v.pan-(u.side?.3:-.3))<.001),'sound drift '+JSON.stringify(notes))
        trace.push([s.key,part,label,data.pair,summary,notes])
      }else if(s.key==='outcome'){
        if(far&&enemy){
          ok(s.delay>.75,'missing medic close-up')
          at(.79)
          ok(angleOf(a)>1.49&&$('markers').firstElementChild.textContent.includes(a.name),'medic close-up')
        }
        at(s.delay+.04)
        ok(Math.abs(angleOf(p)-(nwi?0:1.52))<.01,'wrong initial posture')
        at(s.delay+.80)
        const mid=angleOf(p)
        if(success&&!nwi)ok(mid>.2&&mid<1.1,'missing recovery motion')
        else ok(Math.abs(mid-((nwi&&result!=='dead')?0:1.52))<.01,'unexpected fall')
        ok(fx.visible===(result!=='miss'),'incorrect recovery pulse')
        at(s.delay+1.87)
        const title=$('headline').textContent,sub=$('subline').textContent,beats=$('beats')
        const text=success?(nwi?'解除不怕疼':'恢复行动'):result==='dead'?'阵亡':nwi?'仍然不怕疼':'仍然昏迷'
        ok(title.includes(p.name)&&title.includes(text),title)
        ok(sub.includes('0 → '+Number(success))&&(!retries||sub.includes('指挥令 × '+retries)),sub)
        ok(beats.children.length===(enemy?3:2)&&(!nwi||!beats.textContent.includes('苏醒')),'duplicate or incorrect status')
        ok(root(p).visible===(result!=='dead')&&base(p).visible===root(p).visible,'casualty removal')
        if(root(p).visible)ok(Math.abs(angleOf(p)-(nwi||success?0:1.52))<.01,'wrong final posture')
        ok(angleOf(a)===(enemy?1.52:0)&&(!enemy||sub.includes(a.name+' 昏迷')),'wrong concurrent injury '+sub)
        trace.push([title,sub,beats.textContent,mid,angleOf(p),angleOf(a)])
      }else{
        at(s.key==='action'?.89:s.length*.5)
        if(s.key==='action'){
          const title=$('headline').textContent
          ok(title.includes(a.name)&&title.includes(p.name)&&!title.includes('ARO'),title)
          ok(base(a).position.x===f.medical.origin.x,'treatment from wrong location')
          ok(fx.visible&&fx.geometry.attributes.tintAlpha.getY(0)>.8,'missing green medical effect')
        }
        if(s.key==='reaction'){
          ok($('cue').textContent.includes('ARO')&&$('headline').textContent.includes(a.name),'missing reaction')
          ok(base(a).position.x===f.rolls.at(-1).point.x,'wrong point of interception')
        }
        if(s.route)ok(Math.abs(base(a).position.x-.5)<.01,'movement path')
      }
      if(opts.draw&&!replay)movie.render(renderer)
    }
    movie.tick(story.end-elapsed+.02)
    ok(!movie.active&&slab.hidden&&finished===1&&!fx.visible,'film did not clean up')
    same(voices.length,checks.length*3,'unexpected extra audio')
    same(draws,randomAt,'replay rerolled dice')
    same(baseline(),start,'live board changed')
    return trace
  }

  window.exercise=opts=>{
    const f=fixture(opts),trace=watch(f,opts,false)
    if(opts.replay)same(watch(f,opts,true),trace,'replay drift')
    return trace.length-1
  }
}

function compile(){
  const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
  const contents=read('game.js')+"\nimport {storyboard as aidStory} from './cinema.js'\n("+install.toString()+")()"
  const js=buildSync({stdin:{contents,resolveDir:__dirname},bundle:true,loader:{'.glb':'binary'},write:false,minify:true}).outputFiles[0].text
  return read('shell.html').replace('/* team-style */',()=>read('team.css')).replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
}

;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1060,height:650}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.evaluate(observe)
    await page.setContent(compile())
    assert.deepEqual(errors,[])
    await page.keyboard.press('Shift')
    await page.waitForFunction(()=>window.soundContext?.state==='running',null,{polling:20,timeout:5000})
    let cases=0,replays=0,parts=0
    for(const kind of ['doctor','contactKit','medikit']){
      for(const side of [0,1])for(const nwi of [false,true])for(const result of ['revived','dead','miss']){
        if(result==='miss'&&kind!=='medikit')continue
        for(let retries=0;retries<=(kind==='doctor'?4:0);retries++){
          const enemy=result==='revived'&&(kind!=='doctor'||retries===4)
          const replay=enemy&&!nwi
          const test={side,nwi,kind,result,retries,enemy,replay,draw:replay}
          try{parts+=(1+Number(replay))*await page.evaluate(t=>exercise(t),test)}
          catch(err){console.error('Failed case',test);throw err}
          cases++;if(replay)replays++
        }
      }
      console.log(kind,cases,'cases so far')
    }
    assert.equal(cases,60)
    assert.equal(replays,6)
    assert.deepEqual(errors,[])
    console.log('PASS',cases,'synthetic rescue films,',replays,'replays,',parts,'dice panels,',parts*3,'native audio starts')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
