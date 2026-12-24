import {standings,tier} from './operation.js'
import {number} from './team.js'
import {ready,down,statusName} from './life.js'

const node=(tag,cls,content)=>{
 const el=document.createElement(tag)
 el.className=cls
 if(content!==undefined)el.textContent=content
 return el
}
function control(el,run){
 el.setAttribute('role','button')
 el.tabIndex=0
 el.onclick=e=>{e.stopPropagation();run()}
 el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();el.click()}}
 return el
}
function status(u,unitStatus){
 if(u.offTable)return '待命 · '+(u.combatJump?'战斗空降':'')+(u.parachutist?(u.combatJump?' / ':'')+'伞降':'')
 if(u.hidden)return '隐蔽 · 按记录出场'
 const injury=statusName(u)
 if(injury)return injury+(down(u)?' · 俯卧':ready(u)?' · 可行动':'')
 const state=unitStatus(u).split(' · ').filter(t=>t&&t!=='个人令'&&!/ L\d/.test(t))
 if(u.immA)state.unshift('束缚 A')
 return state.concat(u.gun).join(' · ')
}

export function commandDeck(root){
 const folded=new Set()
 let previous=null,filter=0
 return function render({blueTeam,battle,groupBank,orders,squads,active,unitStatus,select,paint,locked,usable,enemy}){
  const scroll=root.scrollTop,groups=[...new Set(blueTeam.map(u=>u.combatGroup||1))].sort()
  const changed=previous!==active&&blueTeam.includes(active)
  if(changed){
   const g=active.combatGroup||1
   folded.delete(g)
   if(filter)filter=g
   previous=active
  }
  root.replaceChildren()
  const teams=squads?.groups(0)||[]
  const head=node('header','deckTop')
  head.append(node('b','',battle?.list.name||'玉京'))
  if(groups.length>1){
   for(const g of [0,...groups]){
    const tab=control(node('span','deckTab',g?'G'+g:'全部'),()=>{
     filter=g
     if(g)folded.delete(g);else folded.clear()
     paint();root.scrollTop=0
    })
    tab.dataset.filter=g
    tab.setAttribute('aria-pressed',String(filter===g))
    head.append(tab)
   }
  }else head.append(node('span','deckSize',blueTeam.filter(ready).length+' / '+blueTeam.length+' 可行动'))
  root.append(head)
  const card=u=>{
   const b=node('button','deckCard'+(u===active?' cur':''))
   b.dataset.linked=String(!!u.ftId)
   b.dataset.standby=!!(u.offTable||u.hidden);b.dataset.slot=u.slot;b.dataset.state=u.state
   b.dataset.spent=String(!enemy&&ready(u)&&!usable(u))
   b.title='B'+number(u.slot)+' '+u.name+'　G'+(u.combatGroup||1)+' · S'+(u.s||2)+'　'+u.gun+'　BS '+u.bs+'　ARM '+u.arm+'　PH '+u.ph+'　CC '+u.cc+'　'+unitStatus(u)+(u.ftId?'　·　空格逐人操控':'')
   const key=node('kbd','',battle?'B'+number(u.slot):u.slot>=10?number(u.slot):(u.slot+1)%10)
   key.title=u.slot<10?'选择 B'+number(u.slot)+' · 数字键 '+((u.slot+1)%10):'选择 B'+number(u.slot)
   const identity=node('span','deckName'),name=node('b','',u.name)
   if(u.ftLeader){
    name.title='火力组队长'
    key.className='captain'
    key.title+=' · 火力组队长'
   }
   identity.append(name,node('small','',status(u,unitStatus)))
   if(battle&&(u.lieutenant||u.traits.doctor)){
    const role=node('span','deckRole',u.lieutenant?'尉':'医')
    role.title=u.lieutenant?'中尉':'医生'
    identity.querySelector('small').prepend(role)
   }
   const meta=node('span','deckMeta')
   meta.append(node('em',u.hp<u.max?'hit':'',u.hp+'/'+u.max))
   meta.append(node('span','size','S'+(u.s||2)))
   b.append(key,identity)
   if(u.privateOrder&&!enemy&&ready(u)){
    const extra=node('span','personal','+'+((u.personal||0)+(u.extra||0)||1))
    extra.title='个人可用命令'
    b.append(extra)
   }
   b.append(meta)
   b.disabled=locked||!ready(u)
   b.onclick=()=>select(u)
   return b
  }
  for(const g of groups){
   const units=blueTeam.filter(u=>(u.combatGroup||1)===g)
   const block=node('div','deckGroup')
   block.dataset.group=g
   block.hidden=!!filter&&filter!==g
   const title=control(node('div','groupTitle'),()=>{
    if(folded.has(g))folded.delete(g);else folded.add(g)
    paint()
   })
   title.setAttribute('aria-expanded',String(!folded.has(g)))
   title.title='战斗组 '+g+' · 点击展开或收起'
   title.append(node('b','','GROUP '+g),node('span','members',units.filter(ready).length+'/'+units.length),
     node('strong','bank',enemy?'反应中':(battle?groupBank[g]:orders)+' 令'))
   block.append(title)
   const list=node('div','deckList')
   list.hidden=folded.has(g)
   for(const f of teams){
    const members=units.filter(u=>squads.find(u)===f)
    if(!members.length)continue
    const wrap=node('section','rosterTeam')
    wrap.dataset.team=f.id
    wrap.style.setProperty('--teamMark',['#ffce79','#c4adff','#89e8ce'][teams.indexOf(f)%3])
    const band=node('div','teamBand','火力组 · '+f.type+'　L'+f.level)
    const leader=members.find(u=>u.ftLeader)
    if(leader)band.append(node('span','captainID','队长 B'+number(leader.slot)))
    band.title=f.label
    wrap.append(band)
    for(const v of members){
     const row=node('div','rosterMember'),undo=squads.queued(v)
     const ctl=control(node('a','',undo?'撤销':v.ftLeader?'解散':'离组'),()=>{squads.adjust(v,ctl.dataset.ftAction);paint()})
     ctl.title=undo?'撤销本令结束后的变更':v.ftLeader?'解散整个火力组':f.members.length===2?'退出双人组并解散':'仅此单位离组'
     ctl.setAttribute('aria-label',v.name+' · '+ctl.title)
     ctl.dataset.ftAction=undo?'undo':v.ftLeader?'cancel':'leave'
     row.append(card(v),ctl);wrap.append(row)
    }
    list.append(wrap)
   }
   for(const u of units)if(!squads?.find(u))list.append(card(u))
   block.append(list);root.append(block)
  }
  root.scrollTop=scroll
  const cur=changed&&root.querySelector('.cur')
  if(cur&&root.offsetHeight){
   const r=root.getBoundingClientRect(),c=cur.getBoundingClientRect()
   if(c.bottom>r.bottom-5)root.scrollTop+=c.bottom-r.bottom+6
   else if(c.top<r.top+head.offsetHeight+8)root.scrollTop+=c.top-r.top-head.offsetHeight-42
  }
 }
}

