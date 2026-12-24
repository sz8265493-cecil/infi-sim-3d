// Decide matching declarations before any attack dice or bonus dice. The
// active player may choose a different target for each Fireteam member.
import * as FT from './rules2d/fireteams.js'
import {ready} from './life.js'
const names={cc:'近战',shot:'射击',dodge:'闪避',reset:'重启',discover:'发现',hack:'黑客攻击',lookOut:'警告'}
const groupSkill=r=>['smoke','pitcher','destroyRepeater'].includes(r.action)?'shot':r.action
const free=u=>ready(u)&&!u.immA&&!u.immB&&!u.wall&&!u.hidden&&!u.camo
const best=rs=>rs.slice().sort((a,b)=>b.sv-a.sv||b.v.cc-a.v.cc)[0]
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')

export function squadResponse(ctx,s,person){
 const {troops,R=12.5/25.4}=ctx
 let open=false,saved=null
 const active=(a,b)=>a.id!==b.id&&free(a)&&Math.hypot(a.x-b.x,a.y-b.y)<=2*R+.0001&&Math.abs((a.z||0)-(b.z||0))<.03
 const ccSupport=(a,target)=>troops.filter(u=>u!==a&&u.side===a.side&&active(u,target)).length
 function groups(rows){
   const reactions={},cc=new Map()
   for(const r of rows){
     if(!r.v||!r.kind||['none','delay','idle'].includes(r.kind))continue
     // The leader's auto-pick, manual choices and the majority tally must
     // use the same key even if the BS Attack is a smoke grenade.
     reactions[r.v.id]={id:r.v.id,action:groupSkill({action:r.kind})}
     if(r.kind==='cc'&&r.prey&&active(r.v,r.prey)){
       if(!cc.has(r.prey.id))cc.set(r.prey.id,[])
       cc.get(r.prey.id).push(r)
     }
   }
   return {reactions,choices:FT.aroGroups(s,reactions,groupSkill),cc}
 }
 const defaultAction=({f,counts,majority,rows})=>majority||rows.find(r=>r.id===f.leaderId)?.action||
   Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0]
 function askARO(rows,accept){
   if(saved||!ctx.popup||!ctx.$||!accept)return false
   if(open)return true
   const {choices,cc}=groups(rows)
   const ties=choices.filter(g=>!g.f.team&&!g.majority&&Object.keys(g.counts).length>1)
   const fights=[...cc.entries()].filter(([,rs])=>rs.length>1&&!rs[0].v.side)
   if(!ties.length&&!fights.length)return false
   const modal=ctx.$('modal')
   open=true
   const renderTie=({f,counts,rows})=>{
     const opts=Object.keys(counts).map(k=>{
       const different=rows.filter(r=>r.action!==k)
       const lost=different.some(r=>r.id===f.leaderId)||f.members.length-different.length<2
       const note=lost?'火力组解散':different.map(r=>person(r.id).name).join('、')+' 脱组'
       return '<option value="'+k+'">'+names[k]+'　·　'+esc(note)+'</option>'
     }).join('')
     const who=rows.map(r=>(r.id===f.leaderId?'★ ':'')+person(r.id).name+' · '+names[r.action]).join('　／　')
     return '<label><b>'+esc(f.label)+'</b><small>'+esc(who)+'</small><select data-ft-aro="'+f.id+'"><option value="">选择组反应</option>'+opts+'</select></label>'
   }
   const renderFight=([id,rs])=>'<label><b>近战主攻　·　目标 '+esc(person(id).name)+'</b><small>选择一人投骰，其他参战者每人提供 1 点连射。</small><select data-ft-cc="'+id+'">'+
      rs.map(r=>'<option value="'+r.v.id+'" '+(r===best(rs)?'selected':'')+'>'+esc(r.v.name)+' · CC ≤ '+r.sv+'</option>').join('')+'</select></label>'
   ctx.popup('<section id="ftResponse"><small>反应轮　/　掷骰前</small><h2>协调反应</h2>'+
     (ties.length?'<p>没有一种技能获得过半数。选定组反应后，其余成员仍各自反应，但会立即脱组。队长脱组或只剩一人时整组解散。</p>':'')+
     ties.map(renderTie).join('')+fights.map(renderFight).join('')+
     '<footer><button id="ftAuto">采用建议</button><button id="ftAccept" class="hot">确认反应</button></footer></section>')
   const options=[...modal.querySelectorAll('select[data-ft-aro]')]
   const update=()=>ctx.$('ftAccept').disabled=options.some(el=>!el.value)
   options.forEach(el=>el.onchange=update)
   update()
   function finish(auto){
     if(!open)return
     saved={teams:{},cc:{}}
     if(!auto){
       for(const el of options)saved.teams[el.dataset.ftAro]=el.value
       for(const el of modal.querySelectorAll('[data-ft-cc]'))saved.cc[el.dataset.ftCc]=Number(el.value)
     }
     open=false
     modal.removeEventListener('cancel',cancel)
     modal.close()
     accept()
   }
   function cancel(e){e.preventDefault();finish(true)}
   modal.addEventListener('cancel',cancel)
   ctx.$('ftAuto').onclick=()=>finish(true)
   ctx.$('ftAccept').onclick=()=>finish(false)
   return true
 }
 function resolve(rows){
   const {reactions,choices,cc}=groups(rows)
   const decisions={}
   for(const g of choices){
     const pick=saved?.teams[g.f.id]
     decisions[g.f.id]=!g.majority&&g.counts[pick]?pick:defaultAction(g)
   }
   const events=FT.resolveAROs(s,reactions,groupSkill,decisions).map(line=>
     line.replace(/组技能 (\w+) 不同/g,(_,k)=>'组技能「'+(names[k]||k)+'」不同'))
   for(const [target,rs] of cc){
     const chosen=rs.find(r=>r.v.id===saved?.cc[target])||best(rs)
     chosen.ccSupport=rs.length-1
     for(const r of rs)if(r!==chosen){
       r.support=true;r.kind='none';r.why='近战支援 '+chosen.v.name+' +1 B'
       events.push(r.v.name+' '+r.why)
     }
   }
   saved=null
   return events
 }
 return {askARO,resolve,get pending(){return open},reset(){saved=null;open=false},ccSupport}
}
