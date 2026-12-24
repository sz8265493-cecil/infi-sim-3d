import {reach as contactDistance} from './scale.js'
// The tabletop hacking skill is resolved by the local 2D engine. Only simple
// counters cross this boundary. No 3D objects are copied into a save plan.
import * as H from './rules2d/hacking.js'
import {resetSV} from './rules2d/skills.js'
import {recover} from './rules2d/states.js'
import {edgeDistance,dist,segmentDistance,radius} from './rules2d/engine.js'
import {ready,present,asCounter} from './life.js'
import {createRepeaters} from './repeaters.js'
import {pitcherPanel} from './repeater-ui.js'

const programs=['spotlight','carbonite','oblivion']
const effectText={targeted:'标记',immB:'束缚 B',isolated:'孤立'}
const effectHelp={
 targeted:'射击和通讯攻击对其 +3，重启 −3',
 immB:'不能移动或攻击，只能重启，重启 −3',
 isolated:'禁用黑客设备，不能使用公共命令，重启 −9'
}
const at=p=>({x:p.x,y:p.y,z:p.z??0,...(Number.isFinite(p.d)?{d:p.d}:{})})
const device=u=>u.equip?.find(e=>e.name==='Hacking Device')
const tinBot=u=>Number(u.equip?.find(e=>e.name==='TinBot: Firewall')?.mod?.[0])||0
const hasSkill=(u,name)=>!!u.skills?.some(s=>s.name===name)
const resetStates=u=>Object.keys(effectText).filter(k=>u?.[k])
const labels=states=>states.map(s=>effectText[s]).join('、')
const profile=u=>{
 const hd=device(u),upgrades={}
 for(const text of hd?.mod||[]){
  const match=/UPGRADE:\s*(Spotlight|Carbonite|Oblivion)\s*\(PS=(\d+)\)/i.exec(text)
  if(match)upgrades[match[1].toLowerCase()]={ps:Number(match[2])}
 }
 return {
  hackingDevice:hd?.name,hackingProgramMods:upgrades,hacker:hasSkill(u,'Hacker'),
  hackable:!!u.characteristics?.includes('Hackable'),sixthSense:hasSkill(u,'Sixth Sense'),
  firewall:tinBot(u),ftLevel:u.ftLevel||0
 }
}
function counter(u,p=u){
 const c=asCounter(u,p)
 Object.assign(c,profile(u),{bts:u.bts,name:u.name,z:p.z??u.z??0})
 c.states=[...new Set([...c.states,...resetStates(u)])]
 return c
}

const programName=id=>H.PROGRAMS[id]?.name||'黑客攻击'
const capable=u=>!!(ready(u)&&!u.stunned&&!u.immA&&!u.immB&&!u.isolated&&device(u))
const resettable=u=>!!(u?.targeted||u?.immB||u?.isolated)
const canReset=u=>ready(u)&&!u.immA
const status=u=>labels(resetStates(u))
const resetScore=u=>resetSV(counter(u))
const code=u=>(u.side?'R':'B')+String(u.slot+1).padStart(2,'0')
function clear(u){
 const was=status(u),c=counter(u)
 recover(c,'reset')
 for(const k of Object.keys(effectText))u[k]=c.states.includes(k)
 return was?u.name+' 解除'+was:''
}
function commit(u,effect){
 if(!Object.hasOwn(effectText,effect)||!present(u))return ''
 const changed=!u[effect]
 u[effect]=true
 return u.name+(changed?' 进入':' 保持')+effectText[effect]
}

