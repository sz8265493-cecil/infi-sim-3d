// Bridge Army option IDs to the actual chart rows. Keep the FTO suffix
// for admission, but not when comparing a row with a "counts as" name.
import * as FT from './rules2d/fireteams.js'
import {edgeDistance} from './rules2d/engine.js'
import {asCounter as counter,ready as isReady} from './life.js'
import {formationPlanner} from './formation.js'
import {squadResponse} from './squad-response.js'
const slugs={
 150:'shang-ji-invincibles',130:'daofei-tactical-section',124:'zhanshi',131:'hac-tao-special-unit',
 1246:'h-idao-special-support-group',137:'zhanshi-yisheng',1756:'dokkaebi-cyberteam',
 1752:'hwarang-corps',1840:'silver-snakes-yin-she-unit',125:'zhanying-imperial-agents',
 6:'knights-hospitaller',27:'knights-of-santiago',1560:'coadjutor-crosiers-military-order-infantry',
 1489:'knight-of-justice',1815:'team-crux-father-knights',1487:'infirmarers-of-saint-lazarus',
 771:'panoceanian-black-friars',30:'teutonic-knights',43:'crusader-brethren',24:'order-sergeants'
}
const charts={201:['玉京','玉京 II'],103:['军事骑士团','骑士团军士','十字远征','疾行']}
const at=u=>({x:u.x,y:u.y,z:u.z||0})
const metric=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const code=u=>(u.side?'R':'B')+String(u.slot+1).padStart(2,'0')
const bonus=n=>['','同令行动','射击 +1 SD','闪避 +1','射击属性 +1','第六感'].slice(1,n+1).join(' · ')
const normalize=r=>({...r,name:r.name.replace(/\s+FTO(?:-\d+)?$/,'').trim()})
function profile(u){
 const has=k=>u.skills?.some(s=>s.name===k)
 return {name:u.name,slug:u.slug||slugs[u.unitId],en:u.roman,factionId:u.factionId,
   armyRef:{unitId:u.unitId,groupId:u.groupId,optionId:u.optionId},
   number2:has('Number 2'),infiltration:has('Infiltration'),combatJump:has('Combat Jump'),
   parachutist:has('Parachutist'),nco:has('NCO')}
}

