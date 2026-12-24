import {validateAllocations,ARMS} from './rules2d/combat.js'
import {asCounter} from './life.js'
import {shotSD} from './combat.js'
import {WEAPONS} from './legacy.js'

// The imported validator owns complete Burst, uniqueness and Special Dice.
// Leave the old weapon catalogue untouched for its fixtures. Register the two
// selected Army modes missing from it with their actual range bands.
for(const key of ['multi','marksman'])if(!ARMS[key]){
 const w=WEAPONS[key]
 ARMS[key]={name:w.name,modes:[{...w,id:'hit',kind:'bs',saves:1}]}
}
export function allocation(a,first,parts,infoAt){
 const full=WEAPONS[a.key].b
 const items=parts??[{target:first,count:full,sd:shotSD(a)}]
 if(!Array.isArray(items)||!items.length||items.length>full||items[0]?.target!==first)return null
 const pools=new Map(),units=[],allocations=[],sdTargets=[]
 for(const item of items){
  if(!item?.target||!Number.isInteger(item.count)||item.count<1||!Number.isInteger(item.sd??0)||item.sd<0||item.sd>shotSD(a))return null
  const {target,count,sd=0}=item,info=infoAt(target)
  if(!info)return null
  pools.set(target,{target,count,sd,info:{...info}})
  allocations.push({targetId:target.id,burst:count})
  sdTargets.push(...Array(sd).fill(target.id))
  units.push(asCounter(target))
 }
 // Geometry was checked at the same 3D point for every target above.
 if(parts){
  if(!ARMS[a.key]&&a.key.startsWith('army')) ARMS[a.key]={name:a.gun,modes:[{...a.primary,id:'hit',kind:'bs',saves:a.primary.count}]}
  const active={...asCounter(a),bsSpecialDice:Number(!!a.traits.sd)}
  const ok=validateAllocations({active,weapon:a.key,modeId:'hit',terrain:[],units,allocations,sdTargets},{declaration:false})
  if(!ok.can||ok.total!==full||sdTargets.length!==shotSD(a))return null
 }
 return pools
}
const label=v=>v.camo?'迷彩标记':(v.side?'R':'B')+String(v.slot+1).padStart(2,'0')+' '+v.name
// Keep a majority on the priority target. A second exposed shooter is worth
// pinning if the accuracy loss is modest. Do not spend a pool on a blind lane.
export function distribute(a,primary,candidates){
 const full=WEAPONS[a.key].b,one=candidates.find(c=>c.target===primary)
 if(!one)return
 const rank=c=>c.info.sv+(c.threat?3:0)+(c.target.hp===1?1:0)
 const other=candidates.filter(c=>c!==one&&c.info.sv>=8&&rank(c)>=one.info.sv-4)
   .sort((b,c)=>rank(c)-rank(b))[0]
 if(!other||full<2||one.info.sv<6)return
 const n=full===4&&rank(other)>=rank(one)-1?2:1
 return [{target:primary,count:full-n,sd:shotSD(a)},{target:other.target,count:n,sd:0}]
}
export function burstMenu(ctx,u,point,candidates,first,previous,submit,combo=false){
 const {$,popup}=ctx,b=WEAPONS[u.key].b,sd=shotSD(u)
 const rows=candidates.map(({target,info,pair})=>({target,info,pair,count:0,sd:0}))
 function set(parts){
  for(const r of rows){
   const match=parts?.find(c=>c.target===r.target)
   r.count=parts?(match?.count||0):r.target===first?b:0
   r.sd=parts?(match?.sd||0):r.target===first?sd:0
  }
 }
 set(previous)
 function paint(){
  const left=b-rows.reduce((n,r)=>n+r.count,0),extra=sd-rows.reduce((n,r)=>n+r.sd,0)
  const adjust=(r,i,k,total,free)=>'<span class="burstCounter"><button data-op="'+i+'-'+k+'-dec" '+(!r[k]?'disabled':'')+' aria-label="减少'+(k==='sd'?'特殊骰':'子弹')+'">−</button><b>'+(k==='sd'?'SD ':'B')+r[k]+'</b><button data-op="'+i+'-'+k+'-inc" '+(!free||k==='sd'&&!r.count?'disabled':'')+' aria-label="增加'+(k==='sd'?'特殊骰':'子弹')+'">+</button></span>'
  const partial=left||extra
  popup('<section id="burstPanel"><small class="blue">BURST　/　'+u.name+'　·　'+u.gun+'</small><h2>'+(combo?'发现后分配射击':'分配射击')+'　<span class="gold">B'+b+(sd?' + '+sd+' SD':'')+'</span></h2>'+
   '<p>同一射击点 '+(point?.d||0).toFixed(2)+'″　·　先减后加，分完再确认。'+(sd?'额外骰只在指定目标的骰池里掷出并弃一颗。':'')+(combo?'发现失败只取消对标记的分配。':'')+'</p>'+
   '<div class="burstList">'+rows.map((r,i)=>'<div class="burstRow '+(r.count?'chosen':'')+'"><div><b>'+label(r.target)+'</b><small>'+r.info.d.toFixed(1)+'″ · '+(r.info.c?'掩护':'无掩护')+(r.info.risk?' · 误伤风险':'')+' · BS ≤ '+r.info.sv+(r.pair?'<br>'+r.pair:'')+'</small></div>'+adjust(r,i,'count',b,left)+(sd?adjust(r,i,'sd',sd,extra):'')+'</div>').join('')+'</div>'+
   '<p class="'+(partial?'gold':'blue')+'">'+(partial?'剩余 '+left+' 发'+(sd?'，剩余 '+extra+' 颗 SD':''):'已分完　'+rows.filter(r=>r.count).map(r=>label(r.target)+' × '+r.count).join('　'))+'</p>'+
   '<footer><button id="burstBack">返回</button><button id="burstAuto">建议分配</button>'+(!combo?'<button id="burstHold" '+(partial?'disabled':'')+'>标记后继续走</button>':'')+'<button id="burstConfirm" class="hot" '+(partial?'disabled':'')+'>确认并结算</button></footer></section>')
  for(const btn of $('burstPanel').querySelectorAll('[data-op]'))btn.onclick=()=>{
   const [i,k,dir]=btn.dataset.op.split('-'),r=rows[i],y=$('burstPanel').querySelector('.burstList').scrollTop
   r[k]+=dir==='inc'?1:-1
   if(!r.count)r.sd=0
   paint();$('burstPanel').querySelector('.burstList').scrollTop=y
  }
  $('burstBack').onclick=()=>$('modal').close()
  $('burstAuto').onclick=()=>{set(distribute(u,first,candidates));paint()}
  const accept=hold=>{
   if(partial)return
   const parts=rows.filter(r=>r.count>0).map(({target,count,sd})=>({target,count,sd}))
   $('modal').close();submit(parts,hold)
  }
  if(!combo)$('burstHold').onclick=()=>accept(true)
  $('burstConfirm').onclick=()=>accept(false)
 }
 paint()
}