// The 2D engine measures an 8" radius in plan view with a separate height
// interval. Coordinates are reduced to values so a frozen film never freezes
// a live model or the UI that issued the order.
function pair(u,t,origin,point){
 const a=counter(u,origin),b=counter(t,point)
 // A declaration reveals its own author, not a hidden target. Project the
 // revealed counter without changing the real state during a preview.
 a.states=a.states.filter(k=>k!=='hiddenDeployment'&&k!=='camouflaged')
 const delta=dist(a,b)-8-radius(a)-radius(b)
 if(delta>0&&delta<1e-8){
  const k=(delta+1e-10)/dist(a,b)
  a.x+=(b.x-a.x)*k;a.y+=(b.y-a.y)*k
 }
 return [a,b]
}
function attackInfo(u,t,program,origin=u,point=t,reactive=false,firewall=0,route={kind:'direct'},nodes=[]){
 if(!capable(u)||!ready(t)||t.hidden||t.camo||u.side===t.side||!programs.includes(program)||!origin||!point)return null
 if(!['direct','friendly','enemy'].includes(route.kind))return null
 const [a,b]=pair(u,t,origin,point)
 const node=route.kind==='direct'?null:nodes.find(n=>n.id===route.id)
 if(route.kind==='enemy')firewall=Math.min(firewall,-3)
 const s=H.spec(a,b,program,{reactive,firewall,route,repeaters:node?[node]:[]})
 if(!s.can)return null
 const {ps,ammo,effect,name}=s.program
 const info={kind:'hack',program,name,sv:s.sv,burst:s.burst,ps,ammo,firewall:s.firewall,range:edgeDistance(a,b),
  effect,origin:at(origin),point:at(point),c:false,reactive,route:{...route},nodeId:node?.id,via:node?{...node,states:[...node.states]}:null}
 // These profiles have only AP or DA. A preview never rolls a die, builds
 // an attack pool, or commits a status. The actual save is delegated below.
 info.saveSV=ps+(ammo==='AP'?Math.ceil(b.bts/2):b.bts)+(s.m.srMod||0)
 return info
}
function save(u,t,info,hits,roll){
 if(!hits.length)return null
 const [a,b]=pair(u,t,info.origin,info.point)
 // Preserve the caller's final SV, including any head-to-head modifiers.
 const wipMod=info.sv-a.wip-(t.targeted?3:0)-info.firewall
 const {plan}=H.resolveAttack({user:a,target:b,program:info.program,dice:hits,reactive:info.reactive,firewall:info.firewall,wipMod,
  route:info.route,repeaters:info.via?[info.via]:[]})
 if(!plan)throw Error('Invalid hacking hit or changed declaration')
 if(t.speedballItem==='shield')for(const p of plan.pending)p.sv+=2
 const values=roll(plan.initialCount)
 let i=0
 H.rollHackingSaves(plan,()=>values[i++])
 return {id:t.id,from:u.id,sv:plan.saves[0].sv,values,loss:plan.saves.filter(x=>x.fail).length,
  weapon:info.name,kind:'hack',program:info.program,effect:plan.effects[0]||null,stat:'BTS'}
}

