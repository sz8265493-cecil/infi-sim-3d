let draw=false,events=[],time=0
const original=troops.map(({x,y})=>({x,y}))
function check(test,text){if(!test)throw Error(text)}
function tick(n=1){while(n--)frame(time+=50)}
window.recordEvent=(u,k,react,c)=>events.push([u.side,k==='shot'?u.key:k,react,c,u.id])
function reset(seed){
medical.tokens.fill(4)
report=null;plan=preview=null;options=[];returnAt=Infinity;records=[];swift=false;for(let u of troops){u.fall=null;u.slide=null;u.swing=null}
let rng=seed*1123
let random=()=>((rng=Math.imul(1664525,rng)+1013904223>>>0)/4294967296)
dice=n=>Array.from({length:n},()=>1+Math.floor(random()*20))
$('modal').close();end='';mode='map';focus=null;active=troops[1];round=1;orders=teamSize;enemy=false;ai=null;points=[0,0];keys={};start=true;events=[];logs=[]
troops.forEach((u,i)=>{Object.assign(u,original[i]);u.hp=u.max;u.state='normal';u.useNwi=true;u.immA=false;u.root.rotation.y=u.side?pi:0})
paint();tick(10)}
// Independent extraction from CB Army 7.26351.308. These values are test
// oracles only. No live API access and no imported production lineup data.
// unit, option, primary, BS, CC, ARM, PH, VITA/STR, MOV, WIP, BTS, points, SWC
const expectedLists=[
 [[150,16,'hmg',13,19,4,14,2,6,13,6,45,1],
  [130,4,'spitfire',13,19,4,14,2,6,13,3,52,1.5],
  [124,1,'combi',11,15,1,10,1,4,13,0,10,0],
  [131,7,'hmg',14,19,5,14,2,6,14,6,59,1.5],
  [1246,3,'combi',13,18,3,11,1,4,13,3,24,0],
  [137,1,'combi',11,15,1,10,1,4,13,0,14,0],
  [1756,1,'combi',12,14,3,10,1,6,13,6,23,.5],
  [1752,6,'combi',12,22,3,13,2,6,13,3,25,0],
  [1840,1,'combi',13,17,3,11,1,4,13,3,22,0],
  [125,1,'hmg',12,18,1,10,1,4,13,6,26,1]],
 [[6,3,'hmg',14,22,4,14,2,4,13,6,32,1.5],
  [27,5,'spitfire',14,23,4,13,2,6,13,3,33,0],
  [1560,1,'combi',12,15,1,10,1,4,12,0,11,0],
  [1489,8,'spitfire',14,23,5,14,2,6,13,9,45,1],
  [1815,3,'marksman',14,22,5,14,2,6,13,6,54,0],
  [1487,1,'combi',13,21,2,11,1,6,13,3,20,0],
  [771,3,'multi',13,19,2,11,1,4,13,3,27,0],
  [30,6,'spitfire',13,22,3,14,2,6,13,3,29,1.5],
  [43,5,'spitfire',13,21,3,11,1,4,13,3,31,1.5],
  [24,5,'combi',12,18,1,10,1,4,13,3,18,.5]]
]
function validateRoster(){
 const keys=['unitId','optionId','key','bs','cc','arm','ph','max','move','wip','bts','points','swc']
 for(const u of troops){
   const expected=expectedLists[u.side][u.slot]
   for(const [index,key] of keys.entries()){
     check(u[key]===expected[index],u.name+' '+key+' expected '+expected[index]+', found '+u[key])
   }
   check(u.hp===u.max&&u.state==='normal'&&ready(u),'initial state '+u.name)
   const primaryId=[[3,157,33,2,33,33,33,33,33,2],[2,74,33,74,169,33,41,74,74,33]][u.side][u.slot]
   const ccId=[[6,5,5,10,5,5,71,8,5,71],[11,11,5,11,11,10,5,11,7,5]][u.side][u.slot]
   const ps=[[5,6,7,5,7,7,7,6,7,5],[5,6,7,6,5,7,7,6,6,7]][u.side][u.slot]
   check(u.factionId===[201,103][u.side]&&u.groupId===1&&u.s===2,'faction/group/silhouette '+u.name)
   check(u.primary.id===primaryId&&u.ccw.id===ccId&&u.shotPS===ps,'army weapons '+u.name)
   check(u.ap===[3,157,169,41].includes(primaryId),'ammo '+u.name)
   check(u.stat===(!u.side&&u.slot===6?'STR':'VITA'),'wounds/structure '+u.name)
   check(u.move+u.second===8,'movement '+u.name)
 }
 if(teamSize===10)for(const side of [0,1]){
   const group=troops.filter(v=>v.side===side)
   check(group.filter(u=>u.traits.lt).length===1,'one lieutenant '+side)
   check(group.reduce((n,u)=>n+u.points,0)===300,'300 points '+side)
   check(group.reduce((n,u)=>n+u.swc,0)===[5.5,6][side],'SWC '+side)
 }
}
window.verify=()=>{
reset(1);validateRoster()
for(let u of troops){
check(can(u,u)&&Math.abs(u.y)>=12+R,'illegal spawn '+u.name)
check(Math.abs(u.base.children[0].geometry.parameters.radiusBottom*50.8-25)<1e-6,'base')
check(u.root.visible,'missing unit');let top=new T.Box3().setFromObject(u.root,true).max.y
check(Math.abs(top*25.4-40)<.01,'height '+top*25.4)
const path=route(u);check(path.length&&dist(path.at(-1),center)<2.3,'unreachable '+u.name)
}
check(armorSave(troops[0],troops[7],true)===11&&armorSave(troops[3],troops[7],true)===13,'AP cover')
for(let unit of blueTeam){reset(1);active=unit;activate();check(left===unit.move,'first MOV');sprint();check(left===8,'double MOV')}
reset(1)
for(let [gun,bands] of Object.entries({hmg:[[8,-3],[16,0],[32,3],[48,-3]],combi:[[16,3],[32,-3],[48,-6]],spitfire:[[8,0],[24,3],[32,-3],[48,-6]],multi:[[16,3],[32,-3],[48,-6]],marksman:[[8,-3],[24,3],[40,-3],[48,-6]]})){
bands.forEach(([d,m],i)=>{check(rangeMod(gun,d)===m&&rangeMod(gun,d+.001)===(bands[i+1]?.[1]??null),'range '+gun+d)})
}
let a=troops[1];check(!can(a,{x:24-R+.001,y:20})&&can(a,{x:24-R,y:20}),'map edge')
check(!can(a,{x:a.x,y:a.y-0.1})===false,'walk')
check(!can(a,troops[2])&&!can(a,center)&&!can(a,{x:14,y:5}),'collision')
check(blocked({x:14,y:0},{x:14,y:10}),'building')
check(cover({x:4,y:9},troops[2])&&!cover({x:4,y:9},{x:4,y:12.61}),'low box contact')
troops[2].y=13.2
let contactTest=troops[2];step(contactTest,0,-.34);step(contactTest,0,-.34);check(cover({x:4,y:9},contactTest)&&can(contactTest,contactTest),'snap into cover');reset(1)
check(critical(14,14)&&resolveDice([14],14,[12],12).tie&&resolveDice([12,6],14,[8],12).a[0]===12,'dice')
activate();aim();let f=focus;cycle();check(focus!==f,'tab');back();sprint();aro.scan();aim();check(mode==='field'&&left===8,'sprint')
keys.KeyW=true;tick(42);if(aro.firstDone&&!report){sprint();keys.KeyW=true;tick(14)}check(Math.abs(moved-8)<.001,'move '+moved);next()
check(orders===teamSize-1,'order')
reset(5)
for(let i=0;i<3;i++){Object.assign(troops[1],{x:-1.5,y:0});closeRound()}
check(points[0]===3&&end==='夺取中继站','blue capture')
reset(6);Object.assign(troops[5],{x:1.5,y:0});Object.assign(troops[1],{x:-1.5,y:0})
for(let i=0;i<5;i++)closeRound()
check(end==='双方战平','contested')
reset(7);round=5;Object.assign(troops[4],{hp:0,state:'dead'});closeRound();check(end==='夺取中继站','tiebreak')
reset(8);for(let i=0;i<3;i++){Object.assign(troops[5],{x:1.5,y:0});closeRound()}
check(end==='中继站失守','red capture')
reset(9)
return troops.map(u=>[u.name,targets(u).length])
}
window.showWeapon=i=>{
reset(i+90);active=troops[i];activate()
if(!targets(active).length){let path=route(active);for(let b of path){Object.assign(active,b);if(targets(active).length)break}}
aro.scan();aim();check(mode==='aim','no target '+i);tick(25);draw=true;tick();draw=false
const summary=[active.name,active.x,active.y,focus.name,calc(active,focus)]
window.fireTest=()=>{shoot();check(events.some(e=>!e[2]&&e[1]===troops[i].key),'weapon')}
return summary}