export function createSquads(ctx){
 const {troops,asCounter=counter,ready=isReady,now=()=>0}=ctx
 const tokens=ctx.tokens||ctx.medical?.tokens||[4,4]
 const units=new Map(troops.map(v=>[v.id,v])),person=id=>units.get(id)
 const s={units:[],fireteams:[],phase:'play',team:0,commandTokens:tokens}
 const changes=new Map()
 let order=null,deployed=false
 const find=u=>u&&FT.find(s,u)
 const groups=side=>s.fireteams.filter(f=>!f.cancelled&&(side===undefined||f.team===side))
 const entry=id=>s.units.find(v=>v.id===id)
 const response=squadResponse(ctx,s,person)
 const declared=u=>order?.first?.[u.id]??(order&&u!==order.actor?'idle':order?.solo?'climb':'move')
 const spent=u=>!!order?.whole?.[u.id]
 const noCover=u=>!!u.wall||['jump','superlong','superjump','climb','climbplus'].includes(declared(u))
 // Keep 2D bookkeeping isolated from the Three.js objects and live dice.
 function read(){
   for(const v of s.units){
     const u=person(v.id)
     Object.assign(v,asCounter(u),at(u),{combatGroup:u.combatGroup||1,offTable:!!u.offTable,suppressive:!!u.suppressive})
     v.states=[...v.states]
     for(const status of ['isolated','hiddenDeployment','camouflaged','immB','retreat','possessed']){
       if(u[status]&&!v.states.includes(status))v.states.push(status)
     }
   }
 }
 function publish(events=[]){
   for(const v of s.units){
     const u=person(v.id),f=FT.find(s,v)
     u.ftLevel=f?.level||0;u.ftLeader=f?.leaderId===u.id
     u.ftId=f?.id;u.ftType=f?.type
   }
   for(const text of events)ctx.log?.(text)
   return events
 }
 function reset(){
   changes.clear();response.reset()
   order=null;deployed=false
   Object.assign(s,{units:troops.map((u)=>({...profile(u),id:u.id})),fireteams:[],phase:'play',
      order:null,team:0,ftSerial:0,ftStatesEpoch:0,commandTokens:tokens})
   read();publish()
 }
 reset()
 function settle(events){
   let pending
   while((pending=FT.pendingSuccession(s))){
     const id=pending.candidates[0]?.id
     events.push(...FT.chooseSuccessor(s,id??'decline'))
     if(id!=null)events.push(...FT.check(s,pending.fireteam,'副手接任'))
   }
   return publish(events)
 }
 function label(f){
   return (charts[person(f.members[0]).factionId]?.[f.tableIndex]||FT.chart(entry(f.members[0]))?.teams[f.tableIndex]?.name||'火力组')+' '+f.type
 }
 function install(p){
   const f=FT.reform(s,p)
   // reform() clones the entire rule state. Retain the same command pool
   // object that the medical reroll and other command actions hold.
   tokens[0]=s.commandTokens[0];tokens[1]=s.commandTokens[1];s.commandTokens=tokens
   f.label=label(f)
   for(const id of f.members)f.assignments[id]=normalize(f.assignments[id])
   FT.sync(s)
   publish()
   return f
 }
 function description(f){
   return f.label+' L'+f.level+' · '+f.members.map(id=>(id===f.leaderId?'★':'')+code(person(id))+' '+person(id).name).join(' / ')
 }
 function create(p,side=0){
   if(s.order)throw Error('请在命令之间重组')
   if(!p?.ids?.length||p.ids.some(id=>person(id)?.side!==side))throw Error('只能编组本方成员')
   s.team=side;read()
   const f=install(p)
   ctx.log?.('消耗 1 枚指挥令 · '+description(f))
   return f
 }
 function cancel(u){
   const f=find(u)
   if(!f||s.order)return []
   return publish(FT.cancel(s,f.id))
 }
 // Use legal existing start locations. Rotating slots is safe for the
 // all-S2 roster and leaves the map, silhouettes and deployment zones intact.
 function applyChange(u,change){
   if(find(u)?.id!==change.team)return []
   const events=change.action==='cancel'?FT.cancel(s,change.team):FT.leave(s,u.id,'手动离组')
   delete entry(u.id).ftReturn
   return events
 }
 function adjust(u,action){
   const team=find(u)?.id
   if(u.side||!team)return []
   const change={team,action}
   if(s.order){
     if(changes.has(u.id)){changes.delete(u.id);ctx.log?.(u.name+' 已撤销变更')}
     else {changes.set(u.id,change);ctx.log?.(u.name+' 本令后'+(action==='cancel'?'解散全组':'离组'))}
     return []
   }
   read()
   return settle([...applyChange(u,change),...FT.sync(s)])
 }
 function initial(plans){
   if(deployed||s.order)return []
   read()
   s.phase='deploy'
   const added=[]
   try{
    for(const p of plans){
     s.team=person(p.ids[0]).side
     added.push(description(install(p)))
    }
   }finally{s.phase='play';s.team=0}
   deployed=true
   return publish(added)
 }
 function deploy(){
   if(deployed||s.order||troops.length!==20)return []
   const pick=(side,slot)=>troops.find(u=>u.side===side&&u.slot===slot-1)
   const by=(side,slots)=>slots.map(k=>pick(side,k))
   const blue=by(0,[5,7,9]),red=by(1,[4,6])
   if(![...blue,...red].every(u=>u&&u.s===2&&ready(u)))return []
   for(const row of [blue,red]){
     const coords=row.map(at)
     row.forEach((v,i)=>Object.assign(v,coords[(i+1)%row.length]))
   }
   read();s.phase='deploy'
   const created=[]
   try{
     for(const [team,slots,tableIndex] of [[0,[1,5],0],[0,[7,8],1],[1,[1,4],2]]){
       const pair=by(team,slots)
       if(!pair.every(Boolean))continue
       const ids=pair.map(u=>u.id),p={ids,type:'DUO',tableIndex,leaderId:ids[0]}
       s.team=team
       if(!FT.validate(s,ids,p.type,tableIndex))created.push(description(install(p)))
     }
     deployed=true
   }finally{s.phase='play';s.team=0}
   return publish(created)
 }
 // Compute legal compositions before applying command-token affordability.
 // A loose preview includes detached candidates and their exact centre gap.
 function plans(u,{loose=false,reform=true}={}){
   if(!u||s.order)return []
   read()
   const copy={...s,fireteams:reform?s.fireteams.filter(f=>f.team!==u.side):s.fireteams}
   return FT.proposals(copy,u.side,{coherency:!loose}).map(p=>{
     const models=p.ids.map(entry),table=FT.chart(models[0]).teams[p.tableIndex]
     const assignments=Object.fromEntries(models.map(v=>[v.id,normalize(FT.assignment(v,table))]))
     const level=FT.level(s,{members:p.ids,assignments})
     const leaders=models.filter(l=>models.every(v=>FT.coherent(v,l))).map(l=>l.id)
     if(leaders.includes(u.id))p.leaderId=u.id
     return {...p,leaders,level,label:label({...p,members:p.ids}),
       distance:Math.max(...models.map(v=>edgeDistance(v,entry(p.leaderId))))}
   }).sort((a,b)=>Number(b.ids.includes(u.id))-Number(a.ids.includes(u.id))||b.level-a.level||a.distance-b.distance)
 }
 function prepareAI(){
   if(s.order||groups(1).length||tokens[1]<1||!ctx.battle&&troops.length!==20)return []
   const candidates=troops.filter(v=>v.side===1&&ready(v)&&!v.offTable&&!v.hidden&&!v.immA&&!v.immB)
   if(candidates.length<2)return []
   const options=plans(candidates[0],{reform:false}).filter(p=>p.ids.every(id=>candidates.includes(person(id))))
   const score=p=>p.level*50-p.distance+(p.type==='DUO'?5:0)+Math.max(...p.ids.map(id=>person(id).bs))
   const p=options.sort((a,b)=>score(b)-score(a))[0]
   if(!p)return []
   p.leaderId=p.leaders.sort((x,y)=>person(y).bs-person(x).bs)[0]
   return [description(create(p,1))]
 }
 function routeMembers(actor,second=false){
   if(second)return order?.actor===actor&&order.steps&&!order.second&&order.active.some(u=>!spent(u))&&
     order.progress===order.steps[actor.id].length?order.active:[]
   const f=find(actor)
   if(!f||s.order||!ready(actor))return []
   read()
   return [actor,...f.members.filter(id=>id!==actor.id&&FT.coherent(entry(id),entry(actor.id))&&
     !FT.forbidden(entry(id),s.units)).map(person)]
 }
 const routes=formationPlanner(ctx,routeMembers,declared,spent)
 function continueMove(actor,job){
   if(!job?.second||routeMembers(actor,true).length<2)return false
   order.steps=job.paths;order.progress=0;order.second=true;order.next=job.memberFirst
   return true
 }
 function planMenu(actor,submit,second=false,options){
   if(!submit)return false
   return routes.planMenu(actor,job=>{
     if(!second||continueMove(actor,job))submit(job)
   },second,options)
 }
 function begin(actor,solo=false,job=null,source='regular'){
   // A new activation clears old per-order movement tracks even when the
   // previous order had no declarations and did not play a movie.
   read();s.team=actor.side;s.order={}
   const events=FT.sync(s)
   for(const f of groups(1-actor.side))events.push(...FT.check(s,f,'反应前一致性'))
   events.push(...FT.activate(s,entry(actor.id),source))
   settle(events)
   const followers=(s.order.activatedIds||[]).filter(id=>id!==actor.id).map(person)
   order={actor,solo,active:[actor,...followers],steps:job?.kind==='formation'?job.paths:null,
     first:job?.memberFirst,whole:job?.whole,
     progress:0,followers:followers.map(u=>({
      u,path:[{...at(u),d:0,facing:u.facing}]
   }))}
   return order.active
 }
 const paths=()=>Object.fromEntries((order?.followers||[]).map(t=>[t.u.id,t.path]))
 function follow(actor,second=false,progress=0){
   if(order?.actor!==actor)return [actor]
   if(order.steps){
     if(!!second!==!!order.second)return order.active
     const end=Math.min(progress,order.steps[actor.id].length)
     // The first scan after AROs have been sealed starts the new Move.
     // This includes members who chose Idle during the first declaration.
     if(second&&order.progress===0&&end>0)
       for(const u of order.active)if(!spent(u)&&order.next?.[u.id]==='move')u.moving=true
     for(;order.progress<end;order.progress++){
       for(const {u,path} of order.followers){
         const p=order.steps[u.id]?.[order.progress]
         if(!p)continue
         const d=p.cost??Math.hypot(metric(u,p),(u.z||0)-p.z)
         Object.assign(u,at(p),{facing:p.facing,wall:p.wall||null,wallSide:p.wallSide||null})
         if(u.root)u.root.rotation.y=-(p.facing+90)*Math.PI/180
         if(d>1e-7){u.walk=(u.walk||0)+d*4;u.until=now()+.12}
         path.push({...p,d:path.at(-1).d+d})
       }
     }
   }
   return order.active
 }
 function react(rows){
   read()
   return settle(response.resolve(rows))
 }
 function finish(){
   read();s.order=null;order=null
   const events=FT.conclude(s)
   for(const [id,change] of changes)events.push(...applyChange(person(id),change))
   if(changes.size)events.push(...FT.sync(s))
   changes.clear()
   return settle(events)
 }
 function states(){
   if(s.order)return []
   read()
   const old=new Set(troops.filter(find).map(u=>u.id))
   const events=FT.statesPhase(s)
   for(const u of troops)if(!old.has(u.id)&&find(u))events.push(u.name+' 回归 '+find(u).label)
   return settle(events)
 }
 function menu(u,submit,onPlan){
   if(s.order||!u||u.side!==0)return
   const options=plans(u,{loose:true}),active=groups(0),modal=ctx.$('modal')
   function close(){if(modal.open)modal.close();submit?.()}
   const cards=options.map((p,i)=>{
     const same=active.some(f=>p.ids.every(id=>f.members.includes(id))&&p.ids.length===f.members.length)
     const replace=!same&&active.some(f=>p.ids.some(id=>f.members.includes(id)))
     const enabled=p.leaders.length&&tokens[0]&&!same
     const note=same?'已编组':!p.leaders.length?'超出 8″':!tokens[0]?'指挥令不足':replace?'重组':'编组'
     const members=p.ids.map(id=>code(person(id))+' '+person(id).name).join(' ＋ ')
     const choose=p.leaders.map(id=>'<option value="'+id+'" '+(p.leaderId===id?'selected':'')+'>'+code(person(id))+' '+person(id).name+'</option>').join('')
     return '<div class="ftPair"><div><small>G'+(person(p.ids[0]).combatGroup||1)+'　'+p.label+'　·　L'+p.level+'</small><b>'+members+'</b><small>底座净距 '+p.distance.toFixed(2)+'″</small></div>'+
       (enabled?'<label>队长 <select data-ft-lead="'+i+'">'+choose+'</select></label>':'')+
       '<button data-ft-add="'+i+'" '+(enabled?'class="hot"':'disabled')+'>'+note+'</button></div>'
   }).join('')
   const teams=active.map(f=>'<div class="ftPair"><div><small>G'+(person(f.leaderId).combatGroup||1)+'　'+f.label+'　·　L'+f.level+'　·　'+bonus(f.level)+'</small>'+
     f.members.map(id=>'<b class="ftMember">'+(id===f.leaderId?'★ ':'')+code(person(id))+' '+person(id).name+'</b>').join('')+
     '</div><button data-ft-drop="'+f.leaderId+'">解散</button></div>').join('')
   const enemy=groups(1).map(description).join('　／　')
   ctx.popup('<section id="squadPanel"><small class="blue">'+(ctx.battle?.list.name||'玉京')+'　/　指挥令 '+tokens[0]+'　·　'+active.length+' 组</small><h2>火力组</h2>'+
     '<p>花一道常规命令激活任一成员，该成员成为队长。空格出击后，逐人规划、全组同时走。没有指定路线的成员留在原地。射击由队长执行。命令结束时超出队长 8″ 控制区会离组。</p>'+
     (onPlan&&routeMembers(u).length>1?'<button class="hot" id="squadPlan">分别规划移动　·　'+u.name+' 领队</button>':'')+
     teams+'<h3>当前兵表可用组合</h3><p>新建或重组消耗 1 枚指挥令。重组会解散包含所选成员的原组，单独解散免费。</p>'+
     (cards||'<p>当前没有符合编组表的成员。</p>')+(enemy?'<p class="red">对方　'+enemy+'</p>':'')+
     '<button id="squadBack">返回战场</button></section>')
   const panel=modal.querySelector('#squadPanel')
   const start=panel.querySelector('#squadPlan')
   if(start)start.onclick=()=>routes.planMenu(u,onPlan)
   panel.querySelector('#squadBack').onclick=()=>modal.close()
   for(const b of panel.querySelectorAll('[data-ft-drop]'))b.onclick=()=>{cancel(person(+b.dataset.ftDrop));close()}
   for(const b of panel.querySelectorAll('[data-ft-add]:not(:disabled)'))b.onclick=()=>{
     const i=+b.dataset.ftAdd
     create({...options[i],leaderId:Number(panel.querySelector('[data-ft-lead="'+i+'"]').value)})
     close()
   }
 }
 return {initial,adjust,queued:u=>changes.get(u.id),deploy,create,cancel,reset,begin,follow,paths,react,finish,states,find,groups,plans,menu,prepareAI,...routes,planMenu,continueMove,
   declared,spent,noCover,askARO:response.askARO,ccSupport:response.ccSupport,get pending(){return response.pending}}
}
