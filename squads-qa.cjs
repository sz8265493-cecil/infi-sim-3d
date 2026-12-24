// Render real models from frozen tactical reports, independently of AI and RNG.
// node squads-qa.cjs, optionally QA_SHOTS=/tmp/existing-dir for screenshots.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs')
const {buildSync}=require('esbuild')

function probe(){
 const check=(pass,reason)=>{if(!pass)throw Error(reason)}
 window.checkMenu=()=>{
   const units=troops.map(u=>({...u,state:'normal',hp:u.max,camo:false,hidden:false,isolated:false}))
   const tokens=[4,4],ft=qaTeams({troops:units,tokens,can:()=>true,$,popup})
   const row=k=>units.find(v=>!v.side&&v.slot===k-1)
   const draw=()=>ft.menu(row(1),()=>{})
   const a=row(1),b=row(5)
   place(a,-11,12.6,0);place(b,-20,17,0)
   place(row(7),-10,17,0);place(row(9),13.65,16,0)
   ft.deploy();draw()
   const modal=$('modal')
   check(modal.scrollWidth<=modal.clientWidth+1,'sideways modal scroll')
   modal.querySelector('[data-ft-drop="'+a.id+'"]').click()
   check(!ft.find(a)&&tokens[0]===4,'dissolve')
   draw()
   const sel=modal.querySelector('select[data-ft-lead]')
   sel.value=String(b.id)
   modal.querySelector('[data-ft-add]:not(:disabled)').click()
   check(b.ftLeader&&tokens[0]===3&&!modal.open,'create')
 }
 function place(u,x,y,z){return Object.assign(u,{x,y,z,rot:0})}
 window.openRoutes=()=>{
   const snapshots=squads.groups().map(g=>{
     const u=troops[g.leaderId],t=performance.now()
     const job=squads.planAI(u)
     check(job,'no route for '+u.name)
     const ends=Object.entries(job.paths).map(([id,p])=>{
       check(p.length===job.path.length,'desync')
       const q=p.at(-1)
       check(vertical.can(troops[id],q)&&Number.isFinite(q.facing),'invalid destination')
       return [troops[id].name,Math.round(q.x*10)/10,Math.round(q.y*10)/10,q.facing]
     })
     return [Math.round(performance.now()-t),ends]
   })
   const original=JSON.stringify(snapshot())
   const open=()=>squads.menu(troops[0],()=>{},j=>window.job=j)
   open();$('squadPlan').click()
   $('ftSuggest').click()
   check(!$('ftCommit').disabled,'no recommendation')
   $('ftCancel').click()
   check(!window.job&&!$('modal').open&&original===JSON.stringify(snapshot()),'cancel mutated state')
   open();$('squadPlan').click()
   check($('ftCommit').disabled,'empty order')
   $('ftZoom').click()
   check(!/undefined|NaN/.test($('ftBoard').outerHTML),'invalid route map')
   const svg=$('ftBoard'),c=svg.getScreenCTM()
   const p=(x,y)=>{const v=new DOMPoint(x,y).matrixTransform(c);return [v.x,v.y]}
   return {snapshots,bad:p(280,247),a:p(313,284),b:p(342,300),aim:p(365,218)}
 }
 window.checkRoutes=()=>{
   check(document.querySelector('[data-route="0"]').textContent.includes('2 路点'),'manual waypoints '+$('ftMembers').textContent+' '+$('ftMessage').textContent)
   $('ftUndo').click()
   check(document.querySelector('[data-route="0"]').textContent.includes('1 路点'),'undo')
   const old=+$('ftYaw').value
   $('ftMore').click()
   check(+$('ftYaw').value===old+5,'facing adjust')
   document.querySelector('[data-route="1"]').click()
   $('ftYaw').value=140;$('ftYaw').dispatchEvent(new Event('input'))
   $('ftTime').value=40;$('ftTime').dispatchEvent(new Event('input'))
   check($('ftClock').textContent==='40%','scrub')
   check(!$('ftCommit').disabled,$('ftMessage').textContent)
   $('ftCommit').click()
   check(window.job.paths[8].at(-1).facing===50,'individual facing')
   window.job=null
   squads.planMenu(troops[0],j=>window.job=j)
   $('ftSuggest').click()
   const m=$('modal')
   check(m.scrollWidth<=m.clientWidth+1,'map overflow')
 }
 window.clearance=()=>{
   // Sample the actual posed mesh vertices against a rotated wall, without
   // changing the live figures, terrain or RNG. The rifle is part of the pose.
   const w=walls.find(w=>w.height>=3&&Math.abs(w.sn)>.05)||walls[1]
   const pt=(out,z,d)=>({x:w.cx+(w.h/2+out)*w.sn,y:w.cy+(w.h/2+out)*w.cs,z,d})
   let least=Infinity,poses=0
   for(const {id} of troops){
     const before=snapshot(),path=[pt(R,0,0),pt(R,2,2),pt(-R,2,2+2*R)]
     for(const u of before)Object.assign(u,{state:'dead',hp:0,camo:false,hidden:false,z:0})
     Object.assign(before[id],path.at(-1),{state:'normal',hp:1,wall:null})
     const f=freezeFilm({actor:id,before,after:structuredClone(before),path,action:'climb',travel:'climb',
       target:null,round:1,number:1,rolls:[],saves:[]})
     const prev=scene.children.length
     movie.play(f,false,()=>{})
     const root=scene.children[prev+2*id]
     const dt=qaStory(f).scene[0].length/10
     for(let i=0;i<5;i++){
       movie.tick(dt)
       root.updateMatrixWorld(true)
       root.traverseVisible(o=>{
         if(!o.isMesh)return
         const p=o.geometry.attributes.position,m=o.matrixWorld.elements
         const a=w.sn*m[0]+w.cs*m[2],b=w.sn*m[4]+w.cs*m[6],c=w.sn*m[8]+w.cs*m[10]
         const off=w.sn*(m[12]-w.cx)+w.cs*(m[14]-w.cy)-w.h/2
         for(let j=0;j<p.count;j++)least=Math.min(least,a*p.getX(j)+b*p.getY(j)+c*p.getZ(j)+off)
       })
       check(Number.isFinite(least)&&least>=0,'wall overlap on model '+id+' by '+(-least))
       poses++
     }
     $('skipFilm').click()
   }
   return {poses,clearance:least}
 }
 function fixture(action,side){
   const team=s=>troops.filter(u=>u.side===s)
   const [a,b]=team(side).slice(0,2).map(u=>u.id)
   const [v,w,h]=team(1-side).slice(0,3).map(u=>u.id)
   const before=snapshot()
   for(const u of before)Object.assign(u,{state:'dead',hp:0,camo:false,hidden:false,z:0})
   for(const id of [a,b,v,w,h])Object.assign(before[id],{state:'normal',hp:1})
   place(before[a],0,21,0);place(before[b],2,21,0)
   place(before[v],0,14,0);place(before[w],-5,22,0);place(before[h],-1,21,0).hidden=true
   const p=(x,y,z,d)=>({x,y,z,d})
   const rolls=[],saves=[],f={actor:a,target:null,before,action,round:1,number:1,rolls,saves,notes:'战术完成',
      path:[p(0,21,0,0)],after:structuredClone(before)}
   const cast=(id,kind,to,n,extra={})=>{
     const point=to===null?null:p(before[to].x,before[to].y,before[to].z)
     const row={id,kind,to,point,sv:13,values:[n],kept:n<=13?[n]:[],discarded:[],opposed:false,why:kind==='hack'?'沉默程序':'',...extra}
     rolls.push(row);return row
   }
   const move=(u,path)=>{Object.assign(before[u],path.at(-1));Object.assign(f.after[u],path.at(-1))}
   if(action==='idle'){
     f.path.push(p(1,21,0,1),p(0,21,0,2));move(a,f.path)
   }else if(action==='climb'){
     f.travel='climb';f.path.push(p(0,21,3,3),p(0,20,3,4));move(a,f.path)
   }else if(action==='jump'){
     f.action='shot';f.travel='jump';f.target=v
     f.path.push(p(0,19,3,3.61),p(0,17,2,5.85));move(a,f.path)
     cast(a,'shot',v,9,{origin:f.path[1]})
   }else if(action==='camo'){
     f.after[a].camo=true
   }else if(action==='discover'){
     f.target=v;before[v].camo=true;cast(a,'discover',v,8)
   }else if(action==='smoke'){
     cast(a,'smoke',null,8,{point:p(0,14,2)})
   }else if(action==='hack'){
     f.target=v;cast(a,'hack',v,9,{opposed:true})
     cast(v,'reset',a,14,{opposed:true})
     saves.push({id:v,from:a,sv:7,values:[18],loss:1,weapon:'沉默程序',kind:'hack',effect:'isolated',stat:'BTS'})
     f.after[v].isolated=true
   }else{
     f.path.push(p(0,19,0,2));move(a,f.path)
     f.followers={[b]:[p(2,21,0,0),p(2,19,0,2)]};move(b,f.followers[b])
     cast(a,action,null,6)
     cast(b,action,null,6,{follower:true,opposed:true})
     const attack=action==='reset'?'hack':'shot'
     cast(v,attack,b,17,{opposed:true})
     cast(w,attack,b,16,{opposed:true})
   }
   return {f:freezeFilm(f),a,b,v,w,h}
 }
 let snap
 window.film=(action,side)=>{
   if(movie.active)$('skipFilm').click()
   const {f,a,b,v,w,h}=fixture(action,side)
   const prev=scene.children.length
   const timeline=qaStory(f).scene
   const steps=timeline.map(s=>s.key)
   if(action==='jump')check(steps.join()==='move,action,return,roll,outcome','jump order')
   if(action==='climb'||action==='idle')check(steps.join()==='move,outcome','travel order')
   if(action==='hack')check(steps.join()==='action,reaction,roll,save,outcome','hack order')
   if(action==='reset'||action==='dodge'){
     const [primary,other,held]=timeline.filter(s=>s.key==='roll')
     check(primary.groups.length===1&&primary.groups[0].id===a,'leader mixed with wingman')
     check(other.pair[side]?.id===b&&other.pair[1-side]?.id===v&&other.sounds.length===6,'wingman pairing')
     check(held.pair[side]?.id===b&&held.pair[1-side]?.id===w&&held.groups.find(g=>g.id===b).held&&held.sounds.length===3,'held reuse')
   }
   const fx=scene.children.find(o=>o.geometry?.attributes.tintAlpha)
   movie.play(f,false,()=>{})
   const added=scene.children.slice(prev),root=id=>added[id*2],base=id=>added[id*2+1]
   let last=0
   snap=i=>{
     const s=timeline[i],t=s.start+(s.groups?s.reveal+.36:s.length*.5)
     movie.tick(t-last);last=t
     check($('movie').dataset.step===s.key,'wrong shot')
     check(!root(h).visible&&!base(h).visible,'hidden model exposed')
     if(s.groups){
       const label=$('tray').getAttribute('aria-label')
       if(s.key==='save')check(label.includes('BTS'),'incorrect save label')
       if(action==='discover')check(!$('movie').dataset.pair.includes(f.before[v].name),'exposed portrait')
       check(!/NaN|undefined/.test(label),label)
     }else{
       check(!/NaN|undefined/.test($('movie').textContent),'invalid slate')
       if(s.route){
         if(action==='idle')check(Math.abs(base(a).position.x-1)<.001,'out-and-back path')
         if(action==='jump')check(base(a).position.y>1.4,'jump path')
         if(action==='climb')check(Math.abs(base(a).position.y-2)<.001,'climb path')
         if(f.followers)check(Math.abs(base(a).position.z-20)<.01&&Math.abs(base(b).position.z-20)<.01,'group movement')
       }
       if(s.event){
         check(fx.visible,'missing '+s.event.kind+' effect')
         const attr=fx.geometry.attributes.originRadius
         const n=fx.geometry.instanceCount
         const points=Array.from(attr.array.slice(0,n*4))
         check(n>0&&points.every(Number.isFinite),'invalid '+action+' effect')
         if(action==='smoke')check(Math.max(...points.filter((_,j)=>j%4===1))>2.5,'not an arc')
         if(action==='jump')check(Math.abs(base(a).position.y-3)<.001,'shot at wrong elevation')
         if(action==='discover')check(!root(v).visible&&base(v).visible,'exposed camo model')
       }
       if(s.key==='outcome'){
         check($('subline').textContent==='战术完成','notes')
         if(action==='hack')check($('headline').textContent.includes('孤立'),'lost BTS status')
         if(action==='camo')check(!root(a).visible&&base(a).visible,'camo marker')
         if(action==='discover')check(root(v).visible,'failed to unmask')
       }
       check(cam.matrixWorld.elements.every(Number.isFinite),'invalid camera')
     }
     if(!side)movie.render(renderer)
   }
   return steps
 }
 window.sample=i=>snap(i)
}

