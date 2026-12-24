// Built only by advanced-qa.cjs. The release bundle contains no seed override.
import {storyboard as auditFilm} from './cinema.js'
import {capacity as checkBudget} from './formation-vertical.js'
const audit=(ok,...data)=>{if(!ok)throw Error(data.join(' '))}
const redTeam=troops.filter(u=>u.side===1)
// Full unattended matches explicitly opt into automatic ARO.
manual.setMode('auto');humanActive=false
function fresh(seed){
 $('modal').close();end='';mode='map';enemy=false;round=1;phase=0;points=[0,0];clock=0;orders=0;queue=[];ai=null
 active=blueTeam[0];moved=0;left=0;used=false;returnAt=Infinity;plan=preview=report=null;records=[];logs=[]
 field.expire();cyber.resetBoard?.();medical.tokens.fill(4)
 for(const [i,u] of troops.entries()){
  const {tag,root,body,base,legs,id,camoMarker,linkRing}=u
  for(const k of Object.keys(u))delete u[k]
  Object.assign(u,{tag,root,body,base,legs,id,camoMarker,linkRing,z:0,hp:lineup[i].max,uses:0},lineup[i])
 }
 squads.reset();squads.deploy();field.deploy()
 orders=pool(0);paint()
 dice=n=>Array.from({length:n},()=>1+Math.floor(20*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)))
}
function unitSetup(...units){
 fresh(1);squads.reset()
 for(const u of troops){
  field.show(u)
  if(!units.includes(u)){u.hp=0;u.state='dead'}
 }
 for(const [i,u] of units.entries())Object.assign(u,{x:-4+3*i,y:21,z:0,privateOrder:false})
 orders=pool(0)
}
window.fixed=()=>{
 const [a,b,c,d,g,h,k,sm]=blueTeam,[p,q,r,j,v,w,l,t,m,n]=redTeam
 fresh(21)
 audit(orders===9&&d.privateOrder&&v.hidden&&!targets(k).includes(v),'HD orders')
 const deploymentPoint={x:v.x,y:v.y,z:v.z}
 audit(v.y+R<=-12&&can(v,deploymentPoint),'illegal red ambush')
 audit(vertical.climbs(c).jobs.length,'blue training climb')
 audit(vertical.climbs(m).jobs.length,'red training climb')
 audit(cyber.plans(k).length,'blue training hack')
 audit(field.smoke(sm,sm),'smoke UI origin')
 console.log('Initial',JSON.stringify([c,m,k,n].map(u=>[u.name,u.x,u.y,vertical.bestAI(u)?.kind])))
 unitSetup(b,r)
 field.enter(b);active=b;activate()
 audit(aro.shotInfo(aro.path[0],r),'marker may break cover')
 dice=n=>Array(n).fill(20);resolveOrder('idle')
 audit(b.camo&&report.rolls.some(x=>x.kind==='discover'),'marker not directly shot')
 audit(!field.discover(r,b),'discover lockout')
 enemy=true;audit(field.discover(r,b),'discover next turn')
 field.show(b);field.enter(b);enemy=false;audit(field.discover(r,b),'new marker')
 unitSetup(d,v);d.hidden=true;field.enter(v);orders=pool(0);active=d
 audit(orders===0&&usable(d)&&!targets(v).includes(d),'private only')
 activate();audit(d.camo&&!d.hidden&&!d.privateOrder&&orders===0,'HD activation')
 resolveOrder('idle')
 audit(report.rows[0].kind==='delay','marker delay')
 unitSetup(d,v);v.hidden=true;Object.assign(v,{x:d.x,y:d.y})
 audit(can(d,d),'hidden record must not block movement')
 audit(field.appearance(v,true)&&dist(d,v)>R*2,'occupied placement')
 unitSetup(b,p);field.enter(b);active=b;activate()
 const sv=calc(p,b).sv
 dice=n=>Array(n).fill(20);resolveOrder('shot',p)
 audit(!b.camo&&report.rows[0].sv===sv-3,'surprise bonus')
 unitSetup(sm,p);active=sm
 const job=field.smoke(sm,sm)
 audit(job&&field.screens(job,p,sm),'smoke ARO')
 let i=0;dice=n=>Array(n).fill(++i===1?10:2)
 perform(job)
 audit(field.zones.length===1&&blocked(sm,p)&&!blocked({...p,traits:{msv:true}},sm),'smoke/MSV')
 next();if(!enemy)startAI();audit(!field.zones.length,'expiry')
 unitSetup(sm,p,q);active=sm
 Object.assign(q,{x:4,y:22})
 let poolN=0;dice=n=>!n?[]:Array(n).fill([6,3,10,1][poolN++]||1)
 perform(field.smoke(sm,sm))
 audit(report.rolls.filter(x=>x.opposed).length===3&&!field.zones.length,'must win every smoke duel',JSON.stringify(report.rolls))
 // A sighted MSV2 attack through a cloud only opens the target's return lane.
 unitSetup(sm,l,a);field.place(field.smoke(sm,sm),sm)
 active=l;enemy=true;beginOrder(l)
 audit(aro.shotInfo(aro.path[0],sm),'MSV2 lane')
 const react=aro.choose(sm,'shot',sm)
 audit(['shot','dodge'].includes(react.kind),'return ARO into smoke',react.kind)
 if(react.kind==='shot')audit(react.sv===calc(sm,l).sv-6,'poor visibility')
 unitSetup(g,p);g.isolated=true;orders=pool(0);active=g;perform({kind:'reset'})
 audit(!usable(g)&&orders===0,'no extra spend')
 unitSetup(b,n);field.enter(b);b.holdAmbush=false;active=b;activate();resolveOrder('shot',n)
 audit(!b.camo&&report.rows[0].kind!=='discover','revealed marker can be reacted to')
 return 'deployment, visibility, reaction, delay, reveal, discovery, smoke, MSV, opposed dice, expiry, private orders'
}
window.full=seed=>{
 fresh(seed)
 let frames=0,checked=0,reactions=0,nDice=0
 const tactics=[{},{}]
 const add=(side,k)=>{const d=tactics[side];d[k]=(d[k]||0)+1}
 const hidden=new Set(troops.filter(t=>t.hidden))
 const auditLatest=()=>{
  if(checked===records.length)return
  audit(checked+1===records.length,'skipped report')
  checked=records.length
  const rr=records[0],f=rr.film,a=f.before[f.actor],side=a.side
  const scenes=auditFilm(f).scene.filter(s=>s.groups)
  let attack,saveCount=0
  for(const s of scenes){
    if(s.key==='roll'){attack=s;continue}
    const g=s.groups[0]
    audit(g.direct?f.rolls[g.sourceRoll]?.direct&&f.rolls[g.sourceRoll].id===g.from:attack&&s.exchange===attack.exchange&&attack.groups.some(r=>r.id===g.from&&(g.sourceRoll==null||g.sourceRoll===r.index)),'orphaned save',f.number)
    audit(s.impact.side===g.side&&s.pair[g.side]&&(g.nodeId||s.pair[g.side].id===g.id),'misplaced impact',f.number)
    saveCount++
  }
  audit(saveCount===f.saves.filter(g=>g.values.length).length,'dropped save',f.number)
  for(const t of hidden)if(!t.hidden){hidden.delete(t);add(t.side,'hidden')}
  if(a.camo)add(side,'camo')
  if(f.discovery?.combo)add(side,f.discovery.cancelled?'cancelled':f.discovery.bypass?'bypass':'tested')
  for(const r of f.rolls.filter(r=>r.kind==='hack'&&r.via)){
   audit(f.initialNodes.some(n=>n.id===r.via),'network used missing node')
   add(f.before[r.id].side,'relay')
   add(f.before[r.id].side,r.id===a.id?'relayActive':'relayARO')
  }
  if(f.travel==='formation'&&f.doubleMoveAt!=null)add(side,'doubleFormation')
  if(f.action==='pitcher'&&f.nodes.length>f.initialNodes.length)add(side,'deployed')
  if(f.action==='destroyRepeater'&&f.nodes.length<f.initialNodes.length)add(side,'destroyed')
  if(f.discovery?.cancelled)audit(!f.rolls.some(r=>r.id===a.id&&r.kind==='shot'&&r.to===f.discovery.id),'cancelled shot still rolled')
  for(const [id,p] of Object.entries(f.followers)){
   const member=troops[id]
   const first=p.find(t=>t.motion)?.motion||'move'
   const cap=checkBudget(member,first)+(f.doubleMoveAt==null||['jump','climb'].includes(first)?0:checkBudget(member,'move',first,true))
   audit(p.at(-1).d<=cap+.002,'overspent MOV',member.name,p.at(-1).d,first,cap)
  }
  if(f.action!=='camo')add(side,f.action)
  else add(side,'recamo')
  if(f.travel&&f.travel!==f.action)add(side,f.travel)
  if(Object.keys(f.followers).length)add(side,'fireteam')
  const observed=new Set()
  for(const r of rr.rows){
   if(r.kind==='none')continue
   audit(!observed.has(r.v.id)&&r.v.side!==side,'duplicate ARO')
   reactions++;observed.add(r.v.id);add(1-side,'aro-'+r.kind)
  }
  audit(Object.isFrozen(f)&&f.number===checked&&f.path[0].d===0,'bad film')
  for(const [i,p] of f.path.entries())if(i){
   const q=f.path[i-1]
   audit(Math.abs(p.d-q.d-Math.hypot(p.x-q.x,p.y-q.y,p.vault?0:p.z-q.z))<.00001,'path mismatch',p.d-q.d,p.x-q.x,p.y-q.y,p.z-q.z,p.motion,f.travel)
  }
  const shots=f.rolls.filter(r=>r.id===a.id&&r.kind==='shot')
  if(shots.length){
   audit(shots.reduce((n,r)=>n+(r.count??r.values.length),f.discovery?.cancelledB||0)===WEAPONS[troops[a.id].key].b,'total burst mismatch')
   audit(new Set(shots.map(r=>r.to)).size===shots.length&&shots.every(r=>r.origin.d===shots[0].origin.d&&r.origin.z===shots[0].origin.z),'split muzzle')
   if(shots.length>1)add(side,'splitFire')
  }
  if([f.path,...Object.values(f.followers)].some(p=>p.some(t=>t.vault||t.motion==='vault')))add(side,'vaulted')
  if(f.travel==='formation')for(const skill of ['jump','climb'])if([f.path,...Object.values(f.followers)].some(p=>p.some(t=>t.motion===skill)))add(side,'group-'+skill)
  for(const roll of [...f.rolls,...f.saves]){
   const all=roll.values.concat(roll.discarded||[])
   audit(all.every(n=>Number.isInteger(n)&&n>=1&&n<=20)&&Number.isFinite(roll.sv),'invalid D20',roll.kind,roll.sv)
   nDice+=all.length
   if(roll.kind==='shot'&&roll.id!==a.id){
    const shooter=troops[roll.id]
    const expected=roll.sf?3:shooter.skills?.some(skill=>skill.name==='Total Reaction')?shooter.primary.b:1
    audit((roll.count??roll.values.length)===expected,'reactive burst mismatch',shooter.name,expected,roll.values.length)
   }
   if(roll.kind==='hack'&&roll.stat==='BTS')audit(!roll.effect||roll.loss>0,'invalid BTS')
  }
  for(const u of troops){
   audit(!u.moving&&Number.isFinite(u.facing),'facing or move state',u.id)
   audit(Number.isFinite(u.z)&&u.hp>=0&&u.hp<=u.max,'unit',u.id)
   if(!present(u)||u.hidden||u.wall)continue
   audit(vertical.can(u,u),'unsupported base',u.id,u.name,u.x,u.y,u.z,'order',checked,f.action)
   for(const v of troops)if(v.id>u.id&&!v.hidden&&present(v)&&!v.wall&&Math.abs(u.z-v.z)<.1)
    audit(dist(u,v)>=2*R-.0001,'overlap',u.id,v.id,dist(u,v),checked)
  }
  audit(orders>=0&&medical.tokens.every(x=>x>=0&&x<=4),'negative pool')
 }
 const blueTurn=()=>{
  // One pass through the surviving blue roster. Alternate the first initiative
  // and priority so the red AI encounters several kinds of openings.
  const ids=[2,7,6,3,1,0,4,8,9,5],start=(seed+round)%ids.length
  for(const id of ids.slice(start).concat(ids.slice(0,start))){
   if(end||enemy)return
   const u=blueTeam[id]
   if(!usable(u))continue
   active=u
   if(u.offTable){
    if(round===1&&seed%2)continue
    const spot=aiDrop(u,dropEnv(u),blocked,n=>dice(n))
    if(!spot.length)continue
    arrive(u,spot);auditLatest();if(!end)next()
    continue
   }
   // Concealed teams sometimes hold fire to probe for enemy reactions.
   if(round===1&&seed%3===0&&u.hidden)continue
   if(round===1&&seed%3===0&&u.camo){
    u.holdAmbush=true
    if(activate()){
     walkActive(0,1,.15);resolveOrder('idle');auditLatest();if(!end)next()
    }
    continue
   }
   let job
   if(!u.immA&&!u.immB&&!engaged(u).length){
    if(lab&&u===blueTeam[2]&&round===1)job=vertical.climbs(u).jobs[0]
    if(!job&&u.smoke&&round===1)job=field.smoke(u,u)
    if(!job&&cyber.capable(u))job=cyber.plans(u)[0]
    if(!job&&round===1&&id===8)job=vertical.suggestions(u).find(j=>j.kind==='jump')
    if(!job&&round===1&&seed%3===0)job=field.finds(u)[0]
    if(lab&&round===1&&u===blueTeam[6]&&seed%4===0){
     const marker=field.finds(u)[0]?.target
     if(marker)job=field.combos(u,marker)[0]||job
    }
   }
   job??=pickTactic(u)
   if(job)perform(job,false,true)
   else {
    if(!activate())continue
    if(!aro.done){
     const path=route(u)
     for(const p of path){
      if(engaged(u).length||left<.001||targets(u).length&&seed%3===1)break
      const d=dist(u,p),k=Math.min(1,left/(d||1))
      const stepCost=step(u,(p.x-u.x)*k,(p.y-u.y)*k)
      left-=stepCost;moved+=stepCost;aro.scan()
      if(stepCost<.001)break
     }
     const victim=engaged(u)[0],lane=aro.lanes()[0]
     if(victim)resolveOrder('cc',victim)
     else if(lane)resolveOrder('shot',lane.v,lane.best.p,0,{bursts:distribute(u,lane.v,shotChoices(u,lane.best.p))})
     else resolveOrder('idle')
    }
   }
   if($('modal').open&&$('declareSkill'))$('declareSkill').click()
   audit(aro.done&&report,'unresolved action',u.name,job?.kind,round)
   auditLatest();if(!end)next()
  }
  if(!enemy&&!end)startAI()
 }
 while(!end&&frames++<20000){
  if(!enemy)blueTurn()
  else {clock+=.21;aiStep(.084);auditLatest()}
 }
 audit(end&&round<=5&&checked<=100,'stall',round,frames)
 return {seed,lab,outcome:end,points,rounds:round,orders:checked,reactions,dice:nDice,tactics}
}