// Replay each order from its original dice, including simultaneous damage and path AROs.
function auditFilms(seed,draws){
 const stats={orders:records.length,medicalOrders:0,medicalDice:0,revivals:0,medikitMisses:0,medicalRerolls:0,treatmentDeaths:0,medicalARO:0,rolls:0,actionDice:0,discarded:0,nwi:0,dead:0,reactions:0,opposedPairs:0,hits:0,criticalHits:0,saveGroups:0,saveDice:0,failedSaves:0,hpLost:0,knockouts:0}
 const attack=k=>k==='shot'||k==='cc'
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i])
 const expectedTokens=[4,4]
 stats.doubleMoves=0
 let hp=troops.map(u=>u.max),states=troops.map(()=>'normal'),cursor=0
 check(records.length,'no orders seed '+seed)
 for(let [index,rr] of [...records].reverse().entries()){
  const assert=(ok,msg)=>check(ok,'seed '+seed+' order '+(index+1)+' '+msg)
  const f=rr.film
  assert(f&&Object.isFrozen(f)&&f.number===index+1,'missing or mutable film')
  const {before,after,actor,target,action,rolls,saves}=f
  assert([before,after].every(list=>list.length===troops.length&&list.every((u,i)=>u.id===i&&u.name===troops[i].name&&u.side===troops[i].side&&u.slot===troops[i].slot&&[u.x,u.y,u.rot].every(Number.isFinite))),'unit snapshots')
  assert(same(hp,before.map(u=>u.hp))&&same(states,before.map(u=>u.state))&&ready(before[actor]),'initial hp or status')
  assert(dist(f.path.at(-1),before[actor])<1e-6,'endpoint')
  assert(f.path[0].d===0&&f.path.every((p,i)=>!i||Math.abs(p.d-f.path[i-1].d-dist(p,f.path[i-1]))<1e-6),'travel')
  const care=rr.medical
  assert(!!care===['doctor','medikit','contactKit'].includes(action),'medical report missing or extraneous')
  if(care)assert(f.medical===care&&Object.isFrozen(f.medical),'medical replay snapshot')
  const travel=f.path.at(-1).d,mover=troops[actor]
  if(f.doubleMoveAt===null)assert(travel<=mover.move+.0001,'excess movement '+travel)
  else{
    const first=f.doubleMoveAt,second=travel-first
    assert(Number.isFinite(first)&&first>=0&&first<=mover.move+.0001,'first MOV '+first+' / '+mover.move)
    assert(second>=-.0001&&second<=mover.second+.0001,'second MOV '+second+' / '+mover.second)
    assert(action==='idle','double move cannot also '+action)
    stats.doubleMoves++
  }
  const a=before[actor],main=rolls.find(r=>r.id===actor),lines=rr.rows.filter(r=>r.kind!=='none')
  const ids=before.filter(u=>u.side!==a.side&&ready(u)).map(u=>u.id)
  assert(same(ids,rr.rows.map(r=>r.v.id)),'missing observer')
  assert(rr.actor===a.name&&rr.action===aro.labels[action]&&target===(rr.vs?.id??null),'declaration')
  assert(care?care.patient===target:attack(action)?ids.includes(target):target===null,'target')
  const rollIds=lines.map(r=>r.v.id)
  const medDice=rolls.filter(r=>r.medical)
  if(care)rollIds.unshift(...medDice.map(r=>r.id))
  else if(action!=='idle')rollIds.unshift(actor)
  assert(same(rolls.map(r=>r.id),rollIds),'missing or duplicate roll')
  const extras=rolls.filter(r=>r.discarded?.length).length
  if(care)assert(rr.details.length===medDice.length+extras,'medical details')
  else assert(!medDice.length&&rr.details.length===Number(!!main)+extras&&main?.kind===(action==='idle'?undefined:action),'main roll')
  const losses=troops.map(()=>0)
  let groups=0
  function verifyDice(values,n,who,discarded=[]){
   assert(values.length===n&&values.every(v=>Number.isInteger(v)&&v>=1&&v<=20),'invalid D20 '+who)
   if(n){
    const raw=draws[cursor++]||[]
    if(discarded.length){
      const sort=arr=>arr.slice().sort((a,b)=>a-b)
      assert(same(sort([...values,...discarded]),sort(raw)),'SD dice source '+who)
      stats.discarded+=discarded.length
    }else assert(same(values,raw),'dice source mismatch '+who)
   }
  }
  function verifyRoll(r,row){
   const u=troops[r.id],reactive=!!row
   const v=troops[r.to],other=reactive?main:rolls.find(x=>x.id===r.to)
   const base=r.kind==='shot'?calc({...before[r.id],...r.origin,key:u.key,bs:u.bs,traits:u.traits},{...r.point,traits:v.traits}).sv:
     r.kind==='cc'?u.cc+(u.traits.ma>=2?3:0):u.ph+u.traits.dodge-(before[u.id].immA?6:0)-(row?.why.includes('无视线')?3:0)
   const sv=base+(other&&r.opposed?enemyMod(u,r.kind,v,other.kind):0)
   const extra=(r.kind==='shot'&&u.traits.sd)||(r.kind==='cc'&&u.traits.ma===3)
   assert(r.discarded.length===(extra?1:0),'unexpected extra die '+u.name)
   assert(r.sv===sv&&(!row||row.sv===sv&&row.kind===r.kind&&row.why===r.why),'threshold or action '+u.name+' expected '+sv+', got '+r.sv)
   assert(r.to===(reactive?actor:target)||r.kind==='dodge'&&r.to===null,'roll target '+u.name)
   if(r.kind==='shot'){
    const muzzle=reactive?before[r.id]:r.origin
    assert(muzzle&&!blocked(muzzle,r.point),'sight line')
    assert(f.path.some(p=>dist(p,reactive?r.point:muzzle)<1e-6),'point outside route')
    if(!reactive)assert(f.path.some(p=>dist(p,muzzle)<1e-6&&p.d===muzzle.d),'muzzle distance')
   }
   if(attack(r.kind))assert(dist(r.point,reactive?row.point:before[target])<1e-6,'attack point '+u.name)
   verifyDice(r.values,!reactive&&r.kind==='shot'?WEAPONS[u.key].b:1,u.name,r.discarded)
   const label=reactive?(r.opposed?'对抗':'普通'):u.name+' '+aro.labels[r.kind]
   const text=reactive?row.result:rr.details[0]
   assert(text.startsWith(label+' ['+r.values.join(' ')+']≤'+sv+' '),'report roll '+text)
   stats.rolls++;stats.actionDice+=r.values.length
  }
  function verifyAttack(r,hits,text){
   const u=troops[r.id],v=troops[r.to],crits=hits.filter(d=>critical(d,r.sv)).length
   const group=saves.find(s=>s.id===v.id&&s.from===u.id)
   if(!hits.length){assert(!group&&text.endsWith('未命中'),'miss '+text);return}
   assert(group,'missing save '+text)
   const sv=r.kind==='cc'?closeSave(u,v):armorSave(u,v,cover(r.origin||before[u.id],r.point))
   const normal=hits.length*(r.kind==='cc'&&!(u.ccw.em&&v.traits.immuneBts)?u.ccw.count:1)
   verifyDice(group.values,normal+(v.traits.immuneCrit?0:crits),v.name+' save')
   const loss=group.values.filter(d=>d>sv).length
   assert(sv===group.sv&&loss===group.loss,'save threshold or loss '+text)
   assert(text.endsWith(v.name+' 保['+group.values.join(' ')+']≤'+sv+(loss?' 未过'+loss+'次':' 挡下')),'save report '+text)
   if(r.kind!=='cc'||!u.ccw.para)losses[v.id]+=loss
   groups++
   stats.hits+=hits.length;stats.criticalHits+=crits;stats.failedSaves+=loss;stats.saveDice+=group.values.length
  }
  if(care){
   const patient=before[target],medic=troops[actor],ally=troops[target],p=care.origin
   assert(care.kind===action&&patient.id!==actor&&patient.side===a.side,'invalid medical target')
   assert(['unconscious','nwi'].includes(patient.state)&&!ally.str&&patient.hp===0,'not an unconscious VITA patient')
   assert(f.path.some(v=>dist(v,p)<1e-6&&Math.abs(v.d-p.d)<1e-6),'treatment point off route')
   assert(!saves.some(s=>s.id===target||s.from===actor),'medical action caused an armor roll')
   let index=0
   function rollMedical(kind,u,sv){
     const r=medDice[index]
     assert(r&&r===rolls[index++]&&r.kind===kind&&r.id===u.id&&r.to===target,'medical roll identity or order')
     assert(!!r.reroll===(kind==='doctor'&&index>1),'reroll marker')
     assert(r.sv===sv&&!r.opposed&&!r.discarded.length,'medical threshold '+kind+' got '+r.sv+' expected '+sv)
     verifyDice(r.values,1,kind)
     const success=r.values[0]<=sv
     assert(same(r.kept,success?r.values:[]),'medical success '+kind)
     stats.medicalDice++;stats.rolls++;stats.actionDice++
     return success
   }
   let result
   if(action==='medikit'){
     const distance=Math.max(0,dist(p,patient)-R*2)
     const mod=distance<=8+1e-8?3:distance<=16+1e-8?0:-6
     assert(distance<=24+1e-8,'invalid MediKit range')
     assert(Math.abs(care.range-distance)<1e-5&&care.modifier===mod,'MediKit range modifier')
     const pass=rollMedical('medikit',medic,medic.bs+mod-(care.cover?3:0))
     if(!pass)result='miss'
   }else assert(dist(p,patient)<=2*R+.0001,'medical contact')
   if(result!=='miss'){
     let pass=action==='doctor'?rollMedical('doctor',medic,medic.wip):rollMedical('patient',ally,ally.ph)
     const retries=care.rerolls||0
     for(let retry=0;retry<retries;retry++){
       assert(!pass&&action==='doctor'&&ally.characteristics.includes('Cube'),'invalid reroll')
       assert(--expectedTokens[a.side]>=0,'command token overrun')
       pass=rollMedical('doctor',medic,medic.wip)
       stats.medicalRerolls++
     }
     result=pass?'revived':'dead'
   }
   assert(index===medDice.length&&care.result===result,'unexpected treatment result or extra dice')
   const expected=result==='revived'?'normal':result==='miss'?patient.state:'dead'
   assert(after[target].state===expected&&after[target].hp===Number(result==='revived'),'patient after treatment')
   stats.medicalOrders++;stats.medicalARO+=lines.length
   stats[result==='revived'?'revivals':result==='miss'?'medikitMisses':'treatmentDeaths']++
  }else if(main)verifyRoll(main,null)
  let escaped=action==='dodge'&&main.values[0]<=main.sv,contested=false
  for(const row of rr.rows){
   const r=rolls.find(t=>t.id===row.v.id),duel=row.v.id===target
   const opposed=duel||action==='dodge'&&attack(row.kind)
   if(r){
    assert(r.opposed===opposed,'opposition '+row.v.name)
    verifyRoll(r,row);stats.reactions++
    if(opposed){contested=true;stats.opposedPairs++}
   }else assert(row.result===row.why,'unexpected reaction')
   const result=resolveDice(opposed?main.values:[],row.againstDodge??main?.sv??0,r?.values??[],row.sv)
   if(duel){
    assert(same(main.kept,result.a),'active successes')
    verifyAttack(main,result.a,rr.details[0])
   }
   if(!r)continue
   assert(same(r.kept,result.b),'reaction successes '+row.v.name)
   if(attack(r.kind)){
    verifyAttack(r,result.b,row.result)
    if(action==='dodge'&&!result.a.length)escaped=false
   }else assert(row.result.includes(result.b.length?'成功':'失败'),'reaction dodge')
  }
  if(main)assert(main.opposed===contested,'active opposition')
  if(action==='dodge')assert(same(main.kept,escaped?main.values:[])&&rr.details[0].includes(escaped?'成功':'失败'),'active dodge')
  assert(groups===saves.length,'extra saves');stats.saveGroups+=groups
  for(const u of after){
   const prev=hp[u.id]
   const treated=care&&u.id===target
   if(!treated)assert(u.hp===Math.max(0,prev-losses[u.id]),'hp '+u.name)
   stats.hpLost+=Math.max(0,prev-u.hp);if(ready(before[u.id])&&!ready(u))stats.knockouts++
   assert(['normal','nwi','unconscious','unconscious2','dead'].includes(u.state),'unknown state '+u.name)
   assert((u.hp>0)===(u.state==='normal'),'invalid hp/status pair '+u.name)
   assert(ready(u)===(u.state==='normal'||u.state==='nwi'),'invalid eligibility '+u.name)
   assert(treated||losses[u.id]>0||states[u.id]===u.state,'state changed without damage '+u.name)
   if(states[u.id]!==u.state){
     if(u.state==='nwi')stats.nwi++
     if(u.state==='dead')stats.dead++
   }
   states[u.id]=u.state
   hp[u.id]=u.hp
  }
 }
 check(same(medical.tokens,expectedTokens),'unexpected command token use')
 check(cursor===draws.length&&stats.rolls===events.length&&same(hp,troops.map(u=>u.hp))&&same(states,troops.map(u=>u.state)),'unrecorded dice, event or hp change seed '+seed)
 return stats
}