;(async()=>{
 const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
 const contents=read('game.js')+"\nimport {storyboard as qaStory} from './cinema.js'\nimport {createSquads as qaTeams} from './squads.js'\n("+probe.toString()+")()"
 const js=buildSync({stdin:{contents,resolveDir:__dirname},loader:{'.glb':'binary'},bundle:true,minify:true,write:false}).outputFiles[0].text
 const html=read('shell.html').replace('/* team-style */',()=>read('team.css')+read('squads.css')).replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
   const p=await b.newPage({viewport:{width:1060,height:650}})
   const errors=[]
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   await p.evaluate(()=>{window.requestAnimationFrame=()=>1})
   await p.setContent(html)
   assert.deepEqual(errors,[])
   await p.evaluate(()=>checkMenu())
   const {snapshots,bad,a,b:second,aim}=await p.evaluate(()=>openRoutes())
   console.log('opening AI routes [ms, endpoints]',JSON.stringify(snapshots))
   await p.mouse.click(...bad)
   assert(await p.evaluate(()=>{const btn=document.getElementById('ftCommit'),err=btn.disabled;document.getElementById('ftUndo').click();return err}))
   await p.mouse.click(...a)
   await p.mouse.click(...second)
   await p.mouse.click(...aim,{button:'right'})
   if(process.env.QA_SHOTS)await p.screenshot({path:path.join(process.env.QA_SHOTS,'formation-manual.png')})
   await p.evaluate(()=>checkRoutes())
   if(process.env.QA_SHOTS)await p.screenshot({path:path.join(process.env.QA_SHOTS,'formation.png')})
   await p.evaluate(()=>document.getElementById('ftCancel').click())
   console.log('wall clearance, inches',await p.evaluate(()=>clearance()))
   let count=0
   for(const action of ['idle','climb','jump','hack','reset','dodge','smoke','discover','camo'])for(const side of [0,1]){
     const keys=await p.evaluate(([k,i])=>film(k,i),[action,side])
     for(const [i,key] of keys.entries()){
       try{await p.evaluate(n=>sample(n),i)}
       catch(err){console.error(action,side,i,key);throw err}
       if(!side&&process.env.QA_SHOTS&&['action','save','move'].includes(key)){
         await p.screenshot({path:path.join(process.env.QA_SHOTS,action+'-'+key+'.png')})
       }
       count++
     }
   }
   assert.deepEqual(errors,[])
   console.log('PASS: squad menu, 18 synthetic tactical films,',count,'steps on both sides')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
