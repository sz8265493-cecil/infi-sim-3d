import * as SB from './faq-sim/speedball.js'
import {asCounter,commitHealth,ready,present} from './life.js'
import {reach,widthOf} from './scale.js'
import {clearFloor} from './operation.js'
import {pointRect} from './legacy.js'
const world=p=>({...p,x:p.x+24,y:p.y+24})
const copy=u=>({...asCounter(u),speedballItem:u.speedballItem})
export const itemName=u=>SB.ITEMS[u.speedballItem]?.name.split(' · ')[1]||''
export const shield=t=>t.speedballItem==='shield'?2:0
export function assist(u,v){
 const result=SB.support(copy(u),copy(v))
 if(!result.can)return result
 const item=itemName(u)
 return {can:true,commit(){
  const next=result.target
  if(u.speedballItem==='switch'){
   for(const k of ['immA','immB','isolated','stunned'])v[k]=false
  }else commitHealth(v,next)
  delete u.speedballItem
  return u.name+' 使用'+item+' · '+v.name
 }}
}
export function supplies(ctx,ring,roll){
 const {battle,scene,walls,troops,popup,$,field,log,paint,cyber}=ctx
 const s={phase:'play',team:0,pregame:battle.p,speedballTokens:battle.state.speedballTokens||[0,0],speedballs:[],units:[]}
 const meshes=new Map()
 const label=k=>SB.ITEMS[k].name.split(' · ')[1]
 const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 function refresh(){
  s.units=troops.filter(v=>present(v)&&!v.hidden).map(v=>world(asCounter(v)))
 }
 function drop(){
  if(!s.speedballDrop&&!SB.canRequest(s))return
  refresh()
  let message=''
  function draw(){
   const d=s.speedballDrop
   const fallback=d?.stage==='fallback'
   const text=!d?'选择第一枚补给':(d.index+1)+' / 2　'+label(d.pods[d.index].item)
   const first=!d?Object.keys(SB.ITEMS).map(k=>'<button data-item="'+k+'">'+label(k)+'</button>').join(' '):''
   const help=!d?'用掉 2 枚速球标记。选择第一枚物资后开始空投，第二枚投表决定。':fallback?'检定失败，请在己方部署区选择桌边位置，自动贴边。':'点击地图指定落点，分别按 PH 15 投掷 D20。金色圆盘表示已落地的补给。'
   const map='<svg viewBox="-24 -24 48 48" id="dropMap"><rect x="-24" y="-24" width="48" height="48" fill="#142635"/><rect x="-24" y="'+(battle.p.sides[0]==='north'?-24:12)+'" width="48" height="12" fill="#154a60"/>'+
    walls.map(w=>'<rect transform="translate('+w.cx+' '+w.cy+') rotate('+(-Math.atan2(w.sn,w.cs)*180/Math.PI)+')" x="'+(-w.w/2)+'" y="'+(-w.h/2)+'" width="'+w.w+'" height="'+w.h+'" fill="#5a656d" stroke="#b8c5c6" stroke-width=".09"/>').join('')+circle(0,0,.64,'#d49823')+
    troops.filter(u=>!u.hidden&&present(u)).map(u=>circle(u.x,u.y,widthOf(u),u.side?'#ff7054':'#5cdaff')).join('')+
    s.speedballs.map(o=>circle(o.x-24,o.y-24,SB.RADIUS,'#f8dd64')).join('')+'</svg>'
   popup('<section id="supplyPanel"><small class="gold">SPEEDBALL　/　速球后勤</small><h2>'+text+'</h2><p>'+help+'</p>'+(first||map)+'<p id="podNotice" class="gold">'+message+'</p><button id="pauseDrop">'+(d?'暂时收起':'取消')+'</button></section>')
   $('pauseDrop').onclick=()=>$('modal').close()
   for(const b of $('supplyPanel').querySelectorAll('[data-item]'))b.onclick=()=>{
    SB.request(s);s.speedballDrop.pods[0].item=b.dataset.item;paint();draw()
   }
   if(!d)return
   $('dropMap').onclick=e=>{
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform($('dropMap').getScreenCTM().inverse())
    if(fallback){
     const side=battle.p.sides[0]==='north'?-1:1
     p.y=side*(24-SB.RADIUS-.000001)
     p.x=Math.max(-22.91,Math.min(22.91,p.x))
    }
    const spot={x:p.x,y:p.y,z:Math.max(0,...walls.filter(w=>pointRect(p,w)<.00001).map(w=>w.height))}
    const bad=clearFloor({s:4},spot,walls)||field.zones.some(z=>Math.hypot(z.x-p.x,z.y-p.y)<=z.r+SB.RADIUS)&&'不能空投进烟区'||
      cyber.nodes?.some(n=>Math.hypot(n.x-p.x,n.y-p.y)<=SB.RADIUS+.53)&&'不能接触中继器'
    const check=SB.placement(s,world(spot),[],{failed:fallback})
    // Rotated roofs and stairs are checked in 3D. The 2D adapter sees a
    // supporting rectangle under this already checked footprint only.
    const terrain=spot.z?[{x:p.x+22,y:p.y+22,w:4,h:4,height:spot.z}]:[]
    const ok=spot.z?SB.placement(s,world(spot),terrain,{failed:fallback}):check
    if(bad||!ok.can){$('podNotice').textContent=bad||ok.reason;return}
    const die=fallback?0:roll(1)[0],result=SB.land(s,world(spot),die,terrain)
    if(!result.can){$('podNotice').textContent=result.reason;return}
    message=fallback?'改落己方桌边':'空投 '+die+' / 15　'+(result.failed?'失败':'成功')
    log(message)
    if(result.token){
     const o=result.token
     meshes.set(o.id,ring(scene,0xffd655,spot.x,spot.z+.035,spot.y,SB.RADIUS,.18))
     log(label(o.item)+' 落地 · '+o.x.toFixed(1)+'″ / '+o.y.toFixed(1)+'″')
    }
    if(!s.speedballDrop){$('modal').close();paint();return}
    if(d.stage==='chart'){
     const n=roll(1)[0];d.pods[1].item=SB.chart(n);d.stage='place'
     message+='　第二枚投表 '+n+' · '+label(d.pods[1].item);log('投表 '+n+' · '+label(d.pods[1].item))
    }
    draw()
   }
  }
  draw()
 }
 function pickup(u,path){
  if(!s.speedballs.length||u.side||u.speedballItem||!ready(u)||!path?.length||u.hidden)return
  const a=copy(u)
  const ids=SB.pickup(s,a,path.map(world))
  if(!ids.length)return
  u.speedballItem=a.speedballItem
  if(u.camo)field.show(u)
  for(const id of ids){
   const o=meshes.get(id);if(o){scene.remove(o);o.geometry.dispose();o.material.dispose();meshes.delete(id)}
  }
  log(u.name+' 拾取'+itemName(u))
 }
 function end(a,aro,rr){
  for(const u of troops){
   if(u.speedballItem==='shield'&&rr.saves.some(v=>v.id===u.id&&v.values.length)){log(u.name+' 纳米护盾已使用');delete u.speedballItem}
   if(u===a&&u.speedballEffect){
    if(u.speedballEffect.kind==='reload')cyber.reloadItem(u)
    SB.conclude({units:[u],order:{orderId:u.speedballEffect.orderId}})
   }
   if(u.side===a.side)pickup(u,u===a?aro.path:ctx.squads.paths()?.[u.id])
   if(rr.dodgePaths?.[u.id])pickup(u,rr.dodgePaths[u.id]);else if(u===a)pickup(u,[u])
  }
 }
 function extras(u,button){
  if(!u.speedballItem)return
  const c=copy(u),item=u.speedballItem
  if(!['overkill','jetpack'].includes(item))return
  for(const mode of item==='jetpack'?['jetpack']:['attack','reload']){
   const name=({jetpack:'启用喷气背包',attack:'火力 SR−1',reload:'回填投射器'})[mode]
   button(name,()=>{
    const r=SB.activate(s,c,mode)
    if(!r.can){$('notice').textContent=r.reason;return}
    for(const key of ['superJump','jetPropulsion','bsSaveMod','speedballEffect'])if(c[key]!=null)u[key]=c[key]
    delete u.speedballItem;log(u.name+' 下次出击 · '+name);paint()
   },false,mode==='jetpack'&&u.s!==2||mode==='reload'&&!cyber.hasPitcher(u))
  }
 }
 return {pending:()=>!!s.speedballDrop,available:()=>!!s.speedballDrop||SB.canRequest(s),pickup,drop,end,extras,
  aid(u,button,submit){
   if(!SB.ITEMS[u.speedballItem]?.short)return
   const vs=troops.filter(v=>v!==u&&v.side===u.side&&Math.hypot(v.x-u.x,v.y-u.y)<=reach(v,u)+.025&&assist(u,v).can)
   button(itemName(u),()=>{popup('<h2>'+itemName(u)+'</h2>'+vs.map(v=>'<button data-treat="'+v.id+'">'+v.name+'</button>').join(' ')+' <button id="noSupply">取消</button>')
    $('noSupply').onclick=()=>$('modal').close()
    for(const b of $('modal').querySelectorAll('[data-treat]'))b.onclick=()=>{$('modal').close();submit(troops[+b.dataset.treat])}
   },false,!vs.length)
  }}
}