// Independently replay the order pools and the scenario clock. An ally
// recovering during the turn does not generate a new order in that turn.
function auditRounds(turns){
 const films=records.map(r=>r.film).reverse(),score=[0,0],rounds=[]
 let index=0,blueSpent=0
 const available=(snapshot,side)=>snapshot.filter(u=>u.side===side&&ready(u))
 for(let n=1;n<=round;n++){
  const phases=[]
  for(const side of [0,1]){
   const first=films[index]
   check(first?.round===n&&first.before[first.actor].side===side,'missing R'+n+' side '+side)
   const pool=available(first.before,side).map(t=>t.id),used=[]
   while(index<films.length){
    const f=films[index]
    if(f.round!==n||f.before[f.actor].side!==side)break
    check(used.length<pool.length,'extra order R'+n+' side '+side)
    if(side)check(pool.includes(f.actor)&&!used.includes(f.actor),'AI activation outside start-of-turn queue')
    else blueSpent++
    used.push(f.actor)
    index++
   }
   phases.push({pool:pool.length,spent:used.length})
   const after=films[index-1].after
   if(!available(after,0).length||!available(after,1).length){
    check(index===films.length&&n===round,'orders after wipeout')
    break
   }
   check(used.length===pool.length,'unspent orders R'+n+' side '+side)
   if(side){
    const control=[0,1].map(s=>available(after,s).filter(u=>dist(u,center)<=2.8).length)
    if(control[0]!==control[1])score[control[0]>control[1]?0:1]++
    check((n===5||Math.max(...score)>=3)===(n===round),'bad end round '+n)
   }
  }
  rounds.push(phases)
 }
 check(index===films.length&&blueSpent===turns,'activation/order mismatch')
 check(score.every((v,i)=>v===points[i]),'control score '+score+' vs '+points)
 const counts=[0,1].map(s=>available(films.at(-1).after,s).length)
 const diff=score[0]-score[1]||counts[0]-counts[1]
 const expected=!counts[0]&&!counts[1]?'双方覆灭':!counts[1]?'行动成功':!counts[0]?'小队覆灭':diff>0?'夺取中继站':diff<0?'中继站失守':'双方战平'
 check(end===expected,'expected '+expected+' got '+end)
 return rounds
}