export function createCyber(ctx){
 const {troops,living,can,blocked,R}=ctx
 const networkRange=(a,b)=>8+contactDistance(a,b)
 const near=(a,b)=>dist(a,b)<=contactDistance(a,b)+.0001&&Math.abs((a.z||0)-(b.z||0))<=(ctx.H||40/25.4)+.0001
 const opponents=u=>living(1-u.side).filter(v=>!v.hidden&&!v.camo)
 const engaged=(u,p=u)=>opponents(u).some(v=>near(p,v))
 const net=createRepeaters(ctx,capable,engaged)
 // A single best TinBot covers the owner's current Fireteam. Record the
 // choice before any simultaneous casualty or loss of membership.
 function firewall(t){
  let fw=tinBot(t)
  if(t.ftId!=null&&!t.isolated)for(const owner of troops){
   if(owner.ftId===t.ftId&&owner.side===t.side&&!owner.isolated&&!owner.hidden&&ready(owner))
    fw=Math.min(fw,tinBot(owner))
  }
  return fw
 }
 function check(u,t,id,origin=u,point=t,reactive=false,route){
  if(!t)return null
  const fw=firewall(t)
  const routes=route?[route]:[{kind:'direct'},...net.possible(u,t,origin,point)]
  for(const r of routes){
   const info=attackInfo(u,t,id,origin,point,reactive,fw,r,net.nodes)
   if(info)return info
  }
  return null
 }
 // No order or random roll is spent until the outer order engine accepts
 // a single choice. Repeated effects add no value to an AI decision.
 function choices(u,t,origin,point,reactive,route){
  const options=[]
  for(const program of programs){
   const info=check(u,t,program,origin,point,reactive,route)
   if(!info)continue
   const {effect,sv,saveSV,ammo}=info
   const redundant=!!t[effect]
   const priority=effect==='isolated'?(device(t)?55:t.traits.lt?53:30):effect==='immB'?39:17
   const fail=1-Math.min(1,(saveSV/20)**(ammo==='DA'?2:1))
   const value=priority+(t.points||0)*.18+(Math.hypot(t.x,t.y)<2.8?9:0)
   const score=redundant?-100:value*fail*Math.min(1,sv/20)
   options.push({program,info,score})
  }
  return options.sort((a,b)=>b.score-a.score)
 }
 function defense(v,a,r={},targetedByHack=false){
  if(!canReset(v)||!ready(a)||v.side===a.side||a.hidden||a.camo||!(r.seen||r.zone||r.network||targetedByHack))return null
  const point=(r.zone?r.point:r.netPoint)||r.point||a
  function reset(why){
   return {v,kind:'reset',sv:resetScore(v),why,point:at(point),info:{c:false}}
  }
  if(v.immB)return reset('束缚 B · 只能重启')
  if(capable(v)&&!engaged(v)&&(r.zone||r.network||targetedByHack)){
   const job=choices(v,a,v,point,true)[0]||r.netPoint&&choices(v,a,v,r.netPoint,true)[0]
   if(job?.score>0&&(targetedByHack||!r.seen||job.program!=='spotlight')){
    const {program,info}=job
    return {v,kind:'hack',program,sv:info.sv,why:info.name+' · '+(info.via?.name||(r.seen?'控制区':'隔墙'))+' B1',point:info.point,info}
   }
  }
  if(targetedByHack)return reset('抵抗黑客攻击')
  if(!r.seen&&resettable(v))return reset('尝试解除'+status(v))
  return null
 }
 function plans(u,budget=u.move,trail=[]){
  if(!capable(u)||engaged(u))return []
  const foes=opponents(u),results=[]
  const risks=ps=>{
   const exposed=new Set()
   for(const v of foes){
    if(v.immA||v.immB||engaged(v))continue
    for(const p of ps){
     if((capable(v)&&dist(p,v)<=networkRange(u,v))||net.inArea(v,u,p)||(!blocked(v,p)&&ctx.calc(v,{...at(p),traits:u.traits,targeted:u.targeted}).sv>0)){
      exposed.add(v.id);break
     }
    }
   }
   return exposed
  }
  const previousRisk=risks(trail.length?trail:[u])
  function approach(end){
   const d=dist(u,end)
   if(d>budget+1e-7||d<1e-8)return null
   // A legal endpoint alone is insufficient: the base sweeps the full path.
   if(troops.some(v=>v!==u&&!v.hidden&&present(v)&&Math.abs((v.z||0)-(u.z||0))<(ctx.H||40/25.4)&&
    segmentDistance(v,u,end)<contactDistance(v,u)+(v.side!==u.side&&ready(v) ? .0001 : -1e-8)))return null
   const route=[],n=Math.ceil(d/.05)
   for(let i=1;i<=n;i++){
    const p={x:u.x+(end.x-u.x)*i/n,y:u.y+(end.y-u.y)*i/n,z:u.z||0}
    if(!can(u,p)||engaged(u,p))return null
    route.push(p)
   }
   return {d,path:[end],origin:null,risk:new Set([...previousRisk,...risks(route)]).size}
  }
  for(const target of foes){
   // Friendly coverage is independent of the shooter's location. Borrowing
   // an enemy device requires being inside its ZoC at the chosen sample.
   if(net.nodes.length){
    const seen=new Set()
    for(const sample of [u,...trail]){
     for(const link of net.possible(u,target,sample,target)){
      if(seen.has(link.id))continue
      seen.add(link.id)
      for(const option of choices(u,target,sample,target,false,link)){
       const {program,info}=option,score=option.score-previousRisk.size*4
       results.push({kind:'hack',target,program,info,score,route:info.route,origin:sample===u?null:sample,
         d:0,path:[],risk:previousRisk.size,reason:info.name+' · '+info.via.name+(info.firewall?' · 防火墙 '+info.firewall:'')})
      }
     }
    }
   }
   const reach=networkRange(u,target),gap=dist(u,target)-reach
   // Keep the actual sample reference expected by the path validator.
   const old=gap>1e-8?trail.find(p=>dist(p,target)<=reach+1e-8):null
   let route=null
   if(gap<=1e-8||old)route={d:0,path:[],origin:old,risk:previousRisk.size}
   else if(gap<=budget+1e-8){
    // The nearest intersection of a straight ray and the target's control
    // area. Test alternate rays if a crate blocks the shortest approach.
    const theta=Math.atan2(target.y-u.y,target.x-u.x),len=dist(u,target)
    for(const offset of [0,.18,-.18,.38,-.38,.58,-.58,.8,-.8,1,-1,1.2,-1.2]){
     const h2=reach**2-(len*Math.sin(offset))**2
     if(h2<0)continue
     const d=len*Math.cos(offset)-Math.sqrt(h2)
     if(d>budget+1e-8)continue
     const a=theta+offset
     const next=approach({x:u.x+d*Math.cos(a),y:u.y+d*Math.sin(a),z:u.z||0})
     if(next&&(!route||next.risk<route.risk))route=next
     if(route?.risk===previousRisk.size)break
    }
   }
   if(!route)continue
   const origin=route.origin||route.path.at(-1)||u
   for(const option of choices(u,target,origin,target,false,{kind:'direct'})){
    const {program,info}=option
    const score=option.score-route.d*.65-route.risk*4
    const reason=info.name+' · '+(device(target)?'敌方黑客':target.traits.lt?'敌方中尉':target.type)+' · '+
      (route.risk?'预计暴露给 '+route.risk+' 人':'无额外火力威胁')
    results.push({kind:'hack',target,program,info,score,reason,...route,route:info.route})
   }
  }
  return results.sort((a,b)=>b.score-a.score)
 }
 const resetJob=u=>({kind:'reset',target:null,path:[],origin:null,program:null,d:0,score:20,reason:resettable(u)?'重启解除'+status(u):'重启抵抗通讯攻击',info:{sv:resetScore(u)}})
 function bestAI(u){
  if(!canReset(u))return null
  if(u.immB||u.isolated&&device(u))return resetJob(u)
  const job=capable(u)?plans(u)[0]:null
  if(job?.score>0)return job
  if(resettable(u)&&!engaged(u)&&!opponents(u).some(v=>!blocked(v,u)))return resetJob(u)
  return net.bestDevice(u,opponents(u))
 }
 function menu(u,submit,budget=u.move,trail=[],canSpeculate=!trail.length){
  if(!canReset(u))return
  const back=()=>menu(u,submit,budget,trail,canSpeculate)
  const launch=()=>pitcherPanel(ctx,net,u,trail,canSpeculate,submit,back)
  cyberPanel({u,submit,modal:ctx.$('modal'),open:ctx.popup,jobs:plans(u,budget,trail),reset:resetJob(u),
    net,clearJobs:net.clearJobs(u,trail),launch,enabled:!engaged(u)&&!u.immB&&!u.wall})
 }
 return {...net,capable,check,save,commit,clear,defense,plans,bestAI,menu,programName,firewall,status,canReset,resettable,resetSV:resetScore}
}

