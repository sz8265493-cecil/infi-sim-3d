import {description} from './weapons20.js'
import {arm,gunLabel} from './army17.js'
import {reactiveBurst} from './combat.js'
import {widthOf} from './scale.js'
import {manualChoices,shotAt,opposed,alertable,lookOutDodge,movingOnly} from './manual-options.js'
import {present} from './life.js'
import {fullArc} from './vision.js'

const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const id=u=>(u.side?'R':'B')+String(u.slot+1).padStart(2,'0')
const name=(u,masked=false)=>masked?'迷彩标记':id(u)+' '+escape(u.name)
const program={carbonite:'碳化',oblivion:'遗忘',spotlight:'聚光'}
const title=r=>r.program?program[r.program]:r.info.sf?'压制 B3':({shot:r.v.suppressive?'解压 B'+reactiveBurst(r.v):reactiveBurst(r.v)>1?'全反应 B'+reactiveBurst(r.v):'射击',cc:'近战',dodge:'闪避',reset:'重启',smoke:'投烟',lookOut:'警告',delay:'延后',discover:'发现',none:'放弃'})[r.kind]
const attr=r=>({shot:'BS',cc:'CC',dodge:'PH',reset:'WIP',hack:'WIP',discover:'WIP',smoke:'PH'})[r.kind]
const pitch=(n,min,max)=>Math.max(min,Math.min(max,n))
const circle=(p,r,a)=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="'+r+'" '+a+'/>'
const stroke=(p,q,a)=>'<line x1="'+p.x+'" y1="'+p.y+'" x2="'+q.x+'" y2="'+q.y+'" '+a+'/>'
const dot=(p,degree,d)=>({x:p.x+Math.cos(degree*Math.PI/180)*d,y:p.y+Math.sin(degree*Math.PI/180)*d})
const point=p=>p.x+','+p.y
export const terrain=(walls=[])=>[...walls,...(walls.stairs||[]).flatMap(s=>s.parts)].map(w=>
 '<rect x="'+w.x+'" y="'+w.y+'" width="'+w.w+'" height="'+w.h+'" fill="'+(w.tall?'#3c505a':'#273b43')+'" stroke="#59717a" stroke-width=".065" transform="rotate('+(-(w.rot||0)*180/Math.PI)+' '+w.cx+' '+w.cy+')" />').join('')