function progress(title,value){
 const next=[75,151,251].find(n=>n>value)
 const detail=title==='击杀敌军'?(next?'距下一档还差 '+(next-value)+' 点':'已达最高档'):
  value<75?'尚未达标':'高于本档门槛 '+(value-[0,75,0,151,251][tier(value)])+' 点'
 return '<article><div><b>'+title+'</b><span>'+value+' 点</span><strong>'+tier(value)+' OP</strong></div>'+
  '<div class="missionBar"><i style="width:'+Math.min(100,value/3)+'%"></i></div><small>'+detail+'</small></article>'
}
export function objectiveSheet({battle,round,troops,points,counts}){
 const result=battle?standings(troops)[0]:null
 const content=battle?
  '<h2>歼灭战 <span>预估 '+result.score+' / 10 OP</span></h2>'+
  progress('击杀敌军',result.kills)+progress('我方存活',result.saved)+
  '<article><div><b>击杀敌方中尉 · 2 OP</b><span>'+(result.lt?'已达成':'未达成')+'</span><strong>'+(result.lt?2:0)+' OP</strong></div></article>'+
  '<div class="opTiers"><span>75–150 点<b>1 OP</b></span><span>151–250 点<b>3 OP</b></span><span>251 点以上<b>4 OP</b></span></div>'+
  '<p>击杀和存活分别取最高档。第三轮结束时比较总分。昏迷、仍在隐蔽部署或未入场的单位按损失结算。中央黄圈不计分。</p>':
  '<h2>夺取中央中继站 <span>'+points[0]+' ∶ '+points[1]+'</span></h2>'+
  '<article><div><b>黄圈内有效人数</b><span>我方 '+counts[0]+'　敌方 '+counts[1]+'</span></div></article>'+
  '<p>每轮结束，中心 2.8″ 内可行动人数较多的一方得 1 分。隐蔽部署与挂墙单位不计，人数相同双方均不得分。先得 3 分或五轮结束时领先即获胜，同分比较可行动人数。</p>'
 return '<section id="objectives"><small>任务目标　/　'+(battle?'ITS 18 · 300 分':'训练场')+'　/　第 '+round+' 轮</small>'+content+
  '<footer><span>再按 M 关闭</span><button class="hot" id="objectivesBack">返回战场</button></footer></section>'
}