window.matchTest=(seed,profile=seed)=>{
reset(seed);if(profile>32&&teamSize===4)setDrill()
const source=dice,draws=[]
// Drive only the blue player's controls. Red still runs the production aiStep.
const tried=new Set(),decisions=new Map()
const choose=medical.bestAI
medical.bestAI=function(u,...args){
 const plan=choose.call(this,u,...args)
 if(plan)decisions.set([round,u.id,plan.target.id,plan.kind].join('/'),{
   reason:plan.reason,score:plan.score,steps:plan.path.length,limit:plan.limit
 })
 return plan
}
dice=n=>{const values=source(n);if(n)draws.push([...values]);return values}
let turns=0,guard=0
while(!end&&guard++<70){
if(enemy){let t=0;while(enemy&&!end&&t++<teamSize*170+50)tick();check(t<teamSize*170+50,'AI stalled');continue}
let team=living(0)
const medic=team.find(v=>v.traits.doctor&&!v.immA&&!engaged(v).length)
if(medic&&medical.patients(medic).length){
 const decision=medical.bestAI(medic)
 const key=decision&&[round,decision.target.id].join('/')
 if(decision&&!tried.has(key)){
  tried.add(key)
  active=medic;activate();turns++
  for(const point of decision.path){
    const travel=dist(active,point)
    check(travel<=left+.0001,'rescue route exceeds MOV')
    if(travel<1e-7)continue
    const n=Math.ceil(travel/.09)
    for(let i=n;i>0;i--){
      const cost=step(active,(point.x-active.x)/i,(point.y-active.y)/i)
      moved+=cost;left-=cost;aro.scan()
    }
    check(dist(active,point)<.0001,'blocked rescue movement '+JSON.stringify([point,active.x,active.y]))
  }
  check(medical.check(medic,decision.target,decision.kind),'invalid blue rescue plan')
  resolveOrder(decision.kind,decision.target,null,decision.limit)
  check(report?.medical&&records[0]===report,'missing blue medical report')
  if(!end)next()
  continue
 }
}
active=team[(turns+seed)%team.length]
if(profile>32){active=team.find(v=>v.i===1)||team[0]}else if(profile>16){
const score=u=>Math.max(...targets(u).map(v=>calc(u,v).sv+(cover(v,u)?5:0)+(WEAPONS[u.key].b===4?2:0)),-dist(u,center))
active=team.sort((a,b)=>score(b)-score(a))[0]
}
activate();turns++
if(report){if(!end)next();continue}
let rush=seed%3===0||(!targets(active).length&&dist(active,center)>6)||turns===1&&seed%2===0
if(profile>16)rush=!targets(active).length&&dist(active,center)>6
if(profile>32&&turns===1&&seed%2===0){evade();if(!end)next();continue}
if(profile>32&&living(1).some(t=>aro.approach(active,t,left))){engage();if(!end)next();continue}
if(engaged(active).length){engage();if(!end)next();continue}
if(rush)sprint()
if(profile>16&&!rush&&targets(active).length){
aim();shoot();tick(15)
if(!end&&mode==='field')next()
continue}
let path=route(active)
for(let v of path){
if(mode!=='field'||end||left<.22||dist(active,center)<2.35)break
yaw=angle(active,v);keys.KeyW=true;tick(Math.max(1,Math.round(dist(active,v)/.23)));keys.KeyW=false
}
if(end)break
if(mode==='field'){
if(!used&&engaged(active).length)engage();else if(!used&&targets(active).length){aim();if(seed%2)cycle();shoot();tick(15)}
if(!report)next();if(!end&&mode!=='map')next()}
for(let u of troops)if(ready(u))check(can(u,u),'overlap '+u.name)
}
check(end&&round<=5,'stuck')
medical.bestAI=choose
const care=records.filter(r=>r.medical).reverse().map(r=>{
 const f=r.film,m=r.medical,u=f.before[f.actor],t=f.before[m.patient]
 const key=[f.round,u.id,t.id,m.kind].join('/')
 const decision=decisions.get(key)
 check(decision&&(!u.side||r.decision===decision.reason),'rescue disagrees with AI decision '+key)
 check(m.rerolls<=decision.limit,'unexpected AI reroll '+key)
 return {round:f.round,order:f.number,side:u.side,actor:u.name,patient:t.name,kind:m.kind,
   result:m.result,rerolls:m.rerolls||0,distance:f.path.at(-1).d,range:m.range,aro:r.rows.filter(r=>r.kind!=='none').length,
   medicAfter:f.after[u.id].state,patientAfter:f.after[t.id].state,...decision}
})
return {teamSize,seed,profile,result:end,score:points,round,turns,events,care,audit:auditFilms(seed,draws),rounds:auditRounds(turns)}}

