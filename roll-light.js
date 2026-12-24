// The film is the source of truth. All colors, arcs and sweeps depend on its
// local time, never a timer or a second roll. No decision colors before reveal.
import {critical} from './legacy.js'
const tau=Math.PI*2
const clamp=v=>Math.min(1,Math.max(0,v))
const ease=v=>1-(1-clamp(v))**3
const motion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
const theme=(ink,rgb,icon)=>({ink,rgb,icon})
const paint={
 blue:theme('#79dfff','43,170,255','hit'),
 red:theme('#ff9b82','255,93,71','hit'),
 crit:theme('#ffdf84','255,186,42','crit'),
 guard:theme('#69f7cf','40,236,185','guard'),
 loss:theme('#ff7881','255,48,83','break'),
 status:theme('#ffb869','255,147,44','break'),
 cancel:theme('#efbd8e','240,151,87','cancel'),
 miss:theme('#acbdd0','116,144,172','miss'),
 neutral:theme('#bdcedd','139,172,207','neutral')
}
const team=side=>side?paint.red:paint.blue
const treatment=g=>g.kind==='medikit'?'命中':'成功'
const passive=k=>['dodge','reset','discover','smoke'].includes(k)
export function describeDice(slot){
 const kept=[...(slot.kept||[])]
 return slot.values.map(v=>{
  if(slot.medical)return kept.length?treatment(slot):'失败'
  if(slot.save)return v<=slot.sv?'挡下':'未过'
  if(v>slot.sv)return '失败'
  const n=kept.indexOf(v)
  if(n<0)return '抵消'
  kept.splice(n,1)
  if(critical(v,slot.sv))return '暴击'
  return passive(slot.kind)?'成功':'命中'
 })
}
export function faceLight(label,side){
 switch(label){
  case '暴击':return paint.crit
  case '挡下':case '成功':return paint.guard
  case '未过':return paint.loss
  case '失败':return paint.miss
  case '抵消':return paint.cancel
  default:return team(side)
 }
}
export function revealLight(s,t){
 if(t<0)return null
 const first=s.groups[0],winner=s.groups.find(b=>b.kept?.length)
 let side=winner?.side??first.side,tone,title,small
 if(first.save){
  const blocked=!first.loss,status=s.impact?.kind==='condition'
  tone=blocked?paint.guard:status?paint.status:paint.loss
  title=blocked?'挡下':status?'生效':'受创'
  small=first.kind==='hack'?'BTS 检定':first.para?'束缚检定':'护甲过保'
 }else if(!winner){
  side=s.opp?null:first.side
  tone=paint.miss;title=s.opp?'平手':'失败'
  small=s.opp?'对抗检定':s.medical?'医疗检定':'普通检定'
 }else{
  const labels=describeDice(winner),crit=labels.includes('暴击')
  tone=faceLight(crit?'暴击':labels.find(v=>v==='命中'||v==='成功'),side)
  title=crit?'暴击':s.opp?'胜出':labels.includes('命中')?'命中':'成功'
  small=s.opp?(side?'红方':'蓝方')+'胜出':s.medical?'医疗检定':'普通检定'
  if(s.opp&&!crit)small=side?'红方':'蓝方'
 }
 const quiet=!!motion?.matches
 return {tone,side,title,small,quiet,alpha:quiet?1:ease(t/.2),pulse:quiet?0:Math.sin(Math.PI*clamp(t/.65)),age:t}
}
function path(g,points,close=false){
 g.beginPath();for(const [i,p] of points.entries())i?g.lineTo(...p):g.moveTo(...p)
 if(close)g.closePath()
}
function line(g,p){path(g,p);g.stroke()}
function circle(g,x,y,r,a=0,b=tau){
 g.beginPath();g.arc(x,y,r,a,b);g.stroke()
}
function haze(g,x,y,r,p,alpha){
 const color='rgba('+p.rgb+','
 const grad=g.createRadialGradient(x,y,0,x,y,r)
 grad.addColorStop(0,color+alpha+')');grad.addColorStop(1,color+'0)')
 g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r)
}
// All result marks are paths so they work without an icon font.
function emblem(g,x,y,r,type){
 g.save();g.translate(x,y);g.scale(r,r)
 g.lineCap='round';g.lineJoin='round';g.lineWidth=.23;g.strokeStyle=g.fillStyle
 if(type==='crit'){
  const ps=Array.from({length:16},(_,i)=>{
   const a=tau*i/16,l=i%2?.29:i%4?.65:1.07
   return [Math.sin(a)*l,Math.cos(a)*l]
  })
  path(g,ps,true);g.fill()
 }else if(type==='hit'){
  circle(g,0,0,.68)
  for(let n=0;n<4;n++){line(g,[[.48,0],[1,0]]);g.rotate(Math.PI/2)}
  g.beginPath();g.arc(0,0,.2,0,tau);g.fill()
 }else if(type==='guard'||type==='break'){
  path(g,[[0,-.98],[.84,-.65],[.72,.28],[0,.98],[-.72,.28],[-.84,-.65]],true);g.stroke()
  if(type==='guard')line(g,[[-.36,-.04],[-.09,.23],[.38,-.28]])
  else line(g,[[.24,-.87],[-.19,-.1],[.18,-.04],[-.16,.74]])
 }else if(type==='cancel'){
  circle(g,0,0,.79);line(g,[[-.54,.54],[.54,-.54]])
 }else if(type==='miss'){
  line(g,[[-.65,-.65],[.65,.65]]);line(g,[[-.65,.65],[.65,-.65]])
 }else for(const k of [-1,1])line(g,[[-.79,.26*k],[.79,.26*k]])
 g.restore()
}
// Tint only the relevant half. Team colors remain on the dice and nameplates.
export function stageLight(g,s,w,h,k,fx){
 const y=h*.585
 g.save()
 const mid=w*.5
 if(fx?.side!=null){
  const x=mid*fx.side,center=x+mid/2
  g.save();g.beginPath();g.rect(x,0,mid,h);g.clip()
  g.globalAlpha=fx.alpha
  const wash=g.createLinearGradient(0,h*.06,0,h*.88)
  for(const [v,a] of [[0,'00'],[.43,'0a'],[.67,'39'],[1,'00']])wash.addColorStop(v,fx.tone.ink+a)
  g.fillStyle=wash;g.fillRect(x,0,mid,h)
  if(fx.pulse)haze(g,center,y,w*.29,fx.tone,.13*fx.pulse)
  g.restore()
  if(s.opp){
   const off=fx.side===0?mid:0
   const shade=g.createLinearGradient(0,h*.07,0,h*.515)
   shade.addColorStop(0,'#05111c00');shade.addColorStop(.56,'#03091964');shade.addColorStop(1,'#03091900')
   g.fillStyle=shade;g.fillRect(off,0,mid,h*.58)
  }
 }
 const rule=g.createLinearGradient(0,y,0,h*.905)
 rule.addColorStop(0,'#a9cbe822');rule.addColorStop(.4,'#a9cbe849');rule.addColorStop(1,'#a9cbe800')
 g.fillStyle=rule;g.fillRect(mid-.5,y,1,h*.319)
 for(let j=1;j<12;j++){
  const len=(j%3?2:4)*k
  g.fillRect(mid-len,y+h*.025*j,2*len,1)
 }
 g.restore()
}
export function outcomeRing(g,x,y,r,light,k){
 if(!light)return
 const {tone,alpha,pulse,side}=light
 g.save();g.translate(x,y);g.globalAlpha=alpha
 haze(g,0,0,r*1.5,tone,.22+pulse*.18)
 g.shadowColor=tone.ink;g.shadowBlur=8*k;g.strokeStyle=tone.ink;g.fillStyle=tone.ink
 g.lineWidth=1.7*k
 circle(g,0,0,r*.895)
 if(pulse>.02){
  g.globalAlpha=pulse*.5;circle(g,0,0,r*(1+clamp(light.age/.65)*.62));g.globalAlpha=alpha
 }
 if(side!=null){
  g.scale(side?1:-1,1)
  for(let i=0;i<2;i++){
   g.globalAlpha=alpha*(i?.48:1)
   const q=r+12*k+i*8*k+pulse*5*k
   path(g,[[q,-8*k],[q+5*k,-8*k],[q+11*k,0],[q+5*k,8*k],[q,8*k],[q+6*k,0]],true);g.fill()
  }
 }
 g.restore()
}
export function dieAura(g,x,y,r,p,a,t){
 if(!a)return
 const bright=p.icon==='crit',broken=p.icon==='break',dim=['cancel','miss'].includes(p.icon)
 const quiet=motion?.matches,burst=quiet?0:Math.sin(Math.PI*clamp(t/.58))
 g.save();g.translate(x,y);g.globalAlpha=a
 if(!dim)haze(g,0,0,r*1.72,p,(bright?.64:.41)+burst*.22)
 g.strokeStyle=p.ink;g.fillStyle=p.ink
 g.lineWidth=Math.max(1,r*.036)
 if(!dim){
  const spin=quiet?0:.47*ease(t/.44)
  g.shadowColor=p.ink;g.shadowBlur=bright?9:4
  for(let i=0;i<3;i++)circle(g,0,0,r*1.03,i*tau/3+spin,i*tau/3+spin+1.72)
  if(bright)for(let j=0;j<18;j++){
   g.rotate(tau/18)
   g.fillRect(-.85,r*1.095,1.7,r*(j%3?.052:.129))
  }
  if(burst&&(bright||broken)){
   g.globalAlpha=burst*.91
   for(let j=0;j<14;j++){
    g.rotate(2.4)
    const length=r*(.07+(j%4)*.052)
    g.fillRect(-1,r*(1+ease(t/.58)*(.18+.085*(j%5))),1.9,length)
   }
  }
 }else if(p.icon==='cancel'){
  g.setLineDash([r*.2,r*.14]);g.globalAlpha=a*.64;circle(g,0,0,r*1.02)
 }
 g.restore()
}
export function dieLabel(g,x,y,r,label,p,a){
 if(!a)return
 const fs=Math.min(15,r*.385),w=Math.min(r*2.03,fs*4.48),h=fs*1.58
 const solid=!['miss','cancel'].includes(p.icon)
 g.save();g.translate(x,y);g.globalAlpha=a
 path(g,[[-w/2+4,-h/2],[w/2,-h/2],[w/2-4,h/2],[-w/2,h/2]],true)
 g.fillStyle=solid?p.ink:'#0a1323';g.fill()
 if(!solid){g.strokeStyle=p.ink+'ac';g.lineWidth=1;g.stroke()}
 g.fillStyle=solid?'#061324':p.ink
 emblem(g,-fs*1.27,0,fs*.483,p.icon)
 g.font='800 '+fs+'px system-ui,"PingFang SC",sans-serif'
 g.fillText(label,fs*.54,.2,fs*2.13)
 g.restore()
}
export function readout(g,w,y,k,fx,summary){
 const p=fx?.tone||paint.neutral
 const mid=w*.5,h=19*k,fs=18*k
 g.save()
 g.globalAlpha=fx?(.66+.34*fx.alpha):1
 g.font='750 '+fs+'px system-ui,"PingFang SC",sans-serif'
 const textW=Math.min(w*.66,g.measureText(summary).width)
 const r=textW/2+(fx?43:34)*k
 const rail=g.createLinearGradient(w*.046,0,w*.954,0)
 for(const [t,a] of [[0,'00'],[.43,'b0'],[.57,'b0'],[1,'00']])rail.addColorStop(t,p.ink+a)
 g.fillStyle=rail;g.fillRect(w*.046,y,mid-r-w*.046,1);g.fillRect(mid+r,y,mid-r-w*.046,1)
 g.translate(mid,y)
 path(g,[[-r+10*k,-h],[r,-h],[r-10*k,h],[-r,h]],true)
 const fill=g.createLinearGradient(-r,0,r,0)
 fill.addColorStop(0,p.ink+'0d');fill.addColorStop(.5,p.ink+'28');fill.addColorStop(1,p.ink+'0d')
 g.fillStyle=fill;g.fill();g.strokeStyle=p.ink+'69';g.lineWidth=1;g.stroke()
 g.fillStyle=p.ink
 for(const d of [-1,1]){
  g.save();g.scale(d,1);g.transform(1,0,-.26,1,0,0)
  for(let j=0;j<3;j++){g.globalAlpha=1-j*.29;g.fillRect(r+2*k+j*7*k,-6*k,3*k,12*k)}
  g.restore()
 }
 if(fx)emblem(g,-textW/2-8*k,0,9*k,p.icon)
 g.fillStyle=fx?'#fff':p.ink
 g.fillText(summary,fx?10*k:0,0,textW)
 g.restore()
}
