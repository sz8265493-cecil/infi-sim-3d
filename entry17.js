import {renderer,scene,walls,group,mesh,batch,ring,cyl} from './table17.js'
import * as T from 'three'
import {createSquads} from './squads.js'
import * as SB from './faq-sim/speedball.js'
import * as pre from './faq-sim/pregame.js'
import {normalizeCode,decodeArmyCode} from './faq-sim/army-code.js'
import {readArmy,examples,openCatalog} from './army17.js'
import {stageArmy,installMatch,placementError} from './operation.js'
import {widthOf,bodyHeight,sizes,roles} from './scale.js'
import {frameFor,frameLabel} from './loadouts18.js'
import {preset} from './presets17.js'
import {pointRect} from './legacy.js'
import {number} from './team.js'
import {compass} from './vision.js'
const $=id=>document.getElementById(id)
const enter=()=>import('./game.js')
const root=document.createElement('main')
const canvas=renderer.domElement
const title=['军表','先攻','部署','开战']
const names=['我方','骑士团']
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const serial=u=>(u.side?'R':'B')+number(u.slot)
const color=u=>'#'+u.colors[0].toString(16).padStart(6,'0')
const dim=u=>'S'+u.s+'　Ø '+sizes[u.s][0]+' × '+sizes[u.s][1]+' mm'
const deploymentTags=u=>[u.forwardDeployment?'前置 +'+u.forwardDeployment+'″':'',u.infiltration?'潜入':'',u.traits.hidden?'隐蔽部署':'',u.combatJump?'战斗空降':'',u.parachutist?'伞降':''].filter(Boolean).join(' / ')
function deploymentHelp(u){
 let s=''
 if(u.forwardDeployment)s+='<p class="pSkill">前置部署 +'+u.forwardDeployment+'″　·　纵深 '+(12+u.forwardDeployment)+'″<br>金色区域为额外部署范围，底座须完全在界内。</p>'
 if(u.combatJump||u.parachutist)s+='<p class="pSkill">'+(u.offTable?'桌外待命。己方主动轮点击左栏，用自身命令入场。':'常规部署。开局即在桌上。')+'</p><button id="pStandby" aria-pressed="'+u.offTable+'">'+(u.offTable?'改为常规部署':'改为桌外待命')+'</button>'
 if(!u.offTable&&u.traits.hidden)s+='<p class="pSkill">选择隐蔽部署将记录此处位置与姿态。可从这里主动出场或宣告反应。</p>'
 return s
}
const rosterLine=(u,l='')=>'<button class="pRow" data-unit="'+u.id+'" aria-pressed="'+(u===selected)+'"><i>'+serial(u)+'</i><span>'+esc(u.name)+'<small>'+(u.offTable?'桌外待命':deploymentTags(u)||esc(u.gun))+'　'+(u.lieutenant?'中尉 ':u.irregular?'非常规 ':'')+l+'</small></span><small>S'+u.s+'</small><b>'+u.points+'</b></button>'
const cta=(name,id,disabled=false)=>'<button class="pGo" id="'+id+'" '+(disabled?'disabled':'')+'>'+name+'　→</button>'
let db,list,chosen=0,selected,match,step=0,view=2,valid=false,dirty=false,typed='',status='',zone='south',who=1,first=0,zoomed=false,look=2.63,drag=null,sample=0,ctrl
const podium=new T.Scene(),lens=new T.PerspectiveCamera(31,1,.01,40),plan=new T.OrthographicCamera(-25,25,25,-25,.05,140)
const stand=new T.Group();podium.add(stand)
podium.add(new T.HemisphereLight(0xd3efff,0xdde8dc,1.53))
for(const [x,z,c,p] of [[-4,3,0xffebcd,2.4],[2,-4,0x72ebff,3],[3,1,0xb2d5ff,1.1]]){
 const l=new T.DirectionalLight(c,p);l.position.set(x,4,z);podium.add(l)
}
let last='',current,portrait20=false
const modelCache=new Map()
function preview(){
 if(!selected)return
 const u=sample?{...selected,s:sample}:selected
 const key=[u.factionId,u.unitId,u.primary?.id,u.s,u.type,u.gun,u.traits.camo,u.traits.doctor].join('/')
 if(last!==key){
  stand.clear()
  if(!modelCache.has(key)){
   const g=new T.Group(),root=group(g,0,3/25.4,0),body=group(root)
   preset(u,{group,mesh,batch,root,body,legs:[],i:u.i,slot:u.slot,side:0})
   cyl(g,0x22313e,0,.058,0,widthOf(u),.116,64)
   ring(g,0x50eff2,0,.119,0,widthOf(u),.029)
   modelCache.set(key,g)
  }
  stand.add(modelCache.get(key));last=key
 }
 stand.rotation.y=look
 const box=$('pScreen'),h=bodyHeight(u),wide=sizes[u.s][0]/sizes[u.s][1]
 lens.aspect=box.clientWidth/box.clientHeight
 const ratio=step===0?Math.max(3.04,3.05*wide/lens.aspect):3.7
 lens.position.set(0,h*([3,4].includes(u.s)?.54:u.s>=5?.68:1.04),h*ratio);lens.lookAt(0,h*(u.s>=3?.52:.49),0)
 if(step===0&&u.unitId===131&&u.s===2&&!sample){
  const focus=portrait20?.817:.50
  lens.position.set(0,h*(portrait20?.85:.52),h*Math.max(portrait20?1.31:2.82,(portrait20?1.18:2)/lens.aspect))
  lens.lookAt(0,h*focus,0)
 }
 lens.updateProjectionMatrix()
 renderer.render(podium,lens)
}
function present(){
 if(!root.isConnected)return
 const box=$('pScreen'),w=box.clientWidth,h=box.clientHeight
 if(!w||!h)return
 if(canvas.parentElement!==box)box.prepend(canvas)
 if(!current||current[0]!==w||current[1]!==h){
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,canvas.dataset.renderer==='cpu'?1.15:2))
  renderer.setSize(w,h);current=[w,h]
 }
 if(step===0)preview()
 else drawMap(w,h)
}
function header(){
 return '<header><div><i>◈</i> 东港街区 <small> /　ITS 18</small></div><nav>'+title.map((t,i)=>'<span class="'+(step===i?'pNow':step>i?'pDone':'')+'">'+number(i)+'　'+t+'</span>').join('')+'</nav><small>48″ × 48″　·　300 PT</small></header>'
}
function render(left,right,foot){
 const top=$('pScroll')?.scrollTop||0
 root.dataset.step=step
 root.innerHTML=header()+'<section id="pPane"><div id="pScroll">'+left+'</div><div class="pBottom"><p role="status" id="pStatus" class="'+(status?'note':'')+'">'+esc(status)+'</p>'+foot+'</div></section><section id="pScreen">'+right+'</section>'
 if(step===0||step===2)$('pScroll').scrollTop=top
 present()
}
function inspect(){
 const u=selected
 const b=sample?{...u,s:sample}:u
 const equipment=frameLabel[frameFor(b)]||''
 const box=$('pScreen')
 box.querySelector('.pLens').innerHTML='<small>'+(sample?'体型样板　/　'+roles[b.s]:serial(u)+'　/　'+esc(list.name))+'</small><h2>'+esc(sample?roles[b.s]:u.name)+'</h2><span>'+dim(b)+(equipment?'　·　'+equipment:'')+'</span>'
 box.querySelector('.pData').innerHTML=sample?'只预览体型，军表保持原配置':'MOV '+u.move+'–'+u.second+'　　 BS '+u.bs+'　　 WIP '+u.wip+'　　 ARM '+u.arm+'　　 '+u.stat+' '+u.max
 box.querySelector('.pTypes').innerHTML='<button data-s="0" aria-pressed="'+(!sample)+'">当前</button>'+sizes.slice(1).map((z,i)=>'<button data-s="'+(i+1)+'" aria-pressed="'+(sample===i+1)+'">S'+(i+1)+'</button>').join('')
 box.querySelector('#hacViews')?.remove()
 if(!sample&&u.unitId===131){
  const nav=document.createElement('nav')
  nav.id='hacViews'
  nav.innerHTML=['正面','侧面','背面','头盔'].map((label,i)=>'<button data-hac="'+i+'">'+label+'</button>').join('')
  nav.onclick=e=>{
   const i=e.target.dataset.hac
   if(i==null)return
   portrait20=i==='3';look=[Math.PI,Math.PI/2,0,3.56][+i]
   preview()
  }
  box.append(nav)
 }
 for(const el of root.querySelectorAll('[data-unit]'))el.setAttribute('aria-pressed',!sample&&+el.dataset.unit===u.id)
 preview()
}
const savedKey='infi-saved-armies-v1'
function savedEntries(){
 const entries=[]
 try{
  const raw=JSON.parse(localStorage.getItem(savedKey)||'[]')
  if(Array.isArray(raw))for(const item of raw){
   try{
    const code=normalizeCode(item)
    if(!examples.some(e=>normalizeCode(e.code)===code)&&!entries.some(e=>e.code===code)){
     const l=decodeArmyCode(code)
     entries.push({name:l.name||l.factionName,code})
    }
   }catch{}
  }
 }catch{}
 return entries
}
function library(){
 const saved=savedEntries(),code=valid&&!dirty?normalizeCode(typed):null
 const chip=i=>'<button data-example="'+i+'" aria-pressed="'+(code===normalizeCode(examples[i].code))+'">'+esc(examples[i].name)+'</button>'
 const known=examples.some(e=>normalizeCode(e.code)===code)
 const index=saved.findIndex(e=>e.code===code)
 return '<div class="armyShelf"><div><b>已存军表</b><button id="pSave" '+(!code||known?'disabled':'')+'>'+(known?'已收藏':index>=0?'移出收藏':'＋ 保存到本机')+'</button></div>'+
  '<div class="pExamples">'+[4,2].map(chip).join('')+saved.map((e,i)=>'<button data-saved="'+i+'" aria-pressed="'+(index===i)+'">'+esc(e.name)+'</button>').join('')+'</div></div>'+
  '<div class="pExamples pQuick">'+[0,1,3,5].map(chip).join('')+'</div>'
}
function loadArmy(code){
 try{
  const army=readArmy(code,db,{practice:true})
  army.units.forEach((v,id)=>v.id=id)
  list=army;selected=(examples[chosen]?.id==='mech'&&list.units.find(v=>v.s===7))||list.units[0];sample=0;valid=true;typed=code;dirty=false;status=''
 }catch(e){valid=false;status=e.message}
}
function roster(){
 step=0
 const l=list
 render('<small class="pKicker">DIRECT ACTION　/　01</small><h1>歼灭战</h1><p>三轮交战，击杀和存活各 4 分，消灭敌方中尉另得 2 分。对手为 300 分军事骑士团，自动部署。</p>'+
 '<label class="pLabel" for="pCode">Infinity Army　/　官方军表码或分享链接</label><div class="pInput"><textarea id="pCode" rows="2" spellcheck="false" maxlength="16000" placeholder="粘贴 Army 代码">'+esc(typed)+'</textarea><button id="pRead">读取</button></div>'+
 library()+
 '<div class="pTotal"><span><b>'+esc(l.name)+'</b>　'+l.units.length+' 人 · '+l.groups+' 组</span><strong>'+l.cost+'<small> / 300</small>　'+l.swc+' <small>SWC</small></strong></div>'+
 '<div class="pSub">Army '+esc(l.version)+'　/　'+esc(l.force)+'</div>'+
 (valid&&l.limits.length?'<div class="armyLimit" role="status">仅供演练 · '+l.limits.map(esc).join('；')+'。保留原表全部单位。</div>':'')+
 (l.warnings.length?'<details class="pWarning"><summary>查看 '+l.warnings.length+' 项演练调整</summary>'+l.warnings.map(w=>'<p>'+esc(w)+'</p>').join('')+'</details>':'')+
 l.units.map((u,i)=>(u.combatGroup!==l.units[i-1]?.combatGroup?'<h4>战斗组 '+u.combatGroup+'<small>体型　分值</small></h4>':'')+rosterLine(u)).join(''),
 '<div class="pLens"></div><div class="pPreview"><div class="pData"></div><div class="pTypes"></div><small>拖动旋转　·　切换体型预览</small></div>',
 cta(valid&&l.limits.length?'按原表演练，进入先攻检定':'确认军表，进入先攻检定','pNext',!valid||dirty))
 inspect()
 $('pCode').oninput=e=>{
  typed=e.target.value;dirty=true;$('pNext').disabled=$('pSave').disabled=true
  for(const b of root.querySelectorAll('.pExamples button'))b.setAttribute('aria-pressed','false')
  $('pStatus').textContent='点击读取后再确认军表。'
 }
 $('pSave').onclick=()=>{
  if(!valid||dirty)return
  const saved=savedEntries().map(e=>e.code),code=normalizeCode(typed)
  const index=saved.indexOf(code)
  if(index>=0)saved.splice(index,1);else saved.push(code)
  try{
   localStorage.setItem(savedKey,JSON.stringify(saved))
   status=index<0?'军表已保存在本机浏览器。':'已移出收藏，当前军表仍可使用。'
  }catch{status='浏览器未允许本地存储，请保留军表码。'}
  roster()
 }
 $('pCode').onfocus=e=>e.target.select()
 $('pRead').onclick=()=>{chosen=-1;loadArmy(typed);roster();$('pScroll').scrollTop=0}
 $('pNext').onclick=()=>{
  if(!valid||dirty)return
  match=stageArmy(list,walls)
  who=1;first=0;zone='south';zoomed=false;step=1;status='';strategy()
 }
}
function strategy(){
 const {p,units}=match
 const a=units.find(u=>!u.side&&u.lieutenant),b=units.find(u=>u.side&&u.lieutenant)
 const r=p.rolls.at(-1)
 const choices=p.stage==='choice',dec=p.stage==='decisions',us=p.initiativeOwner===0
 const option=(field,key,txt,check)=>'<button data-decision="'+field+'" data-key="'+key+'" aria-pressed="'+check+'">'+txt+'</button>'
 const twos=(field,current,l,r)=>'<div class="pOptions">'+option(field,0,l,current===0)+option(field,1,r,current===1)+'</div>'
 let left='<small class="pKicker">INITIATIVE　/　02</small><h1>争夺先攻</h1><p>双方中尉各掷一枚 D20，用 WIP 拼骰。双方失败或平手时重掷，胜方保留一项权利。</p>'+
 '<div class="pDuel">'+[a,b].map((u,i)=>'<div><small>'+names[i]+'　WIP '+u.wip+'</small><strong class="'+(i?'red':'blue')+'">'+(r?String(r.dice[i]).padStart(2,'0'):'–')+'</strong><span>'+(r?r.dice[i]>u.wip?'失败':r.dice[i]===u.wip?'暴击':'成功':'等待掷骰')+'</span></div>').join('')+'</div>'
 if(r)left+='<h3>'+(r.reroll?'无胜者，请重掷':names[r.winner]+'赢得检定')+'</h3>'
 if(p.rolls.length>1)left+='<p>历次结果　'+p.rolls.map(d=>d.dice.join(' ∶ ')).join('　/　')+'</p>'
 if(choices)left+='<p>选择你要保留的权利，另一项交给对手。</p><div class="pOptions"><button id="pKeepInitiative">保留先手权<small>决定谁先行动</small></button><button id="pKeepDeploy">保留部署权<small>选边和部署顺序</small></button></div>'
 if(dec)left+=us?'<p>对手保留部署权，选择北侧，并指定我方先部署。</p><h4>每轮先行动的一方</h4>'+twos('first',first,'我方先行动','敌方先行动'):'<p>骑士团选择先行动。你决定从哪边部署，以及谁先放模型。</p><h4>我方部署区</h4><div class="pOptions">'+option('zone','north','北侧 ↑',zone==='north')+option('zone','south','南侧 ↓',zone==='south')+'</div><h4>先部署的一方</h4>'+twos('who',who,'我方先部署','敌方先部署')
 render(left,'<div id="pMap"></div>',dec?cta('进入部署','pDeploy'):choices?'':cta(r?'重新检定':'投掷双方 D20','pRoll'))
 if(!r)$('pStatus').innerHTML='<button id="pBack">‹ 返回军表</button>'
 if($('pBack'))$('pBack').onclick=()=>{status='';roster()}
 if($('pRoll'))$('pRoll').onclick=()=>{match.roll();strategy()}
 if(choices){
  $('pKeepInitiative').onclick=()=>{match.keep('initiative');strategy()}
  $('pKeepDeploy').onclick=()=>{match.keep('deployment');strategy()}
 }
 if(dec)$('pDeploy').onclick=()=>{match.begin({first,deploy:who,side:zone});step=2;nextWave()}
}
function nextWave(){
 if(match.p.stage==='ready'){readyPage();return}
 selected=match.side()===0?match.editable()[0]:null
 if(!selected&&match.side()===0){match.commit();nextWave();return}
 deploy()
}
function deploy(){
 const {p,units}=match,idx=p.step,us=match.side()===0
 const me=units.filter(v=>!v.side),u=selected
 const reserve=p.reserves[0],isReserve=idx>=2
 let left='<small class="pKicker">DEPLOYMENT　/　'+(idx+1)+' OF 4</small><h1>'+names[match.side()]+(isReserve?'保留部署':'主体部署')+'</h1><p>我方在'+(zone==='north'?'北':'南')+'侧　·　'+names[p.firstTurn]+'先行动　·　'+names[p.firstDeployment]+'先部署</p>'
 if(us){
  if(!isReserve){
   left+='<label class="pLabel" for="pKeep">最后放置的单位</label><select id="pKeep">'+me.map(v=>'<option value="'+v.id+'" '+(v.id===reserve[0]?'selected':'')+'>'+serial(v)+'　'+esc(v.name)+'</option>').join('')+'</select>'
   if(!p.firstTurn&&me.length>match.limit()-(p.extraReserve?.[0]||0))left+='<label class="pLabel"><input type="checkbox" id="pAdditional" '+(p.extraReserve?.[0]?'checked':'')+'> 花 1 指挥令多保留 1 人</label>'
   if(match.limit()>1)left+='<select id="pKeep2"><option value="">不追加保留</option>'+me.filter(v=>v.id!==reserve[0]).map(v=>'<option value="'+v.id+'" '+(v.id===reserve[1]?'selected':'')+'>'+serial(v)+'　'+esc(v.name)+'</option>').join('')+'</select>'
   if(match.limit()>2&&reserve.length>=2)left+='<select id="pKeep3"><option value="">不再追加</option>'+me.filter(v=>!reserve.slice(0,2).includes(v.id)).map(v=>'<option value="'+v.id+'" '+(v.id===reserve[2]?'selected':'')+'>'+serial(v)+'　'+esc(v.name)+'</option>').join('')+'</select>'
  }
  left+='<div class="pUnit">'+serial(u)+'　'+esc(u.name)+'<small>'+dim(u)+'</small></div>'+deploymentHelp(u)
  if(!u.offTable)left+='<p id="pCoord">X '+(24+u.x).toFixed(2)+'″　Y '+(24+u.y).toFixed(2)+'″　高度 '+u.z.toFixed(2)+'″</p><details id="pPrecise"><summary>输入底座中心坐标</summary><div class="pXY"><label>X <input id="pX" type="number" min="0" max="48" step=".01" value="'+(24+u.x).toFixed(2)+'"></label><label>Y <input id="pY" type="number" min="0" max="48" step=".01" value="'+(24+u.y).toFixed(2)+'"></label><button id="pAt">落位</button></div><small>西北角为原点，向东和向南递增，单位为英寸。</small></details><label class="pLabel">朝向　<b id="pBearing">'+compass(u)+'</b></label><input id="pFace" type="range" min="-180" max="180" value="'+u.facing+'">'+
   '<div class="pOptions"><button id="pReset">推荐位置</button><button id="pFocus">'+(zoomed?'返回全图':'放大部署区')+'</button></div>'+
   '<div class="pOptions">'+[['prone','俯卧',!['TAG','VH'].includes(u.type)],['camo','迷彩',u.traits.camo],['hidden','隐蔽部署',u.traits.hidden],['infiltrationAttempt','越线潜入 PH−3',u.infiltration]].filter(a=>a[2]).map(([k,l])=>'<button data-pose="'+k+'" aria-pressed="'+!!u[k]+'">'+l+'</button>').join('')+'</div>'
  left+='<h4>选择后点地图落位<small>右键指定朝向</small></h4>'+match.editable().map(v=>rosterLine(v,v.hidden?'隐蔽':v.camo?'迷彩':v.prone?'俯卧':'')).join('')
 }else left+='<p>对手按 300 分预设方案自动放置。红色编号表示已公开单位，保留单位到最后一步才出现。</p><h4>本步部署　'+match.editable().length+' 人</h4>'+match.editable().filter(v=>!v.hidden&&!v.camo&&!v.offTable).map(v=>'<div class="pAi">'+serial(v)+'　'+esc(v.name)+'<small>S'+v.s+'</small></div>').join('')
 render(left,'<div id="pMap"></div>',cta(us?'确认本步部署':'确认对手已部署','pCommit'))
 if($('pKeep')){
  if($('pAdditional'))$('pAdditional').onchange=e=>{
   p.extraReserve=[Number(e.target.checked),0]
   const ids=reserve.slice(0,match.limit())
   if(e.target.checked)ids.push(me.find(v=>!ids.includes(v.id)).id)
   match.reserve(ids);nextWave()
  }
  if($('pKeep3'))$('pKeep3').onchange=e=>{match.reserve(e.target.value?[...reserve.slice(0,2),+e.target.value]:reserve.slice(0,2));nextWave()}
  $('pKeep').onchange=e=>{match.reserve([+e.target.value]);nextWave()}
  if($('pKeep2'))$('pKeep2').onchange=e=>{match.reserve(e.target.value?[reserve[0],+e.target.value]:[reserve[0]]);nextWave()}
 }
 if($('pStandby'))$('pStandby').onclick=()=>guard(()=>{match.standby(u,!u.offTable);status='';deploy()})
 if(us&&!u.offTable){
  $('pAt').onclick=()=>guard(()=>{
   const x=$('pX').valueAsNumber-24,y=$('pY').valueAsNumber-24
   if(!Number.isFinite(x+y))throw Error('请输入有效的 X 和 Y')
   const z=Math.max(0,...walls.filter(w=>pointRect({x,y},w)<.00001).map(w=>w.height))
   match.place(u,x,y,z);status='';deploy()
  })
  $('pFace').oninput=e=>{u.facing=+e.target.value;$('pBearing').textContent=compass(u);mapOverlay()}
  $('pReset').onclick=()=>{match.auto(u);status='';deploy()}
  $('pFocus').onclick=()=>{zoomed=!zoomed;present();$('pFocus').textContent=zoomed?'返回全图':'放大部署区'}
 }
 $('pCommit').onclick=()=>guard(()=>{status=match.commit().join('　');if(us&&!isReserve&&p.extraReserve?.[0]&&reserve.length===match.limit())match.state.commandTokens[0]--;zoomed=false;nextWave();$('pScroll').scrollTop=0})
}
function readyPage(){
 step=3;selected=null
 const p=match.p
 const previewTeams=createSquads({troops:match.units,battle:match})
 const planned=[]
 const opponent=previewTeams.plans(match.units.at(-1))[0]
 const title=o=>'G'+match.units[o.ids[0]].combatGroup+' · '+o.type+' L'+o.level+'　'+o.ids.map(id=>serial(match.units[id])).join(' / ')
 const formations='<h4>初始火力组　/　免费</h4><div id="pFormations"></div>'+(opponent?'<p>对手　'+esc(title(opponent))+'</p>':'')
 render('<small class="pKicker">READY　/　04</small><h1>部署完成</h1><p>'+esc(list.name)+'　'+list.cost+' 分　对阵　军事骑士团 300 分</p><h3>'+names[p.firstTurn]+'先行动</h3><p>我方'+(zone==='north'?'北':'南')+'侧　·　'+names[p.firstDeployment]+'先部署</p>'+formations+'<h4>战前后勤　/　剩余 '+match.state.commandTokens[0]+' 枚指挥令</h4><label class="pLabel"><input type="checkbox" id="pSupply"> 花 1 指挥令换取 2 枚速球标记</label><p>在我方主动轮两道命令之间申请空投。首枚自选，第二枚随机，分别按 PH 15 检定。骑士团放弃后勤。</p>'+(!p.firstTurn?'<p>对方将花费 1 指挥令，在我方首个战术阶段削减最多 2 枚常规令。</p>':'<label class="pLabel"><input type="checkbox" id="pCut" checked> 花 1 指挥令，削减敌方首轮 2 枚常规令</label>')+'<h4>歼灭战计分</h4><div class="pAi">击杀敌军 / 保全己方<small>各 0–4 OP</small></div><p>75–150 分得 1 OP，151–250 分得 3 OP，超过 250 分得 4 OP。敌方中尉被击杀再得 2 OP。中央装置仅作地形。</p><h4>对局操作</h4><p>选左栏队员，空格出击。各战斗组分别用令。按 M 查看任务，其他技能在「更多行动」中选择。</p>','<div id="pMap"></div>',cta('开始战斗','pStart'))
 let choices=[]
 const selection=()=>{
  const o=choices[$('pSquad')?.value]
  return o&&{...o,leaderId:+$('pLeaderId').value}
 }
 function showPlans(){
  // Validate each subsequent proposal against all earlier teams in a scratch
  // deployment, so limits, group membership and 8-inch coherency stay identical.
  const preview=createSquads({troops:match.units.map(u=>({...u})),battle:match})
  preview.initial(planned)
  choices=preview.plans(match.units[0],{reform:false})
  const panel=$('pFormations')
  panel.innerHTML=planned.map((o,i)=>'<div class="pAi"><span>'+esc(title(o))+'<small>队长 '+serial(match.units[o.leaderId])+'</small></span><button data-unplan="'+i+'">移除</button></div>').join('')+
    (choices.length?'<select id="pSquad" aria-label="选择初始火力组"><option value="">'+(planned.length?'选择下一组':'暂不组队')+'</option>'+choices.map((o,i)=>'<option value="'+i+'">'+esc(title(o))+'</option>').join('')+'</select><div id="pLeader"></div>':'<p>当前站位下没有其他可用编组。战中可在「更多行动」里调整。</p>')
  for(const b of panel.querySelectorAll('[data-unplan]'))b.onclick=()=>{planned.splice(+b.dataset.unplan,1);showPlans()}
  if($('pSquad'))$('pSquad').onchange=e=>{
   const o=choices[e.target.value]
   $('pLeader').innerHTML=!o?'':'<label class="pLabel" for="pLeaderId">队长</label><div class="pOptions"><select id="pLeaderId">'+o.leaders.map(id=>'<option value="'+id+'" '+(o.leaderId===id?'selected':'')+'>'+serial(match.units[id])+' '+esc(match.units[id].name)+'</option>').join('')+'</select><button id="pAddSquad">加入编组</button></div><p>开始战斗时自动加入当前选择。要继续编组，请先点「加入编组」。</p>'
   if(o)$('pAddSquad').onclick=()=>{planned.push(selection());showPlans()}
  }
 }
 showPlans()
 $('pStart').onclick=async()=>{
  match.initialTeams=[...planned,selection(),opponent].filter(Boolean)
  $('pStart').disabled=true
  match.cut=p.firstTurn?!!$('pCut')?.checked:true
  for(const t of [p.firstTurn,1-p.firstTurn])SB.logistics(match.state,t,t===0&&$('pSupply').checked)
  pre.start(match.state)
  installMatch(match)
  ctrl.abort()
  document.body.prepend(canvas)
  root.remove()
  delete document.body.dataset.launch
  for(const model of modelCache.values())model.traverse(o=>{if(o.isMesh)o.geometry.dispose()})
  modelCache.clear()
  await enter()
 }
}
function guard(fn){
 try{fn()}catch(e){status=e.message;$('pStatus').textContent=status;$('pStatus').className='note'}
}
let boxSize=0,shift=0
function drawMap(w,h){
 const side=zone==='south'?1:-1
 boxSize=zoomed?Math.min(48,Math.max(23,19*w/h)):50
 let scale=Math.min(w/boxSize,h/(zoomed?22:50))
 const a=w/(2*scale),b=h/(2*scale)
 shift=zoomed?Math.max(-24+b,Math.min(24-b,selected?.y??side*15)):0
 if(b>=24)shift=0
 Object.assign(plan,{left:-a,right:a,top:b,bottom:-b})
 plan.up.set(0,0,-1);plan.position.set(0,80,shift);plan.lookAt(0,0,shift);plan.updateProjectionMatrix()
 const fog=scene.fog;scene.fog=null
 renderer.render(scene,plan);scene.fog=fog
 mapOverlay()
}
function mapOverlay(){
 const el=$('pMap');if(!el)return
 const a=plan.right,b=plan.top,r=zone==='north'?-1:1,sideY=r===-1?-24:12
 const v=step===2&&match.side()===0?selected:null
 const bounds=v&&!v.offTable?pre.deploymentBounds(v,{attemptInfiltration:v.infiltrationAttempt}):null
 const valid=bounds?'<rect x="-24" y="'+(bounds.min-24)+'" width="48" height="'+(bounds.max-bounds.min)+'" fill="#61ecf8" opacity=".1" stroke="#afffff" stroke-width=".08"/>':''
 const extra=bounds&&v.forwardDeployment?'<rect x="-24" width="48" y="'+(r===-1?-12:12-v.forwardDeployment)+'" height="'+v.forwardDeployment+'" fill="#ffc43e32" stroke="#ffda76" stroke-dasharray=".4 .2" stroke-width=".12"/>':''
 const dots=match.units.filter(u=>u.placed&&!u.deploymentPending&&(!u.hidden||!u.side)).map(u=>{
  const active=u===v,rad=widthOf(u),c=active?'#ffd05f':u.side?'#ff896a':'#7ef1ef'
  const ring=active?'<circle r="'+(rad+.19)+'" fill="none" stroke="#ffe096" stroke-width=".085"/>':''
  const facing='<g transform="rotate('+u.facing+')"><path d="M '+(rad+.45)+' 0 l -.45 -.26 v .52 Z" fill="'+c+'"/>'+(!active?'':'<path d="M0 -4 A4 4 0 0 1 0 4 Z" fill="#ffd36b33" stroke="#ffd36b" stroke-width=".05" stroke-dasharray=".17 .1"/>')+'</g>'
  return '<g transform="translate('+u.x+' '+u.y+')">'+ring+facing+'<circle r="'+rad+'" fill="'+(u.side?'#702d23':'#0d4556')+'" stroke="'+c+'" stroke-width=".085" '+(u.hidden?'stroke-dasharray=".12 .08"':'')+'/><text x="0" y=".18" font-size=".5" fill="white" text-anchor="middle">'+(u.side&&u.camo?'?':number(u.slot))+'</text>'+(u.camo||u.hidden?'<text y="-.62" text-anchor="middle" fill="#fff" font-size=".57">'+(u.hidden?'H':'◇')+'</text>':'')+'</g>'
 }).join('')
 el.innerHTML='<svg id="pBoard" viewBox="'+[-a,shift-b,2*a,2*b].join(' ')+'" preserveAspectRatio="none"><defs><pattern id="pGrid" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0 H0 V1" fill="none" stroke="#ffffff24" stroke-width=".04"/></pattern></defs><rect x="-24" y="-24" width="48" height="48" fill="url(#pGrid)" stroke="#d8ffc9" stroke-width=".09"/><rect x="-24" y="'+sideY+'" width="48" height="12" fill="#00d8ff32" stroke="#61e2ff" stroke-width=".09"/><rect x="-24" y="'+(-12-sideY)+'" width="48" height="12" fill="#ff422e38" stroke="#ff9078" stroke-width=".09"/>'+valid+extra+'<path d="M-24 0 H24" stroke="#ffe09c" stroke-width=".07" stroke-dasharray=".37 .26"/>'+dots+'<g id="pGhost" visibility="hidden"><circle r="'+widthOf(v)+'" stroke-width=".09" fill="#fff2"/><text y="-1.2" font-size=".68" text-anchor="middle" fill="white" stroke="#111" stroke-width=".16" paint-order="stroke"></text></g></svg><div class="pNorth">↑ 北　/　'+(zone==='north'?'我方':'敌方')+'</div><div class="pSouth">'+(zone==='south'?'我方':'敌方')+'　/　南 ↓</div>'
}
function mapAction(e,commit){
 if(step!==2||!selected||selected.offTable||!e.target.closest('#pMap'))return
 const svg=$('pBoard'),pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
 const u=selected,{x,y}=pt
 if(e.type==='contextmenu'){
  e.preventDefault()
  u.facing=Math.round(Math.atan2(y-u.y,x-u.x)*180/Math.PI)
  $('pFace').value=u.facing;$('pBearing').textContent=compass(u)
  mapOverlay();return
 }
 const z=Math.max(0,...walls.filter(t=>pointRect(pt,t)<.00001).map(t=>t.height))
 if(commit){
  const pick=match.editable().find(v=>Math.hypot(v.x-x,v.y-y)<widthOf(v))
  if(pick&&pick!==u){selected=pick;status='';deploy();return}
  guard(()=>{match.place(u,x,y,z);status='';deploy()})
 }else{
  const err=placementError(u,{x,y,z},match.state,walls)
  const g=$('pGhost')
  g.setAttribute('visibility','visible');g.setAttribute('transform','translate('+x+' '+y+')')
  g.firstChild.setAttribute('stroke',err?'#ff8555':'#fff08a')
  g.lastChild.textContent=err||('高度 '+z.toFixed(2)+'″')
 }
}
async function run(){
 if(location.hash&&location.hash!=='#its18')return enter()
 document.body.dataset.launch='true'
 root.id='launch';document.body.append(root)
 root.textContent='正在载入东港街区…'
 db=await openCatalog()
 ctrl=new AbortController()
 const signal=ctrl.signal
 window.addEventListener('resize',present,{signal})
 root.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(b){
   const d=b.dataset
   if(d.saved!=null){
    const entry=savedEntries()[+d.saved]
    if(entry){chosen=-1;loadArmy(entry.code);roster();$('pScroll').scrollTop=0}
   }
   if(d.example!=null){chosen=+d.example;loadArmy(examples[chosen].code);roster();$('pScroll').scrollTop=0}
   if(d.unit!=null){portrait20=false
    selected=step===0?list.units[+d.unit]:match.units[+d.unit];sample=0
    if(!step)inspect();else {status='';deploy()}
   }
   if(d.s!=null){portrait20=false;sample=+d.s;inspect()}
   if(d.decision){
    if(d.decision==='zone')zone=d.key
    if(d.decision==='first')first=+d.key
    if(d.decision==='who')who=+d.key
    strategy()
   }
   if(d.pose){
    const u=selected
    u[d.pose]=!u[d.pose]
    if(d.pose==='hidden'&&u.hidden)u.camo=false
    if(d.pose==='camo'&&u.camo)u.hidden=false
    if(d.pose==='infiltrationAttempt'&&!u.infiltrationAttempt&&placementError(u,u,match.state,walls))match.auto(u)
    deploy()
   }
  }else mapAction(e,true)
 })
 root.addEventListener('contextmenu',e=>mapAction(e,true))
 root.addEventListener('pointerdown',e=>{if(!step&&e.target===canvas){drag=e.clientX;canvas.setPointerCapture(e.pointerId)}})
 root.addEventListener('pointermove',e=>{
  if(!step&&drag!==null){look+=(e.clientX-drag)*.012;drag=e.clientX;preview()}
  if(step===2)mapAction(e,false)
 })
 root.addEventListener('pointerup',()=>drag=null)
 root.addEventListener('pointercancel',()=>drag=null)
 const requested=new URLSearchParams(location.search).get('roster')
 if(requested)chosen=Math.max(0,examples.findIndex(e=>e.id===requested))
 loadArmy(examples[chosen].code)
 if(new URLSearchParams(location.search).get('unit')==='131'&&list?.units){
  selected=list.units.find(u=>u.unitId===131)||selected
  look=3.48
 }
 roster()
}
run().catch(e=>{console.error(e);$('bootError').hidden=false;$('bootError').querySelector('p').textContent=e.message})