function combatChecks(){
const few=(...ids)=>{reset(2);for(let t of troops)if(!ids.includes(t.id))Object.assign(t,{hp:0,state:'dead'})}
const put=(id,x,y)=>Object.assign(troops[id],{x,y})
few(1,4,5,6,7)
put(1,0,21);put(4,-5,22);put(5,0,16);put(6,2,21);put(7,-9,22)
activate();let r=aro.list()
check(r.filter(t=>t.kind==='shot').length>=2&&r.some(t=>t.kind==='dodge'),'multiple choices '+JSON.stringify(r.map(t=>t.kind)))
aim(troops[5]);shoot()
check(report.rows.length===4&&report.rows[1].result.startsWith('对抗')&&report.rows[0].result.startsWith('普通'),'multiple ARO')
check(!aro.settle('idle'),'one ARO')
few(1,4);put(1,10,3);put(4,18,3);activate()
check(aro.choose(troops[4]).sv===11&&aro.choose(troops[4]).kind==='dodge','ZoC blind')
troops[4].immA=true
const bound=aro.choose(troops[4])
check(bound.sv===5&&bound.why.includes('无视线'),'IMM-A and no sight penalties')
// Keep both units on the unobstructed north-south road. The observer's
// HMG only enters its +3 band on the second Move. A declared shot can
// still choose the best point across the entire route.
few(1,4);put(1,0,12.8);put(4,0,23.2);activate();sprint()
dice=n=>Array(n).fill(20)
keys.KeyW=true;tick(36);keys.KeyW=false
check(!report&&aro.firstDone&&aro.split===null&&!used&&Math.abs(moved-6)<.001&&left===0,'G must pause for first ARO before second Move')
sprint();keys.KeyW=true;tick(12);keys.KeyW=false
const sprintFilm=report?.film,sprintARO=sprintFilm?.rolls[0]
check(sprintFilm&&Math.abs(sprintFilm.doubleMoveAt-6)<.001&&Math.abs(sprintFilm.path.at(-1).d-8)<.001,'early G must split 6+2')
check(sprintFilm.rolls.length===1&&sprintARO.kind==='shot'&&Math.abs(sprintARO.point.d-8)<.001,'best shot from second Move, got '+sprintARO?.point?.d)
check(sprintARO.sv===14,'second Move should improve shot from SV 11 to 14')
// Walk behind a wall into the enemy control zone. Appearing before the
// first Move ends permits a shot, but appearing only on the second Move
// cannot replace an already declared blind Dodge.
for(const early of [true,false]){
 few(1,4);put(1,10.2,early?5.5:1.1);put(4,18,9)
 check(can(troops[1],troops[1])&&can(troops[4],troops[4]),'double move start')
 activate();sprint();dice=n=>Array(n).fill(20)
 if(early)check(aro.choose(troops[4]).kind==='dodge','first Move starts with blind Dodge preview')
 keys.KeyS=true;tick(early?15:36);keys.KeyS=false
 if(!early){
  check(aro.firstDone&&!report&&aro.split===null&&aro.declarations()[0]?.kind==='dodge','blind Dodge locked before G')
  sprint();keys.KeyS=true;tick(12);keys.KeyS=false
 }
 if(!report)next()
 const observer=troops[4],r=report.film.rolls[0]
 check(!blocked(active,observer)&&calc(observer,active).sv>=8,'open lane after corner '+active.y)
 check(report.film.rolls.length===1&&r?.kind===(early?'shot':'dodge'),'unexpected reaction after corner '+early+' '+r?.kind)
 if(!early)check(r.why.includes('无视线')&&r.sv===11,'Dodge declaration must remain locked')
}
few(1,4);put(1,10,9);put(4,18,9);check(can(troops[1],troops[1])&&can(troops[4],troops[4]),'test path start');activate()
put(1,10,4);aro.scan();check(blocked(troops[4],active)&&aro.choose(troops[4]).kind==='shot','path exposure '+[blocked(troops[4],active),aro.choose(troops[4]).why,active.x,active.y,calc(troops[4],{x:9,y:.1}).sv])
next();check(report.rows[0].result.includes('普通'),'idle exposed')
few(1,4);put(1,0,22);put(4,0,19);activate();dice=n=>Array(n).fill(10)
engage();check(engaged(active).length===1&&report.rows[0].kind==='cc'&&!targets(active).length,'charge')
next();activate();sprint();check(!used,'no sprint in contact')
let seq=[10,7];dice=n=>Array.from({length:n},()=>seq.shift()??7);evade()
check(!engaged(active).length&&report.action==='闪避','break contact')
few(1,4);put(1,10,3);put(4,18,3);activate();engage();check(!report,'no charge through wall')
few(1,6);put(1,0,22);put(6,3,22);activate()
dice=n=>Array(n).fill(1);next();check(dist(troops[6],{x:3,y:22})>0&&dist(troops[6],{x:3,y:22})<=2.001,'reactive dodge displacement')
few(1,5);put(1,0,21);put(5,0,18);startAI();tick(10);check(report?.action==='近战','AI charge')
few(1,4,7);put(1,0,21);put(4,-5,22);put(7,-9,22);activate()
let a=troops[1];a.hp=1
let rolls=[.02,.02,.02,.02,.99,.99,.99,.99,.99,.02,.99]
const randomDice=dice;dice=n=>Array.from({length:n},()=>1+Math.floor((rolls.shift()??.99)*20))
aim(troops[4]);shoot();dice=randomDice
check(report.rows[1].result.startsWith('普通')&&troops[4].hp===0&&a.hp===0,'simultaneous '+JSON.stringify([report.details,report.rows.map(r=>r.result)]))
for(let modeName of ['mark','pick','budget']){
 reset(22);setPeek(troops);activate()
 const observer=troops[4],start={x:active.x,y:active.y},before=troops.map(t=>t.hp)
 const walk=(key,n)=>{keys[key]=true;tick(n);keys[key]=false}
 check(!aro.lanes().length&&blocked(active,observer),'start out of sight')
 walk('KeyD',modeName==='budget'?17:11)
 const outward=moved
 check(!blocked(active,observer)&&targets(active).length===1,'visible at corner')
 if(modeName==='pick'){
  walk('KeyA',11);aim();check(mode==='aim'&&preview.p.d<moved,'pick after return')
  shiftPoint(-1);shiftPoint(1)
 }else{
  aim();markShot()
  check(Math.abs(plan.p.d-outward)<.0001,'marked exact point')
  sprint();check(!used,'no extra movement with planned shot')
  retrace();retrace()
 }
 const origin=plan?.p||preview.p
 check(origin&&aro.shotInfo(origin,observer).sv===16&&!report&&!events.length&&orders===teamSize-1&&troops.every((u,i)=>u.hp===before[i]),'planning does not roll or injure')
 if(modeName==='budget'){
  check(Math.abs(moved-6)<.0001&&left<.0001&&dist(active,start)>1,'foldback spends remaining MOV only')
 }else{
  check(dist(active,start)<.0001&&Math.abs(moved-outward*2)<.0001&&blocked(active,observer),'hidden at endpoint')
  check(aro.choose(observer).why==='沿途射界','ARO survives retreat')
  check(!aro.settle('shot',observer,aro.path[0])&&!aro.settle('shot',observer,{...origin}),'no hidden or invented origin')
 }
 next()
 const film=report.film,main=film.rolls[0],aroRoll=film.rolls[1]
 check(film.rolls.length===2&&main.values.length===4&&aroRoll.values.length===1&&main.origin.d===origin.d,'one B4 vs one B1')
 check(film.path.at(-1).d>origin.d&&dist(film.before[1],film.path.at(-1))<.0001&&aroRoll.point.d<=film.path.at(-1).d&&(modeName==='budget'||aroRoll.point.d<film.path.at(-1).d),'history and endpoint '+modeName)
 check(records.length===1&&!aro.settle('shot',observer,origin)&&orders===teamSize-1,'one resolution')
}
reset(1)
return 'multiple fire, dodge, ZoC, path, charge, disengage, simultaneous, peek, retroactive aim and MOV cap passed'
}