// No live unit, order, or declaration is changed by browsing the panel.
function cyberPanel({u,submit,modal,open,jobs,reset,net,clearJobs,launch,enabled}){
 const targets=[...new Set(jobs.map(j=>j.target))]
 let selected=jobs[0]||reset
 function draw(){
  const t=selected.target
  const onRoute=j=>j.target===t&&j.route.id===selected.route?.id
  const links=t?jobs.filter(j=>j.target===t&&j.program===selected.program):[]
  const navigation=links.some(j=>j.info.via)?'<div class="cyberActions">'+links.map((j,i)=>
   '<button data-cyber-route="'+i+'" aria-pressed="'+(j===selected)+'">'+(j.info.via?.name||'直连')+
   (j.route.kind==='enemy'?' · 借用敌网':'')+'</button>').join('')+'</div>':''
  const devices=net.hasPitcher(u)?'<button id="pitcherOpen" '+(!enabled||!net.remaining(u)?'disabled':'')+
   '>投射中继器 · '+net.remaining(u)+'/2</button>':''
  const clearance=clearJobs.map(j=>'<button data-cyber-node="'+j.nodeId+'">'+j.info.name+
   ' · B'+j.info.burst+' ≤ '+j.info.sv+'</button>').join('')
  const list=targets.map(v=>'<button data-cyber-target="'+v.id+'" aria-pressed="'+(v===t)+'">'+
   '<small>'+code(v)+'　'+v.type+(device(v)?' · 黑客':'')+'</small><b>'+v.name+'</b><span>BTS '+v.bts+'　'+(status(v)||'')+'</span></button>').join('')
  const cards=programs.map(id=>{
   const job=jobs.find(j=>onRoute(j)&&j.program===id)
   const title='<b>'+programName(id)+'</b>'
   if(!job)return '<button disabled>'+title+'<small>仅限可黑客目标或敌方黑客</small></button>'
   const i=job.info
   return '<button data-cyber-program="'+id+'" aria-pressed="'+(job===selected)+'">'+title+
    '<div>WIP '+i.sv+'　× '+i.burst+'</div><span>'+i.ammo+'　PS '+i.ps+'　过保 ≤ '+i.saveSV+' × '+(i.ammo==='DA'?2:1)+'</span>'+
    '<small>'+(t[i.effect]?'已有此状态 · ':'')+effectHelp[i.effect]+'</small></button>'
  }).join('')
  const route=selected.d>.0001?'前进 '+selected.d.toFixed(2)+'″':selected.origin?'沿途 '+selected.origin.d.toFixed(2)+'″ 处':'原地'
  const summary=t?
   '<div class="cyberReadout"><b>'+route+'　敌距 '+selected.info.range.toFixed(2)+'″</b>'+
   (selected.info.firewall?'　防火墙 '+selected.info.firewall+' · 过保 +3':'')+'<span class="'+(selected.risk?'red':'blue')+'">'+(selected.risk?'预计 '+selected.risk+' 人可反击':'预计无射击或黑客还击')+'</span></div>':
   '<p class="cyberReadout">'+(resettable(u)?'重启成功可同时解除'+status(u):'重启可对抗通讯攻击，不能躲避普通射击。')+'</p>'
  const none=!targets.length?(u.immB?'束缚 B 期间只能重启。':u.isolated?'孤立期间黑客设备停用。':capable(u)?'当前路线和剩余移动内没有可用目标。可先手动绕过障碍，再查看沿途攻击点。':'本单位没有可用的黑客设备。'):''
  open('<section id="cyberPanel"><small class="blue">电子战　/　'+code(u)+'　'+u.name+'　·　WIP '+u.wip+'</small>'+
   '<h2>'+(targets.length?'选择目标和程序':devices||clearance?'电子战 / 重启':'重启')+'</h2>'+
   (devices||clearance?'<div class="cyberActions">'+devices+clearance+'</div>':'')+
   (list?'<div class="cyberTargets">'+list+'</div>':'<p>'+none+'</p>')+
   navigation+(t?'<div class="cyberPrograms">'+cards+'</div>':'')+summary+
   '<div class="cyberActions"><button id="cyberReset" aria-pressed="'+(selected===reset)+'">重启 · WIP '+reset.info.sv+'</button>'+
   '<button id="cyberBack">返回</button><button id="cyberGo" class="hot">'+(t?'确认'+selected.info.name+' → '+t.name:'确认重启')+'</button></div>'+
   '<small>自身与友方中继器覆盖 8″ · 可借附近敌方中继攻击敌方黑客 · 每次命中分别过保。</small></section>')
  const panel=modal.querySelector('#cyberPanel')
  panel.querySelectorAll('[data-cyber-target]').forEach(el=>el.onclick=()=>{
   selected=jobs.find(j=>j.target.id===Number(el.dataset.cyberTarget));draw()
  })
  panel.querySelectorAll('[data-cyber-program]').forEach(el=>el.onclick=()=>{
   selected=jobs.find(j=>onRoute(j)&&j.program===el.dataset.cyberProgram);draw()
  })
  panel.querySelectorAll('[data-cyber-route]').forEach(el=>el.onclick=()=>{selected=links[Number(el.dataset.cyberRoute)];draw()})
  const pitch=panel.querySelector('#pitcherOpen')
  if(pitch)pitch.onclick=launch
  panel.querySelectorAll('[data-cyber-node]').forEach(el=>el.onclick=()=>{
   const j=clearJobs.find(j=>j.nodeId===el.dataset.cyberNode)
   modal.close();submit(j)
  })
  panel.querySelector('#cyberReset').onclick=()=>{selected=reset;draw()}
  panel.querySelector('#cyberBack').onclick=()=>modal.close()
  panel.querySelector('#cyberGo').onclick=()=>{modal.close();submit(selected)}
 }
 draw()
}
