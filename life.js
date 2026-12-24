import {apply,chooseSurvival} from './rules2d/states.js'
// Remaining VITA/STR is never used as an implicit bonus Wound.
export const ready=u=>!!u&&(u.hp>0||u.state==='nwi')
export const down=u=>u?.state==='unconscious'||u?.state==='unconscious2'
export const present=u=>!!u&&!u.offTable&&(ready(u)||down(u))
export const statusName=u=>({unconscious:'昏迷',unconscious2:'昏迷 II',nwi:'不怕疼',dead:'阵亡'})[u?.state]||''

// The 2D rules store STR Unconscious II as -1. HUD and AI always see >= 0.
export function asCounter(u,p=u){
 const state=u.state==='normal'?[]:[u.state]
 for(const k of ['immA','immB','isolated','targeted','stunned'])if(u[k])state.push(k)
 if(u.camo)state.push('camouflaged')
 if(u.hidden)state.push('hiddenDeployment')
 return {id:u.id,team:u.side,offTable:!!u.offTable,x:p.x,y:p.y,z:p.z??u.z??0,s:u.s,hp:u.state==='unconscious2'?-1:u.hp,maxhp:u.max,attribute:u.stat,
  wip:u.wip,ph:u.ph,bs:u.bs,states:state,prone:down(u)||!!u.prone,type:u.type,
  doctor:u.traits.doctor,medikit:u.traits.medikit,cube:!!u.characteristics?.includes('Cube'),
  remotePresence:u.traits.remote,nwi:u.traits.nwi,shockImmune:u.traits.immuneShock,
  limitedCover:u.traits.limited,facing:u.facing,visor360:!!(u.traits.visor360||u.moving||u.camo||!Number.isFinite(u.facing)),ftLevel:u.ftLevel||0,wall:u.wall,
  camouflage:u.traits.camo,markerGeneration:u.markerGeneration||0,discoverFailures:u.discoverFailures,
  sixthSense:u.traits.sixth,msv:u.traits.msv?2:0,mim:u.traits.mim,xVisor:u.traits.visor,albedo:u.traits.albedo}
}
export function commitHealth(u,next){
 if(down(u))u.prone=false
 u.state=next.states.find(k=>['dead','nwi','unconscious','unconscious2'].includes(k))||'normal'
 u.hp=Math.max(0,next.hp)
}
export function incapacitate(u,n,shock=false){
 if(!n||u.state==='dead')return
 const next=asCounter(u)
 apply(next,n,shock?['shock']:[])
 if(next.pendingChoice)chooseSurvival(next,u.useNwi!==false?'nwi':null)
 commitHealth(u,next)
}
export function lossLabel(old,u){
 return u.name+' '+u.stat+' '+old.hp+' → '+u.hp+(statusName(u)?' · '+statusName(u):'')
}