function aimMap(ctx,frame,pick,zoom){
 const {group:{v},t,row:r}=pick,goal=r.point
 const dodge=r.kind==='dodge'||r.kind==='shot'
 const visible=[v,goal,...t.path,...(r.info.via?[r.info.via]:[])]
 const bounds=k=>[Math.min(...visible.map(p=>p[k])),Math.max(...visible.map(p=>p[k]))]
 const [left,right]=bounds('x'),[top,bottom]=bounds('y')
 const width=zoom?pitch(Math.max(right-left,bottom-top)+7,9,48):48
 const cx=dodge?v.x:(left+right)*.5,cy=dodge?v.y:(top+bottom)*.5
 const x=zoom?pitch(cx-width/2,-24,24-width):-24,y=zoom?pitch(cy-width/2,-24,24-width):-24
 const color=u=>u.side?(u.camo&&u!==t.prey||u===t.prey&&t.marker?'#f9cf89':'#ff8873'):'#62e1ea'
 const units=ctx.troops.filter(u=>present(u)&&(!u.hidden||u===v))
 const beam=r.kind==='hack'?'#b89aff':r.kind==='shot'?'#ffd46f':'#70cedc'
 const relation='stroke="'+beam+'" stroke-width="'+(width*.0036)+'" stroke-dasharray="'+width*.014+' '+width*.008+'"'
 const link=r.info.via,trail=t.path,arc=fullArc(v)
 const f=v.facing||0,rad=8+widthOf(v)
 const view=arc?circle(v,rad,'fill="#4cc9f51a" stroke="#4cc9f55c" stroke-width=".065"'):
  '<path d="M '+point(v)+' L '+point(dot(v,f-90,rad))+' A '+rad+' '+rad+' 0 0 1 '+point(dot(v,f+90,rad))+' Z" fill="#4cc9f51a" stroke="#4cc9f554" stroke-width=".065"/>'
 const labels=units.map(u=>{
  const selected=u===v||u===t.prey,c=color(u),masked=u.side&&(u===t.prey?t.marker:u.camo)
  const a=circle(u,widthOf(u),'fill="'+c+'" stroke="'+(selected?'#fff':'#101d26')+'" stroke-width=".105"')
  if(!selected)return a+(zoom&&!masked&&!dodge?'<text x="'+u.x+'" y="'+(u.y-.69)+'" text-anchor="middle" font-size=".38" fill="'+c+'">'+id(u)+'</text>':'')
  return a+circle(u,widthOf(u)+.21,'fill="none" stroke="'+c+'" stroke-width=".09"')+
   '<text x="'+u.x+'" y="'+(u.y-widthOf(u)-.43)+'" text-anchor="middle" font-size="'+pitch(width*.032,.42,1.36)+'" fill="'+c+'" stroke="#10202c" stroke-width=".16" paint-order="stroke">'+(masked?'?':id(u))+'</text>'
 }).join('')
 const via=link?stroke(v,link,relation)+stroke(link,goal,relation):stroke(v,goal,relation)
 const escapePath=''
 const route=trail.length>1?'<polyline points="'+trail.map(point).join(' ')+'" fill="none" stroke="#ff896e" stroke-width="'+width*.006+'" stroke-linejoin="round" stroke-linecap="round"/>'+circle(trail[0],width*.009,'fill="#ff8878"'):''
 const shots=''
 const nodes=(ctx.cyber?.nodes||[]).map(n=>circle(n,.4,'fill="none" stroke="'+color(n)+'" stroke-width=".13"')+circle(n,.16,'fill="'+color(n)+'"')).join('')
 const smoke=(ctx.field?.zones||[]).map(z=>circle(z,z.r,'fill="#aecbd353" stroke="#b7d1e7" stroke-width=".048"')).join('')
 return '<svg id="aroMap" aria-label="反应视野和移动路径" viewBox="'+[x,y,width,width].join(' ')+'">'+
  '<defs><pattern id="aro-grid" width="2" height="2" patternUnits="userSpaceOnUse"><path d="M0 2V0H2" stroke="#b7e4f124" stroke-width=".042" fill="none"/></pattern></defs>'+
  '<rect x="-24" y="-24" width="48" height="48" fill="url(#aro-grid)"/>'+frame+circle({x:0,y:0},.64,'fill="#685731" stroke="#e7b558" stroke-width=".068"')+
  '<path d="M 0 -.36 L .33 0 L 0 .36 L -.33 0 Z" fill="#ffd174"/>'+
  smoke+nodes+view+route+shots+(dodge?'':via)+labels+escapePath+(dodge?'':circle(goal,width*.012,'fill="none" stroke="'+beam+'" stroke-width="'+width*.0025+'"'))+'</svg>'
}
function entry(group,t,row){
 const copy={...row,info:{...row.info},point:{...row.point}}
 if(row.kind==='lookOut')copy.recipients=[]
 if(row.kind==='shot')t={...t,shots:(t.allShots||t.shots).filter(s=>!!s.info.sf===!!row.info.sf),allShots:t.allShots||t.shots}
 return {group,t,row:copy}
}
function preferred(group,t=null,marker=false){
 const auto=group.auto
 const pick=t||(!marker&&group.targets.find(a=>a.prey===auto?.prey))||group.targets[0]
 const match=(kind,program)=>pick.options.find(o=>o.kind===kind&&(!program||o.program===program))
 const row=marker?match('delay'):match(auto?.kind,auto?.program)
 return entry(group,pick,row||pick.options[0])
}
function details(pick,env){
 const {row:r,t}=pick,v=r.v
 const stale=t.marker
 const warn=r.kind==='none'?(v.hidden?'继续隐蔽部署':v.camo?'保留迷彩':'本令不再反应'):
   r.kind==='delay'?(v.hidden?'离开隐蔽部署，以迷彩标记现身。':'')+'若对方不揭露，本令将失去反应。':
   (v.hidden?'将解除隐蔽部署并揭露。':v.camo?'将解除迷彩。':'')
 const result=!attr(r)?'':stale?'':env.initial?'待第二技能':opposed(r,env.kind,env.target,env.job,env.actor)?'预计对抗':'独立检定'
 const txt=r.kind==='shot'?v.gun+' · '+description(v.primary)+(' · B'+reactiveBurst(v,r.info.sf))+' · 只锁定目标和武器。全部宣告完成后，再选目标沿途位置。':
  r.kind==='hack'?r.why+' · B1'+(r.info.firewall?' · 防火墙 '+r.info.firewall:'')+' · '+r.info.ammo+' 过保 ≤ '+r.info.saveSV:
   r.kind==='lookOut'?'勾选队友将替换其未提交的反应。检定成功只能原地转向。':
   r.kind==='reset'?'可抵抗通讯攻击，不能躲开普通子弹。':
  r.kind==='dodge'?(r.why==='成功后可换位'?'':r.why+' · ')+'检定成功后再选落点和朝向。不能躲开通讯攻击。':r.why
 return '<div class="maDetail"><strong>'+title(r)+(r.kind!=='shot'&&attr(r)?' · '+attr(r)+' ≤ '+r.sv:'')+'</strong><em>'+result+'</em><small>'+escape(txt)+'</small>'+
   (warn?'<small class="gold">'+warn+'</small>':'')+'</div>'
}
function modeTitle(mode){return ({auto:'自动',round:'本轮自动',manual:'手动'})[mode]}
export function createManualARO(ctx,aro){
 let mode='auto',skipRound=null,waiting=false,autoOrder=false
 const round=()=>String(ctx.turn?.()??0).split('-')[0]
 const current=()=>mode==='auto'?'auto':skipRound===round()?'round':'manual'
 const label=()=>'ARO · '+modeTitle(current())
 const modal=()=>ctx.$('modal')
 function setMode(value){
  if(!['auto','manual','round'].includes(value))return
  mode=value==='auto'?'auto':'manual';skipRound=value==='round'?round():null
  ctx.paint?.()
 }
 function reset(){mode='auto';skipRound=null;waiting=false;autoOrder=false}
 function menu(){
  if(waiting)return
  ctx.popup('<section id="manualMode"><small class="blue">REACTION　/　蓝方</small><h2>反应方式</h2><p>每名队员每道命令只可反应一次。首段移动后先选择反应。第二段仅询问新获得机会或合法延后的队员。</p>'+
   ['manual','round','auto'].map((value,i)=>'<button data-aro-mode="'+value+'" aria-pressed="'+(current()===value)+'"><strong>'+modeTitle(value)+'</strong><small>'+
    ['先选反应。投骰前选射击点，闪避成功后选落点。','本轮交给系统，下轮恢复手动。','由系统持续判断，不暂停询问。'][i]+'</small></button>').join('')+
   '<button id="aroModeBack">返回战场</button></section>')
  modal().querySelectorAll('[data-aro-mode]').forEach(b=>b.onclick=()=>{modal().close();setMode(b.dataset.aroMode)})
  ctx.$('aroModeBack').onclick=()=>modal().close()
 }
 function offer(kind,target,origin,job={},callback,initial=false){
  if(waiting)return true
  if(autoOrder||current()!=='manual'||!aro.actor?.side||aro.done)return false
  const entries=aro.choices(kind,target,origin,job)
  if(!entries.length)return false
  // Rebuild the first marker window without the later exposure from Sixth
  // Sense / return fire through smoke. Never preview the follow-up attack.
  const markerOrder=entries.some(e=>e.startedMarker)&&!movingOnly(kind)
  const exposed=aro.firstDone&&markerOrder
  const first=manualChoices(ctx,aro,markerOrder&&!exposed?aro.choices('idle',null,null,{}):entries,kind,target,job,exposed)
  const showNext=first.marker&&first.revealed
  if(!first.groups.length&&!showNext)return false
  const env={kind,target,job,actor:aro.actor,initial},fixed=new Map()
  const frame=terrain(ctx.walls),dialog=modal()
  let sheet=first,page=0,second=false,zoom=false,message='',picks=[]
  const locked=new Set(entries.filter(e=>e.locked).map(e=>e.v))
  const warnings=()=>{
   const alerts=new Map()
   for(const {row:r} of picks)if(r.kind==='lookOut')for(const id of r.recipients)alerts.set(id,r)
   return alerts
  }
  function recipients(row,alerts){
   if(row.kind!=='lookOut')return ''
   const choices=ctx.living(0).filter(v=>alertable(row.v,v)&&!locked.has(v)&&!fixed.has(v))
   return '<div class="maAlerts">'+choices.map(v=>{
    const d=lookOutDodge(v,row,aro.actor,sheet.marker?null:target,sheet.marker?{}:job)
    const source=alerts.get(v.id),on=source===row
    const unavailable=!!source&&!on||picks.some(p=>p.row.v===v&&p.row.kind==='lookOut')
    return '<button data-aro-alert="'+v.id+'" aria-pressed="'+on+'" '+(unavailable?'disabled':'')+'>'+name(v)+'<small>'+
     (unavailable?'已有警告':(v.camo?'解除迷彩 · ':'')+'闪避 ≤ '+d.sv)+'</small></button>'
   }).join('')+'</div>'
  }
  function start(s){
   sheet=s;page=0;zoom=false;message=''
   picks=sheet.groups.map(g=>preferred(g,null,s.marker))
  }
  function follow(){
   second=true
   const entriesAfterReveal=entries.filter(e=>!fixed.has(e.v)||fixed.get(e.v).kind==='delay')
   const next=manualChoices(ctx,aro,entriesAfterReveal,kind,target,job,true)
   start(next)
  }
  start(first)
  if(!picks.length&&showNext)follow()
  if(!picks.length)return false
  waiting=true
  let submitted=false
  const prevent=e=>{e.preventDefault();message='请选择本令反应或交给自动处理';draw()}
  function closeFallback(){if(!dialog.open&&!submitted)send(true)}
  function send(auto=false){
   if(submitted)return
   submitted=true
   if(auto)autoOrder=true
   dialog.removeEventListener('cancel',prevent)
   dialog.removeEventListener('close',closeFallback)
   if(dialog.open)dialog.close()
   if(auto)for(const [v,r] of fixed)if(r.kind==='delay'&&showNext)fixed.delete(v)
   let settled=false
   const apply=()=>{if(settled)return;settled=true;waiting=false;callback(fixed)}
   if(initial||aro.firstDone||!fixed.size||!ctx.squads?.askARO?.([...fixed.values()],apply))apply()
  }
  function commit(){
   const alerts=warnings()
   const invalid=picks.findIndex(({row:r})=>r.kind==='lookOut'&&!r.recipients.length)
   if(invalid!==-1){page=invalid;message='请指定至少一名受警告的队友，或更换反应。';draw();return}
   for(const {row:r} of picks){
    fixed.set(r.v,r.kind==='shot'?{v:r.v,prey:r.prey,kind:'shot',why:'等待选择目标位置',info:{sf:!!r.info.sf}}:r)
   }
   for(const v of ctx.living(0))if(alerts.has(v.id))fixed.set(v,lookOutDodge(v,alerts.get(v.id),aro.actor,target,job))
   if(!second&&showNext){
    follow()
    if(picks.length){draw();return}
   }
   send()
  }
  function change(t,row){
   picks[page]=entry(picks[page].group,t,row)
   zoom=row.kind==='dodge'
   message=''
   draw()
  }
  function draw(){
   const pick=picks[page],{row:r,group:g,t}=pick
   const masked=sheet.marker,a=aro.actor,redAction=job.arrival?name(a)+' · '+job.arrival.label+' · 本令无局部掩体':masked?'迷彩标记 · 移动':name(a)+'　'+(initial?'首段移动':aro.firstDone&&aro.split!=null?'第二段移动':aro.labels[kind]||'行动')
   const victims=masked?[]:ctx.troops.filter(v=>!v.side&&shotAt(v,target,job))
   const overview=redAction+(victims.length?' → '+victims.map(v=>id(v)+(job.bursts?.some(b=>b.target===v)?' ×'+job.bursts.find(b=>b.target===v).count:'')).join('、'):'')
   const alerts=warnings()
   const roster=picks.map(({row:q},i)=>'<button data-aro-unit="'+q.v.id+'" aria-pressed="'+(page===i)+'" '+(alerts.has(q.v.id)?'disabled':'')+'><b>'+name(q.v)+'</b>'+
    '<small>'+(alerts.has(q.v.id)?'警告 · 原地转向':title(q)+(q.kind!=='none'?' · '+(sheet.marker?'标记':id(q.prey)):''))+'</small></button>').join('')
   const targets=g.targets.map((e,i)=>'<button data-aro-prey="'+i+'" aria-pressed="'+(e.prey===t.prey)+'">'+name(e.prey,e.marker)+'</button>').join('')
   const skills=t.options.map((o,i)=>{
    const route=o.info.via?.name||'直连'
    const description=o.kind==='shot'?'结算前选点':attr(o)?attr(o)+' '+o.sv+(o.program?' · '+route:''):o.kind==='delay'?'等待揭露':'不掷骰'
    return '<button data-aro-kind="'+o.kind+'" data-option="'+i+'" '+(o.program?'data-aro-program="'+o.program+'" ':'')+
     'aria-pressed="'+(o.kind===r.kind&&o.program===r.program&&!!o.info.sf===!!r.info.sf&&o.info.route?.id===r.info.route?.id)+'">'+title(o)+'<small>'+description+'</small></button>'
   }).join('')
   const circumstances=['S'+(g.v.s??2),g.v.hidden?'隐蔽部署':g.v.camo?'迷彩':'',g.v.ftId?'火力组 L'+g.v.ftLevel:'',t.cc?'接敌':'',
    t.record.seen?'有视线':'无视线',t.record.zone?'控制区内':'',t.record.network&&!masked?'中继网络':''].filter(Boolean).join(' · ')
   const intro=initial?'首段移动后 · 宣告反应':aro.firstDone?'第二段 · 补充反应':second?'标记已经揭露':'选择反应'
   const hint=initial?'确认后红方才宣告第二技能。放弃将失去本令反应。':aro.firstDone?'仅限新获得反应机会或延后至揭露的队员':second?'已宣告其他反应的队员保持原选择':sheet.marker?'延后后，只有对方揭露才可再次选择':'每名队员只能选一个目标和一项反应'
   const guns=g.v.ranged
   const picker=(!masked&&!t.cc&&t.record.seen&&!g.v.suppressive&&guns?.length>1)?
    '<label class="aroGuns">反应武器 <select id="aroGun">'+guns.map((w,i)=>'<option value="'+i+'" '+(w===g.v.primary?'selected':'')+'>'+escape(gunLabel(w)+' '+w.mode)+' · '+escape(description(w))+'</option>').join('')+'</select></label>':''
   ctx.popup('<section id="manualAro" data-window="'+(initial?'first':aro.firstDone?'second':'single')+'"><header><div><small>蓝方 ARO　/　'+(page+1)+'　共 '+picks.length+' 人</small><h2>'+intro+'</h2></div>'+
    '<div><b>'+overview+'</b><small>'+hint+'</small></div></header>'+
    '<div class="maLayout"><nav>'+roster+'</nav>'+
    '<section class="maPlot">'+aimMap(ctx,frame,pick,zoom)+'<div><button id="aroZoom">'+(zoom?'全图':'放大')+'</button><small>红线　已宣告路径　／　青色　前弧</small></div></section>'+
    '<section class="maOptions"><b>'+name(g.v)+'</b><small>'+circumstances+'</small><div class="maTargets">'+targets+'</div>'+
    picker+'<div class="maSkills">'+skills+'</div>'+details(pick,env)+recipients(r,alerts)+
    '<div id="aroHint" role="status">'+escape(message)+'</div></section></div>'+
    '<footer><button id="aroAutoOrder">自动此令</button><button id="aroAutoRound">自动此轮</button>'+
    '<button id="aroSkipAll">全部放弃</button><button id="aroNext" '+(picks.length<2?'disabled':'')+'>下一人</button>'+
    '<button id="aroCommit" class="hot">'+(sheet.marker?'确认宣告':'确认全部反应')+'</button></footer></section>')
   const $=ctx.$
   const bind=(selector,fn)=>dialog.querySelectorAll(selector).forEach((button,i)=>button.onclick=()=>fn(i))
   bind('[data-aro-unit]',i=>{page=i;zoom=picks[i].row.kind==='dodge';message='';draw()})
   bind('[data-aro-prey]',i=>{if(g.targets[i].prey!==t.prey){const a=preferred(g,g.targets[i],masked);change(a.t,a.row)}})
   bind('[data-aro-kind]',i=>change(t,t.options[i]))
   if($('aroGun'))$('aroGun').onchange=e=>{
    arm(g.v,guns[+e.target.value]);aro.refreshWeapon(g.v)
    const choices=aro.choices(kind,target,null,job).filter(q=>q.v===g.v)
    const fresh=manualChoices(ctx,aro,choices,kind,target,job,second||exposed).groups[0]
    if(!fresh)return
    const aim=fresh.targets.find(x=>x.prey===t.prey)||fresh.targets[0]
    const shot=aim.options.find(o=>o.kind==='shot')
    picks[page]=shot?entry(fresh,aim,shot):preferred(fresh,aim)
    message=shot?'已按新武器更新可用射击点':'该武器没有合法射击点，请改选反应或武器'
    draw()
   }
   $('aroZoom').onclick=()=>{zoom=!zoom;draw()}
   $('aroNext').onclick=()=>{
    do{page=(page+1)%picks.length}while(alerts.has(picks[page].row.v.id))
    zoom=picks[page].row.kind==='dodge';message='';draw()
   }
   dialog.querySelectorAll('[data-aro-alert]').forEach(button=>button.onclick=()=>{
    const key=Number(button.dataset.aroAlert)
    r.recipients=r.recipients.includes(key)?r.recipients.filter(i=>i!==key):[...r.recipients,key]
    message='';draw()
   })
   $('aroSkipAll').onclick=()=>{
    picks=picks.map(({group,t})=>entry(group,t,t.options.find(o=>o.kind==='none')))
    message='已为当前所有人选择放弃。确认前仍可更改。';draw()
   }
   $('aroAutoOrder').onclick=()=>send(true)
   $('aroAutoRound').onclick=()=>{setMode('round');send(true)}
   $('aroCommit').onclick=commit
  }
  dialog.addEventListener('cancel',prevent)
  dialog.addEventListener('close',closeFallback)
  draw()
  return true
 }
 return {menu,offer,begin(){autoOrder=false},setMode,reset,label,get pending(){return waiting},get autoOrder(){return autoOrder},get manual(){return current()==='manual'},get mode(){return current()}}
}