window.combatChecks=combatChecks

window.teamChecks=()=>{
 reset(7)
 const reds=living(1)
 check(orders===teamSize&&troops.length===2*teamSize&&$('roster').querySelectorAll('button').length===teamSize,'deployment count')
 check(new Set(troops.map(u=>u.name)).size===troops.length,'unique names')
 const keysForTeam=teamSize===10?'1234567890':'1234'
 for(let j=0;j<teamSize;j++){
   const u=blueTeam[j],v=reds[j]
   check(u.slot===j&&v.slot===j&&u.i===v.i&&u.x===-v.x&&u.y===-v.y,'mirror '+j)
   check(u.id===(j<4?j:j+4)&&v.id===(j<4?j+4:j+10),'persistent IDs')
   window.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit'+keysForTeam[j]}))
   check(active===u&&$('roster').querySelector('.cur').textContent.includes(u.name),'key '+j)
   check(u.tag.textContent.includes('B'+number(j))&&v.tag.textContent.includes('R'+number(j)),'map badge '+j)
 }
 check($('roster').scrollHeight<=$('roster').clientHeight+1,'roster overflow at '+innerHeight)
 $('inspect').click()
 const buttons=[...$('slots').children]
 check(buttons.length===troops.length,'model count')
 for(const [i,b] of buttons.entries()){
   b.click()
   const unit=i<teamSize?blueTeam[i]:reds[i-teamSize]
   check($('identity').textContent.includes(unit.name)&&b.classList.contains('hot'),'model select '+i)
   const a=b.getBoundingClientRect()
   check(a.left>=0&&a.right<=innerWidth&&a.bottom<=innerHeight&&a.top>=0,'model slot offscreen')
   for(const other of [...buttons.slice(0,i),$('studio').querySelector('section')]){
     const r=other.getBoundingClientRect()
     check(a.left>=r.right||a.right<=r.left||a.top>=r.bottom||a.bottom<=r.top,'model overlap')
   }
 }
 $('leave').click()
 if(teamSize===10){
   reset(3)
   active=blueTeam[9]
   for(let i=teamSize-1;i>=0;i--){
     activate()
     check(orders===i&&mode==='field','order count '+i)
     check($('reactions').querySelectorAll('div').length===aro.list().filter(r=>r.kind!=='none').length||$('reactions').hidden,'inactive observer in panel')
     next();next()
   }
   check(enemy&&orders===0&&queue.length===teamSize,'automatic handoff')
   let guard=1800
   while(enemy&&!end&&guard-->0)tick()
   check(round===2&&!enemy&&orders===living(0).length,'next command pool')
   const ids=records.filter(r=>r.film.before[r.film.actor].side).map(r=>r.film.actor)
   check(ids.length===teamSize&&new Set(ids).size===teamSize,'red activations '+ids)
   console.log('AI activations',ids,'blue command pool',orders)
   // Force a short legal charge with the full roster still in play.
   reset(10)
   active=blueTeam[7]
   Object.assign(reds[7],{x:active.x+1.7,y:active.y})
   check(can(reds[7],reds[7]),'reinforcement charge placement')
   activate();engage()
   const film=report?.film
   check(film?.before.every(v=>v.hp)&&film.target===reds[7].id&&film.action==='cc','20-model charge')
   check(film.rolls.filter(r=>r.kind==='cc'&&r.opposed&&r.values.length===1).length===2,'reinforcement melee dice')
   console.log('20-model charge',film.actor,film.target,'CC22 vs CC22')
 }
 reset(2)
 return teamSize+'v'+teamSize+' slots, deployment, keys and order pool passed'
}

// Deliberately short gunfights with a known d20 tape. Use actual Army stats
// and the real order resolver to check state changes independently of films.
window.healthChecks=()=>{
 const red=troops.filter(u=>u.side===1),blue=blueTeam
 const duel=(attacker,defender)=>{
   reset(83)
   for(const u of troops)if(u!==attacker&&u!==defender)Object.assign(u,{state:'dead',hp:0})
   Object.assign(attacker,{x:0,y:21})
   Object.assign(defender,{x:0,y:14})
   check(can(attacker,attacker)&&can(defender,defender),'health fixture obstruction')
 }
 const fire=(a,b,first=7)=>{
   beginOrder(a)
   let given=false
   dice=n=>Array.from({length:n},()=>given?20:(given=true,first))
   const result=aro.settle('shot',b)
   check(result?.saves.length===1&&result.saves[0].id===b.id,'single attack '+a.name)
   return result
 }
 duel(blue[1],red[2])
 fire(blue[1],red[2])
 check(red[2].hp===0&&!ready(red[2])&&red[2].state==='unconscious','single wound to unconscious')
 beginOrder(blue[1])
 check(!aro.list().length,'unconscious model cannot declare ARO')
 duel(blue[0],red[2])
 fire(blue[0],red[2])
 check(red[2].hp===0&&red[2].state==='dead'&&!ready(red[2]),'Shock removes unprotected VITA 1')
 duel(blue[1],red[0])
 fire(blue[1],red[0])
 check(red[0].hp===1&&ready(red[0])&&red[0].state==='normal','VITA 2 first wound')
 fire(blue[1],red[0])
 check(red[0].hp===0&&red[0].state==='unconscious','VITA 2 second wound')
 if(teamSize===10){
   const nwi=blue[4]
   duel(red[0],nwi)
   fire(red[0],nwi)
   check(nwi.hp===0&&nwi.state==='nwi'&&ready(nwi),'NWI remains active')
   check(living(0).includes(nwi),'zero VITA NWI in command pool')
   beginOrder(red[0])
   check(aro.list().some(r=>r.v===nwi&&r.kind!=='none'),'zero VITA NWI reaction')
   active=nwi;activate()
   check(mode==='field'&&aro.actor===nwi&&orders===teamSize-1,'zero VITA NWI activation')
   fire(red[0],nwi)
   check(!ready(nwi)&&nwi.hp===0&&nwi.state==='dead','second wound from NWI')
   duel(red[4],blue[7])
   const shot=fire(red[4],blue[7],aroCritical(red[4],blue[7]))
   const roll=shot.rolls[0]
   check(roll.values.length===3&&roll.discarded.length===1,'CRUX B3 + 1SD')
   check(roll.kept.length===1&&critical(roll.kept[0],roll.sv),'CRUX keeps critical')
   check(shot.saves[0].values.length===1,'immunity to extra critical save')
   check(shot.saves[0].sv===7,'CRUX override PS 5 and ARM 3 halved')
   const bot={...blue[6],hp:1,state:'normal',useNwi:false}
   incapacitate(bot,1)
   check(bot.hp===0&&bot.state==='unconscious'&&!ready(bot),'STR remote unconscious I')
   incapacitate(bot,1)
   check(bot.hp===0&&bot.state==='unconscious2'&&!ready(bot),'STR remote unconscious II')
   incapacitate(bot,1)
   check(bot.hp===0&&bot.state==='dead'&&!ready(bot),'STR remote dead')
   const shockImmune={...blue[4],hp:1,state:'normal',useNwi:true}
   incapacitate(shockImmune,1,true)
   check(shockImmune.state==='nwi'&&ready(shockImmune),'shock immunity preserves NWI')
 }
 function aroCritical(a,b){
   beginOrder(a)
   const reply=aro.choose(b)
   return aro.shotInfo(aro.path[0],b).sv+enemyMod(a,'shot',b,reply.kind)
 }
 reset(1)
 return teamSize===10?'Health states, NWI activation and ARO, Shock, CRUX SD and critical immunity passed':
   'VITA, unconscious, Shock and ARO eligibility passed'
}

