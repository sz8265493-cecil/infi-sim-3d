import {widthOf,reach,bodyHeight} from './scale.js'
// Independent short Move planning. Never move live units, spend an Order,
// reveal a hidden unit, or consume a die before committing a validated job.
import {present,ready} from './life.js'
import {coherent} from './rules2d/fireteams.js'
import {routeEditor} from './formation-ui.js'
import {capacity,fullAction,canContinue,resample,verticalPlan} from './formation-vertical.js'

const eps=1e-6
const distance=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y)
const point=u=>({x:u.x,y:u.y,z:u.z||0,wall:u.wall||null,wallSide:u.wallSide||null})
const angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI
const normalize=t=>((t+180)%360+360)%360-180
const facing=u=>u.facing??(u.side?90:-90)
const middle={x:0,y:0,z:0}
const metric=(a,b)=>Math.hypot(distance(a,b),(a.z||0)-(b.z||0))
const other=(p,q,u=p,v=q)=>(p.z||0)<(q.z||0)+(v.prone?3/25.4:bodyHeight(v))-eps&&(q.z||0)<(p.z||0)+(u.prone?3/25.4:bodyHeight(u))-eps

export function formationPlanner(ctx,members,declared=()=> 'move',spent=()=>false){
 const {troops}=ctx
 const visible=()=>troops.filter(v=>!v.hidden&&present(v))
 const contact=(u,v,p=u)=>u.side!==v.side&&!v.camo&&ready(v)&&other(p,v,u)&&distance(p,v)<=reach(u,v)+eps
 const budget=(u,second)=>second?spent(u)?0:capacity(u,'move',declared(u),true):u.move
 function immobile(u,all,skill='move',second=false){
   return second&&spent(u)?'整令已用':u.immA||u.immB?'束缚':u.wall&&skill!=='climb'?'挂墙':all.some(v=>contact(u,v))?'已接敌':''
 }
 function step(u,a,p,foes){
   if(Math.max(Math.abs(p.x),Math.abs(p.y))>24-widthOf(u)+eps||distance(p,middle)<.64+widthOf(u)-eps)return null
   let next
   if(ctx.vertical?.stepPoint)next=ctx.vertical.stepPoint(a,p,u)
   else if(ctx.can?.(u,p)===false)return null
   else next={...p,z:a.z}
   if(!next||distance(next,p)>eps||ctx.cyber?.blocks?.(u,next))return null
   for(const v of foes){
     if(!other(next,v,u))continue
     const width=reach(u,v),d=distance(next,v)
     if(d<width+(v.camo?.001:-eps))return null
     // A segment skimming an enemy may enter and leave contact between
     // samples. Reject such a cut, but allow a tangent terminal point.
     if(d>width+.051)continue
     const x=next.x-a.x,y=next.y-a.y
     const k=((v.x-a.x)*x+(v.y-a.y)*y)/(x*x+y*y||1)
     if(k>0&&k<1&&Math.hypot(a.x+k*x-v.x,a.y+k*y-v.y)<=width+eps)return null
   }
   return point(next)
 }
 function segment(u,start,b,foes){
   const len=distance(start,b)
   const n=Math.ceil(len/(ctx.walls?.stairs?.length ? .03 : .05))
   let prev=start,cost=0
   const out=[]
   for(let i=1;i<=n;i++){
     const p={x:start.x+(b.x-start.x)*i/n,y:start.y+(b.y-start.y)*i/n}
     if(foes.some(v=>contact(u,v,prev)))return {error:'已接敌，不能继续移动',at:prev}
     const q=step(u,prev,p,foes)
     if(!q){
       const vault=ctx.vertical?.vaultSegment?.(u,start,b)
       if(vault?.path)return resample(ctx,u,start,vault,foes,'vault')
       return {error:vault?.error||'穿过障碍、敌方底座或桌边',at:p}
     }
     cost+=metric(prev,q)
     out.push(q)
     prev=q
   }
   return {out,cost,end:prev}
 }
 function trace(u,settings,all,foes,second,skill){
   const origin=point(u),fixed=immobile(u,all,skill,second),points=settings?.points||[]
   const row={u,origin,fixed,points,end:origin,route:[origin],budget:budget(u,second),distance:0,facing:facing(u),kind:fixed?'idle':'move'}
   if(second&&skill!=='move'){row.error='第二段不能另选跳跃或攀爬';return row}
   if(['jump','climb'].includes(skill))return verticalPlan(ctx,row,settings,skill,foes)
   if(skill!=='move'||settings?.kind&&!['move','idle'].includes(settings.kind)){row.error='全组必须选择同类技能';return row}
   if(settings?.kind==='idle'){row.kind='idle';return row}
   if(fixed){
     if(points.length||settings?.facing!=null&&normalize(settings.facing-facing(u)))row.error=fixed+' · 只能待机'
     return row
   }
   let heading=facing(u)
   for(const p of points){
     const d=distance(row.end,p)
     if(!Number.isFinite(d)||d>48){row.error='无效路点';break}
     if(d<eps)continue
     const seg=segment(u,row.end,p,foes)
     if(seg.error){row.error=seg.error;row.invalid=seg.at;break}
     heading=angle(row.end,p)
     row.distance+=seg.cost
     row.route.push(...seg.out)
     row.end=seg.end
     if(row.distance>row.budget+eps){row.error='超出 MOV '+(row.distance-row.budget).toFixed(2)+'″';row.invalid=p;break}
   }
   if(!row.error&&ctx.vertical?.can&&!ctx.vertical.can(u,row.end))row.error='终点不能完整支撑底座'
   row.facing=normalize(settings?.facing??heading)
   if(!Number.isFinite(row.facing))row.error='朝向无效'
   return row
 }
 function sync(row,total){
   // Stretch the shorter tracks by holding existing samples. Every corner,
   // even a 180-degree reversal, survives to the LoF scan and replay.
   const steps=row.route.length-1
   const path=[]
   let prev=row.origin,dir=facing(row.u),previous=0
   for(let i=1;i<=total;i++){
     const j=Math.round(steps*i/total),q=row.route[j]
     if(distance(prev,q)>eps)dir=angle(prev,q)
     const cost=j===previous?0:q.cost??metric(prev,q)
     path.push({...q,motion:q.motion||row.kind,cost,facing:i===total?row.facing:dir})
     prev=q;previous=j
   }
   row.path=path
 }
 function plan(actor,orders={},second=false,units=members(actor,second)){
   const all=visible(),foes=all.filter(v=>v.side!==actor.side)
   const skill=orders.skill||'move'
   const rows=units.map(u=>trace(u,orders[u.id],all,foes,second,skill))
   if(rows.length<2)return {rows,error:'请先组建火力组'}
   const others=all.filter(v=>!units.includes(v))
   const length=Math.max(1,...rows.map(r=>r.route.length-1))
   const warnings=[]
   for(const r of rows){
     sync(r,length)
     const block=others.find(v=>other(r.end,v,r.u)&&distance(r.end,v)<reach(r.u,v)-eps)
     if(block&&!r.error)r.error='终点与'+(block.camo?'迷彩标记':block.name)+'重叠'
     for(const b of rows){
       if(b===r||!other(r.end,b.end,r.u,b.u))continue
       if(distance(r.end,b.end)<reach(r.u,b.u)-eps&&!r.error)r.error='终点与'+b.u.name+'重叠'
     }
     const a=rows[0]
     if(r!==a&&!coherent({...r.u,...r.end},{...actor,...a.end})){
       r.out=true;warnings.push(r.u.name+' 结束时可能脱组')
     }
   }
   const invalid=rows.find(r=>r.error)
   if(invalid)return {rows,warnings,error:invalid.u.name+' · '+invalid.error}
   if(!(orders.hold&&skill==='move'&&!second)&&!rows.some(r=>r.distance>eps||Math.abs(normalize(r.facing-facing(r.u)))>eps))return {rows,warnings,error:'选成员后点击地图添加路点，或原地转向'}
   const paths=Object.fromEntries(rows.map(r=>[r.u.id,r.path]))
   const memberFirst=Object.fromEntries(rows.map(r=>[r.u.id,r.kind]))
   const whole=Object.fromEntries(rows.map(r=>[r.u.id,fullAction(r.kind)]))
   const reason='火力组分进 · '+rows.map(r=>r.u.name+' '+(r.kind==='idle'?'待机':r.distance.toFixed(1)+'″')).join(' / ')
   return {rows,warnings,job:{kind:'formation',skill,memberFirst,whole,short:canContinue(memberFirst),second,path:paths[actor.id],paths,reason}}
 }
 function planMenu(actor,submit,second=false,options){
   const units=members(actor,second)
   if(units.length<2||!submit)return false
   routeEditor(ctx,units,orders=>plan(actor,orders,second,units),submit,
      skill=>skill==='move'?decide(actor,units,second):verticalOrders(actor,units,skill),second,options)
   return true
 }

 // Try short detours as well as straight advances. Reject a path at the first
 // obstruction and retain each valid prefix as a possible covered firing spot.
 function choices(u,all,foes,goals,second){
   const max=budget(u,second)
   const start=point(u)
   const moves=[{end:start,points:[],cost:0}]
   if(immobile(u,all,'move',second))return moves
   const seen=new Set()
   function ray(from,yaw,budget){
     const delta={x:Math.cos(yaw),y:Math.sin(yaw)}
     let prev=from.end,spent=0
     while(spent<budget-.14){
       const d=Math.min(.56,budget-spent)
       const q={x:prev.x+delta.x*d,y:prev.y+delta.y*d}
       let seg=segment(u,prev,q,foes)
       // A low wall blocks the next short probe but not necessarily a
       // longer segment ending beyond it. Test several possible landings.
       if(seg.error&&ctx.vertical?.vaultSegment&&spent<budget-1){
         for(let ahead=1.05;ahead<budget-spent+eps;ahead+=.52){
           const b={x:prev.x+delta.x*ahead,y:prev.y+delta.y*ahead}
           const crossing=ctx.vertical.vaultSegment(u,prev,b,budget-spent)
           if(!crossing)break
           if(crossing.error)continue
           const route=resample(ctx,u,prev,crossing,foes,'vault')
           if(!route.error){seg=route;break}
         }
       }
       if(seg.error||spent+seg.cost>budget+eps)break
       spent+=seg.cost;prev=seg.end
       const key=Math.round(prev.x*4)+':'+Math.round(prev.y*4)
       if(!seen.has(key)&&(!ctx.vertical?.can||ctx.vertical.can(u,prev))){
         seen.add(key);moves.push({points:[...from.points,prev],end:prev,cost:from.cost+spent})
       }
     }
   }
   const forward=angle(start,middle)*Math.PI/180
   for(let j=0;j<20;j++)ray(moves[0],forward+j*Math.PI/10,max)
   const turns=moves.slice(1).filter(v=>v.cost>=1.08&&v.cost<=max-.55)
     .sort((a,b)=>distance(a.end,middle)-distance(b.end,middle))
   const used=[]
   for(const p of turns){
     if(used.some(q=>distance(q,p.end)<1.17))continue
     used.push(p.end)
     const yaw=angle(p.end,middle)*Math.PI/180
     for(const a of [0,.79,-.79])ray(p,yaw+a,max-p.cost)
     if(used.length===7)break
   }
   return moves.filter(m=>!goals.some(v=>other(v,m.end,v,u)&&distance(v,m.end)<reach(u,v)-eps))
 }
 function decide(actor,units,second=false){
   if(units.length<2)return null
   const all=visible(),foes=all.filter(v=>v.side!==actor.side)
   const hostiles=foes.filter(v=>ready(v)&&!v.camo)
   if(!second&&immobile(actor,all))return null
   const selected=[],orders={}
   for(const u of units){
     const leader=u===actor,lead=selected[0]
     const goals=[...selected,...all.filter(v=>!units.includes(v)||units.indexOf(v)>units.indexOf(u))]
     const possible=choices(u,all,foes,goals,second)
     let best=null,value=-Infinity
     for(const m of possible){
       const p={...u,...m.end}
       if(!leader&&!coherent(p,lead))continue
       if(leader&&units.slice(1).some(v=>distance(v,p)>8+reach(u,v)+budget(v,second)-.02))continue
       const d=distance(p,middle)
       let score=(distance(u,middle)-d)*1.07+(d<2.73?3.7:0)-m.cost*.061
       let lane=0,target=null,closest=Infinity,threat=null
       for(const t of hostiles){
         const gap=distance(p,t)
         if(gap<closest){threat=t;closest=gap}
         const sight=ctx.geometry||ctx.blocked
         if(!sight||sight(t,p))continue
         const covered=!!ctx.cover?.(t,p),mod=ctx.calc?.(p,t)
         const shot=mod?.r===null?0:(mod?.sv??10)*.21
         const risk=ctx.inArc?.(t,p)===false?0:covered?.24:1.3
         score-=risk*(leader?.58:1.28)
         if(shot>lane){lane=shot;target=t}
       }
       score+=lane*(leader?1.5:.38)
       if(!leader){
         const gap=distance(lead,p)
         score-=Math.abs(gap-3.35)*.42
         const same=Math.hypot((p.x-u.x)-(lead.x-actor.x),(p.y-u.y)-(lead.y-actor.y))
         if(same<.78)score-=1.3
         if(selected.some(v=>distance(v,p)<2.05))score-=1.45
       }
       if(score>value){
         value=score
         best={...m,facing:immobile(u,all,'move',second)?facing(u):angle(p,target||threat||middle)}
       }
     }
     if(!best)return null
     orders[u.id]={points:best.points,facing:immobile(u,all,'move',second)?facing(u):Math.round(best.facing)}
     selected.push({...u,...best.end})
   }
   if(!selected.some((v,i)=>distance(v,units[i])>.12))return null
   return orders
 }
 // AI only. Player choices are never expanded into routes for other members.
 function verticalOrders(actor,units,skill,forced=null){
   const v=ctx.vertical
   if(!v||units.length<2)return null
   const all=visible(),foes=all.filter(u=>u.side!==actor.side&&ready(u)&&!u.camo)
   const orders={skill},ends=[]
   for(const u of units){
     const leader=u===actor
     let chosen=null,best=-Infinity
     const climb=skill==='climb'
     const hang=leader&&forced?.path.at(-1).wall?forced.path.at(-1).z:null
     const suggested=immobile(u,all,skill)?[]:climb?v.climbs(u,true,hang).jobs:
       leader&&forced?[forced]:v.suggestions(u,false)
     for(const [i,j] of suggested.entries()){
       const end=j.path.at(-1)
       if(leader&&forced&&metric(end,forced.path.at(-1))>.002)continue
       if(ends.some(p=>other(p,end,p,u)&&distance(p,end)<reach(u,p)-eps))continue
       if(!leader&&!coherent({...u,...end},ends[0]))continue
       if(units.slice(ends.length+1).some(p=>other(p,end,p,u)&&distance(p,end)<reach(u,p)-eps))continue
       let score=(distance(u,middle)-distance(end,middle))*.9+(end.z-u.z)*.57
       let threat=null,gap=Infinity
       for(const foe of foes){
         const d=distance(end,foe)
         if(d<gap){threat=foe;gap=d}
         if(!ctx.geometry||ctx.geometry(foe,{...u,...end}))continue
         score+=ctx.inArc?.(foe,end)===false?.8:-.45
       }
       if(end.wall)score-=1.5
       if(u.wall&&!end.wall)score+=3
       if(!leader)score-=Math.abs(distance(ends[0],end)-3)*.27
       if(score>best){
         best=score
         const p={...point(end),via:j.via}
         chosen={points:[p],hang,choice:climb?i:undefined,facing:Math.round(angle(end,threat||middle))}
       }
     }
     if(!chosen&&leader&&forced)return null
     if(chosen)orders[u.id]=chosen
     ends.push({...u,...chosen?.points[0]})
   }
   return orders
 }
 function expand(actor,job){
   if(!['jump','climb'].includes(job?.kind))return job
   const units=members(actor)
   if(units.length<2)return job
   const orders=verticalOrders(actor,units,job.kind,job)
   if(!orders)return job
   const planned=plan(actor,orders,false,units)
   if(planned.job)return planned.job
   const alone=plan(actor,{skill:job.kind,[actor.id]:orders[actor.id]},false,units)
   return alone.job||job
 }
 function planAI(actor,second=false){
   const units=members(actor,second)
   if(!second&&units.some(u=>u.wall)){
     const jobs=verticalOrders(actor,units,'climb')
     if(jobs){
       const joint=plan(actor,jobs,false,units)
       if(joint.job)return joint.job
     }
   }
   const orders=decide(actor,units,second)
   if(!orders)return null
   const result=plan(actor,orders,second,units)
   return result.warnings?.length?null:result.job||null
 }
 return {plan,planAI,planMenu,expand}
}
