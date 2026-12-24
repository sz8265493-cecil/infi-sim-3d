import {asCounter,down,ready} from './life.js'
import {penalty,failures} from './rules2d/friendly-fire.js'
import {coupDeGrace} from './rules2d/combat.js'

// Only the connected engagement at the chosen target can cause stray hits.
// Do not pull the moving shooter's endpoint back into an earlier shot.
export function crossfire(u,target,engaged){
 const queue=[target],visited=new Set(queue),allies=[]
 for(const t of queue)for(const v of engaged(t)){
  if(v===u||v.immA||v.immB||visited.has(v))continue
  visited.add(v);queue.push(v)
  if(v.side===u.side)allies.push(v)
 }
 if(!allies.length)return null
 const ids=allies.sort((a,b)=>b.hp-a.hp||b.arm-a.arm).map(t=>t.id)
 const group={id:target.id,engagedAllies:{[u.side]:ids}}
 return {ids,group,mod:penalty({team:u.side},group)}
}
export function stray(u,part){
 const risk=part.info.risk
 if(!risk)return []
 return failures([{actor:asCounter(u),target:risk.group,mode:{kind:'bs'},dice:part.row.values,sv:part.row.sv}])
}
export function confirmRisk(ctx,u,parts,go){
 const entries=parts.filter(p=>p.info?.risk)
 if(!entries.length){go({});return}
 const {$,popup,troops}=ctx
 const options=entries.map(({info,target,count})=>{
  const ids=info.risk.ids
  const select=Array.from({length:count},(_,i)=>'<label>第 '+(i+1)+' 次失手　<select data-stray="'+target.id+'">'+ids.map(id=>'<option value="'+id+'">'+troops[id].name+'</option>').join('')+'</select></label>').join('')
  return '<div class="frayChoices"><b>'+target.name+'　·　B'+count+'　·　射入近战 '+info.risk.mod+'</b>'+select+'</div>'
 }).join('')
 popup('<section id="fray"><small class="gold">CLOSE COMBAT　/　'+u.name+'</small><h2>射线穿过友军近战</h2><p>每名卷入的友军使射击 −6。每颗超过成功值的保留骰都会误伤友军。被对抗抵消的成功骰不会误伤。</p><p>预先指定每次失手的受击者，掷骰后按顺序应用。</p>'+options+'<footer><button id="frayBack">取消</button> <button class="hot" id="frayGo">接受风险并射击</button></footer></section>')
 $('frayBack').onclick=()=>$('modal').close()
 $('frayGo').onclick=()=>{
  const choices={}
  for(const el of $('fray').querySelectorAll('select'))(choices[el.dataset.stray]??=[]).push(+el.value)
  $('modal').close();go(choices)
 }
}
export function canFinish(a,t){
 return !!(ready(a)&&down(t)&&a.side!==t.side&&Math.abs(a.z-t.z)<.03&&coupDeGrace(asCounter(a),asCounter(t),{kind:'cc'}))
}
export function finishPlan(ctx,aro,u,max,ai=false){
 if(!ready(u)||u.immA||u.immB||u.wall||aro.engaged(u).length)return
 return ctx.troops.filter(t=>t.side!==u.side&&down(t)&&!t.hidden).map(t=>{
  const p=aro.approach(u,t,max)
  if(!p)return
  const cost=ctx.dist(u,p)
  if(ai&&(cost>Math.min(max,2)||ctx.living(t.side).some(v=>!v.hidden&&!v.camo&&!ctx.blocked(v,{...u,...p}))))return
  return {kind:'finish',target:t,path:cost>.00001?[{...p,z:u.z}]:[],cost,reason:'接触昏迷者'}
 }).filter(Boolean).sort((a,b)=>a.cost-b.cost)[0]
}
