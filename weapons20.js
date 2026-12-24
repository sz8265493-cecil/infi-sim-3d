import {planSaves,finishSaves} from './rules2d/saves.js'
import {templateHits,teardrop,height,radius} from './rules2d/engine.js'
import shapes from './faq-sim/templates.json' with {type:'json'}
import {asCounter,present} from './life.js'
import {arm,gunLabel} from './army17.js'
import {reactiveBurst} from './combat.js'
import {shield} from './supply17.js'

export const templateName=w=>({small:'小水滴',large:'大水滴',circle:'圆形冲击'})[w.template]||''
export const ammoName=w=>w.viral?'病毒':w.mono?'单分子':w.sepsitor?'心控':w.save==='ARM and BTS'?'等离子':w.save==='ARM=0'?'K1':w.ammo
export const description=(w={})=>[templateName(w),w.direct?'自动命中':w.attr?.toUpperCase(),typeof ammoName(w)==='string'?ammoName(w):'',w.continuous?'持续伤害':''].filter(Boolean).join(' · ')
function munition(w,a,melee){
 let ammo=typeof w.ammo==='string'?w.ammo.toUpperCase().replaceAll('/','').replaceAll(' ',''):
   w.para?'PARA':w.stun?'STUN':w.em?'N+EM':(w.ap?'AP':'N')+(w.count===3?'+EXP':w.count===2?'+DA':w.shock?'+SHOCK':'')
 if(w.viral)ammo='VIRAL'
 if(w.save==='ARM=0')ammo=w.mono?'MONO':'K1'
 if(w.save==='ARM and BTS')ammo='PLASMA'
 const effects=[]
 if(!melee&&a.traits.shock&&!ammo.includes('SHOCK'))effects.push('shock')
 if(w.sepsitor)effects.push('sepsitor')
 if(w.props?.includes('State: Isolated'))effects.push('isolated')
 return {name:w.name,ammo,ps:w.ps,template:w.template,continuous:w.continuous,stun:w.stun,kind:melee?'cc':'shot',
  nonlethal:w.sepsitor||w.props?.includes('Non-lethal'),effects,saveAttribute:w.save?.startsWith('BTS')?'BTS':'ARM',
  srMod:melee?0:a.bsSaveMod||0}
}
function saveTarget(t){
 const immune=[...(t.equip||[]),...(t.skills||[])].filter(e=>e.name==='Immunity').flatMap(e=>e.mod)
 if(t.traits.immuneCrit)immune.push('Critical')
 if(t.traits.immuneBts)immune.push('BTS')
 return {...asCounter(t),name:t.name,arm:t.arm,bts:t.bts,immunities:immune,
  vulnerableViral:t.skills?.some(s=>s.name==='Vulnerability'&&s.mod?.includes('Viral'))}
}
function plan(a,t,w,hits,info,melee=false){
 const p=planSaves(saveTarget(t),hits,info.secondary||w.direct?0:info.sv,munition(w,a,melee),!!info.c&&!melee)
 for(const die of p.pending)if(die.stat!=='PH')die.sv+=shield(t)
 return p
}
const tag={immA:'束缚 A',immB:'束缚 B',isolated:'孤立',stunned:'眩晕',sepsitor:'心控',shock:'休克',shockViral:'病毒休克'}
export function resolveWeapon(a,t,w,hits,info,melee,roll){
 const p=finishSaves(plan(a,t,w,hits,info,melee),()=>roll(1)[0])
 const groups=[]
 for(const die of p.saves){
  let g=groups.find(g=>g.stat===die.stat&&g.sv===die.sv&&g.round===die.round)
  if(!g){
   g={id:t.id,from:a.id,weapon:gunLabel(w),ammo:ammoName(w),stat:die.stat,round:die.round,sv:die.sv,
    values:[],loss:0,damage:0,criticalSaves:0,para:!!w.para,direct:!!w.direct,secondary:!!info.secondary,friendly:info.friendly}
   groups.push(g)
  }
  g.values.push(die.die)
  if(die.critical)g.criticalSaves++
  if(die.fail){g.damage+=die.wounds;g.loss+=die.wounds||1;g.condition=die.effects.filter(e=>p.effects.includes(e)).map(e=>tag[e]).filter(Boolean).join(' + ')}
 }
 return {...p,groups}
}
export function area(a,t,from,w,troops,walls,offset=0){
 const p={...asCounter(a,from),prone:from.prone??a.prone},v=asCounter(t)
 const entry=shapes[w.template]
 let shape
 if(w.direct){
  const theta=Math.atan2(t.y-p.y,t.x-p.x)+offset*Math.PI/180,r=radius(p)
  const origin={x:p.x+r*Math.cos(theta),y:p.y+r*Math.sin(theta),z:(p.z||0)+height(p)*.6}
  const pitch=Math.atan2((t.z||0)+height(v)*.6-origin.z,Math.max(.0001,Math.hypot(t.x-p.x,t.y-p.y)-r))
  shape=teardrop(origin,theta,entry.length,entry.width,entry.poly,pitch)
 }else shape={kind:'circle',origin:{x:t.x,y:t.y,z:t.z||0},r:entry.diameter/2}
 const hits=[],friends=[],terrain=walls.stairs?[...walls,...walls.stairs.flatMap(s=>s.parts)]:walls
 for(const unit of troops){
  const u=unit.id===t.id?t:unit.id===a.id?{...a,...from}:unit
  if(!present(u)||u.hidden&&u.id!==t.id||u.id===a.id&&w.direct)continue
  const o=shape.origin,dx=u.x-o.x,dy=u.y-o.y
  if(Math.hypot(dx,dy)>(shape.r||shape.length)+radius(u)+.01)continue
  if(w.direct&&Math.abs(dx*Math.sin(shape.angle)-dy*Math.cos(shape.angle))>shape.width/2+radius(u)+.01)continue
  if(!templateHits(shape,asCounter(u),terrain))continue
  if(u.side===a.side||u.side===-1)friends.push(u.id)
  else hits.push(u.id)
 }
 return {hits,friends,shape,offset,can:hits.includes(t.id)&&!friends.length}
}
export function pickWeapon(a,t,from,calc,troops,walls,reactive=false){
 if(!a.ranged?.length||a.suppressive||a.stunned)return null
 let best=null
 for(const w of a.ranged){
  if(w.sepsitor&&!t.characteristics?.includes('Cube'))continue
  const info=calc({...a,...from,key:w.key,primary:w},t)
  if(info.r===null||!w.direct&&info.sv<=0)continue
  const blast=w.template?area(a,t,from,w,troops,walls):null
  if(blast&&!blast.can)continue
  const chance=w.direct?1:Math.min(1,info.sv/20)
  const n=reactive?reactiveBurst({...a,primary:w}):w.b
  const tasks=plan(a,t,w,[-1],info).pending
  let power=0
  for(const d of tasks){
   const fail=Math.min(1,Math.max(0,1-d.sv/20))
   const effect=d.effects.includes('immB')&&!t.immB?1.25:d.effects.includes('isolated')&&!t.isolated?.85:
    d.effects.includes('immA')&&!t.immA?.95:d.effects.includes('stunned')&&!t.stunned?.58:0
   power+=fail*(d.wounds+(d.continuous?fail*.7:0)+effect+(d.effects.includes('shock')&&!t.traits.immuneShock?.19:0))
  }
  const score=chance*n*(power+.06)*(1+.74*((blast?.hits.length||1)-1))*(w.direct?.82:1)
  if(!best||score>best.score)best={w,info,score,blast}
 }
 return best
}
export function autoWeapon(a,t,from,calc,troops,walls,reactive=false){
 const best=pickWeapon(a,t,from,calc,troops,walls,reactive)
 if(best){
  arm(a,best.w)
  const {w,info}=best
  a.weaponReason=gunLabel(w)+' '+description(w)+' · '+info.d.toFixed(1)+'″ · '+(info.c?'掩体':'开阔')+(w.template?' · 覆盖 '+best.blast.hits.length+' 人':'')
 }
 return best
}