// Fixed-die edge cases run separately from the seeded full-game simulations.
window.medicalChecks=()=>{
 const red=troops.filter(u=>u.side),blue=blueTeam,kit=blue[5],patient=blue[0]
 const diameter=2*R
 function place(u,x,y,state='normal'){
   Object.assign(u,{x,y,state,hp:state==='normal'?u.max:0})
   check(can(u,u),'invalid medical fixture '+u.name+' '+x+','+y)
 }
 function clean(){
   reset(11)
   for(const u of troops)Object.assign(u,{state:'dead',hp:0})
 }
 function setup(gap=0,exposed=false){
   clean()
   place(kit,0,21)
   place(patient,0,21-diameter-gap,'unconscious')
   if(exposed)place(red[0],-5,22)
   active=kit
 }
 function scripted(tape){
   const diceLeft=tape.slice()
   dice=n=>{check(n<=diceLeft.length,'unexpected dice request x'+n);return diceLeft.splice(0,n)}
   return ()=>check(!diceLeft.length,'missing dice '+diceLeft.join(','))
 }
 function run(kind,gap,tape,result,exposed=false){
   setup(gap,exposed)
   const done=scripted(tape)
   check(medical.check(kit,patient,kind),'legal '+kind)
   activate()
   const rr=aro.settle(kind,patient)
   done()
   check(rr?.medical?.result===result,kind+' expected '+result+' found '+rr?.medical?.result)
   check(rr.rolls.every(r=>!r.opposed),'medical action opposed')
   check(!rr.saves.some(g=>g.id===patient.id),'patient should not roll armor')
   check(patient.state==={revived:'normal',dead:'dead',miss:'unconscious'}[result],'medical state '+kind)
   check(patient.hp===Number(result==='revived')&&ready(patient)===(result==='revived'),'patient wounds '+kind)
   check(!aro.settle(kind,patient),'medical action resolved twice')
   return rr
 }
 setup(4)
 activate()
 const earlier=aro.path[0]
 kit.x=1.5;aro.scan()
 const tape=scripted([4,12])
 check(!aro.settle('medikit',patient,{...earlier}),'point not on declared route')
 check(aro.settle('medikit',patient,earlier)?.medical?.origin.d===0,'fire MediKit from prior Move point')
 tape()
 check(patient.hp===1&&kit.x===1.5,'restore exactly one VITA and retain the declared endpoint')
 incapacitate(patient,1)
 beginOrder(kit)
 const again=scripted([1,1])
 check(aro.settle('medikit',patient)?.medical?.result==='revived','same patient can be restored twice')
 again()
 setup(8.1)
 const nearBand=medical.plans(kit,kit.move).find(p=>p.kind==='medikit'&&p.target===patient)
 check(nearBand?.path.length===1&&Math.abs(nearBand.d-.1)<1e-6&&Math.abs(nearBand.info.range-8)<1e-6&&nearBand.info.modifier===3,'walk 0.1 inch to the 8 inch range band')
 setup(23.5)
 activate()
 const startPoint=aro.path[0]
 kit.y+=1.5;aro.scan()
 check(!medical.check(kit,patient,'medikit'),'outside 24 inch range at endpoint')
 const prior=medical.plans(kit,0,aro.path).find(p=>p.kind==='medikit'&&p.target===patient)
 check(prior?.origin===startPoint&&!prior.path.length&&Math.abs(prior.info.range-23.5)<1e-6,'preserve earlier shot beyond 24 inch endpoint')
 const retro=scripted([1,1])
 check(aro.settle('medikit',patient,prior.origin)?.medical?.result==='revived'&&kit.y===22.5,'resolve earlier shot without moving back')
 retro()
 setup()
 activate();aro.seal()
 const noDice=scripted([])
 check(!aro.settle('doctor',patient),'no third short skill after two moves')
 noDice()
 const doc=run('doctor',0,[kit.wip],'revived')
 check(doc.rolls.length===1&&doc.rolls[0].sv===kit.wip,'Doctor uses WIP')
 run('doctor',0,[kit.wip+1],'dead')
 const contact=run('contactKit',0,[patient.ph],'revived')
 check(contact.rolls.length===1&&contact.rolls[0].id===patient.id&&contact.rolls[0].sv===patient.ph,'contact MediKit PH')
 run('contactKit',0,[patient.ph+1],'dead')
 const miss=run('medikit',4,[20],'miss')
 check(miss.rolls.length===1&&miss.rolls[0].sv===kit.bs+3,'miss consumes no PH roll')
 const hit=run('medikit',4,[kit.bs+3,patient.ph],'revived')
 check(hit.rolls.length===2&&hit.rolls[1].kind==='patient'&&hit.rolls[1].sv===patient.ph,'single PH after a critical BS')
 run('medikit',4,[5,patient.ph+1],'dead')
 const cross=run('doctor',0,[kit.wip,7,20],'revived',true)
 check(cross.rolls.length===2&&cross.rolls[1].kind==='shot'&&cross.rolls[1].id===red[0].id,'independent enemy shot during Doctor')
 check(!ready(kit)&&kit.state==='unconscious'&&ready(patient),'Doctor can fall in the same order as a successful rescue')
 setup(4)
 check(!medical.check(kit,patient,'doctor')&&!medical.check(kit,patient,'contactKit'),'contact treatment at range')
 place(blue[1],-2,21)
 check(!medical.check(blue[1],patient,'medikit'),'non medic cannot shoot MediKit')
 place(blue[1],0,19)
 check(!medical.check(kit,patient,'medikit'),'standing model must obstruct MediKit')
 blue[1].state='dead';blue[1].hp=0
 check(medical.check(kit,patient,'medikit'),'removed model cannot obstruct MediKit')
 for(const [gap,mod] of [[8,3],[8.001,0],[16,0],[16.001,-6],[24,-6],[24.001,undefined]]){
   place(patient,0,21-diameter-gap,'unconscious')
   check(medical.check(kit,patient,'medikit')?.modifier===mod,'MediKit band at '+gap)
 }
 place(patient,0,21-diameter-4,'unconscious')
 for(const [j,state] of ['normal','dead'].entries()){
   Object.assign(patient,{state,hp:j?0:patient.max})
   check(!medical.patients(kit).includes(patient)&&!medical.check(kit,patient,'medikit'),'ineligible patient '+state)
 }
 setup()
 const robot=blue[6]
 place(robot,kit.x+diameter,kit.y,'unconscious')
 place(red[0],kit.x-diameter,kit.y,'unconscious')
 check(!medical.patients(kit).includes(red[0]),'no enemy patients')
 for(const state of ['unconscious','unconscious2']){
   robot.state=state
   check(!medical.patients(kit).includes(robot),'STR cannot be treated by Doctor')
   for(const kind of ['doctor','contactKit','medikit'])check(!medical.check(kit,robot,kind),'STR invalid '+kind)
 }
 check(medical.patients(kit).length===1&&medical.patients(kit)[0]===patient,'only eligible VITA patient')
 setup(4)
 place(kit,10,4)
 place(patient,18,4,'unconscious')
 check(blocked(kit,patient)&&!medical.check(kit,patient,'medikit'),'medical shot cannot pass through building')
 setup()
 kit.state='unconscious';kit.hp=0
 check(!medical.check(kit,patient,'doctor')&&!medical.bestAI(kit),'unconscious Doctor')
 setup()
 patient.state='dead'
 const survivor=blue[4]
 place(survivor,0,21-diameter,'nwi')
 check(ready(survivor)&&medical.patients(kit).includes(survivor)&&medical.check(kit,survivor,'doctor'),'NWI VITA can receive Doctor')
 check(!medical.bestAI(kit),'AI should not risk an active NWI patient')
 activate()
 let spent=scripted([kit.wip])
 const recovered=aro.settle('doctor',survivor)
 spent()
 check(recovered?.medical.result==='revived'&&survivor.hp===1&&survivor.state==='normal','NWI recovers one wound')
 place(survivor,0,21-diameter,'nwi')
 beginOrder(kit)
 spent=scripted([survivor.ph+1])
 const failed=aro.settle('contactKit',survivor)
 spent()
 check(failed?.medical.result==='dead'&&!ready(survivor)&&survivor.hp===0&&survivor.state==='dead','failed NWI PH is lethal')
 function retry(kind,tape,limit,tokens,expected,result,hasCube=true){
   setup()
   medical.tokens[0]=tokens
   const previous=patient.characteristics
   if(!hasCube)patient.characteristics=previous.filter(t=>t!=='Cube')
   const done=scripted(tape)
   activate()
   const r=aro.settle(kind,patient,null,limit)
   patient.characteristics=previous
   done()
   check(r?.medical.result===result&&r.medical.rerolls===expected,'retry count '+kind+' '+JSON.stringify(r?.medical))
   check(r.rolls.filter(d=>d.reroll).length===expected&&medical.tokens[0]===tokens-expected&&medical.tokens[1]===4,'command tokens')
 }
 retry('doctor',[20,18,13],4,4,2,'revived')
 retry('doctor',[14,14],1,4,1,'dead')
 retry('doctor',[14,14],4,1,1,'dead')
 retry('doctor',[14],4,0,0,'dead')
 retry('doctor',[14],4,4,0,'dead',false)
 retry('contactKit',[20],4,4,0,'dead')
 // Enumerate all D20 outcomes in an open lane. Count every BS miss only
 // once per possible PH outcome, even though the game must not roll PH then.
 const rates=[]
 for(const [kind,gap,expected] of [['doctor',0,13],['contactKit',0,14],['medikit',4,196],['medikit',12,154],['medikit',20,70]]){
   clean();place(kit,0,23);place(patient,0,23-diameter-gap,'unconscious')
   const trials=gap?400:20,counts={revived:0,dead:0,miss:0}
   for(let index=0;index<trials;index++){
     patient.state='unconscious';patient.hp=0
     const d20=index%20+1,ph=Math.floor(index/20)+1
     const threshold=gap===4?14:gap===12?11:5
     const done=scripted(gap&&d20<=threshold?[d20,ph]:[d20])
     beginOrder(kit)
     const report=aro.settle(kind,patient)
     check(report?.medical,'open-lane treatment '+kind+' '+gap)
     const status=gap&&d20>threshold?'miss':(gap?ph:d20)<=(kind==='doctor'?kit.wip:patient.ph)?'revived':'dead'
     check(report.medical.result===status,'open-lane '+kind+' '+gap+' dice '+d20+'/'+ph+' expected '+status+' got '+report.medical.result)
     done();counts[status]++
   }
   check(counts.revived===expected,kind+' success probability '+JSON.stringify(counts))
   rates.push({kind,gap,trials,...counts})
 }
 // An isolated red medic can restore the most valuable adjacent ally.
 // Run the actual production AI loop, not a direct resolveOrder call.
 clean()
 place(blue[3],18,15.1)
 place(red[5],0,-21)
 place(red[0],0,-21+diameter,'unconscious')
 check(!medical.bestAI(blue[3]),'non-doctor must not receive rescue mission')
 const withToken=medical.bestAI(red[5])
 check(withToken?.target===red[0]&&withToken.kind==='doctor','AI doctor reroll on Cube '+withToken?.kind)
 medical.tokens[1]=0
 const decision=medical.bestAI(red[5])
 check(decision?.target===red[0]&&decision.kind==='contactKit','AI contact PH 14 > WIP 13 '+decision?.kind)
 const low=red[2]
 place(low,diameter,-21,'unconscious')
 check(medical.bestAI(red[5])?.target===red[0],'AI favors higher-value patient at equal distance')
 red[0].state='dead'
 check(medical.bestAI(red[5])?.kind==='doctor','AI prefers WIP 13 to PH 10')
 place(blue[1],-5,-22)
 check(!medical.bestAI(red[5]),'AI should decline risky low-value treatment')
 blue[1].state='dead';blue[1].hp=0
 low.state='dead'
 red[0].state='unconscious'
 active=blue[3];paint()
 const done=scripted([9])
 startAI()
 for(let t=0;t<150&&!records.length;t++)tick()
 done()
 check(records.length===1&&report?.medical?.result==='revived'&&ready(red[0]),'red AI rescue not resolved')
 check(!queue.includes(red[0]),'recovered trooper should not generate a new order mid-turn')
 const result={rates,withToken:withToken.kind,actor:red[5].name,target:red[0].name,kind:decision.kind,reason:decision.reason,score:decision.score,result:report.medical.result}
 reset(2)
 return result
}
