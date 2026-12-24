// The preview never touches the order pool, unit transforms, command tokens or dice.
import {statusName} from './life.js'
import {number} from './team.js'
import {treatmentNames} from './medical.js'
const percent=p=>+(p*100).toFixed(2)+'%'
const keys=['doctor','contactKit','medikit']
export function aidPanel({modal,open,medical,u,budget,trail,start,accept}){
 const patients=medical.patients(u),routes=medical.plans(u,budget,trail)
 let choices=routes,stationary=null
 const allowMovement=routes.some(job=>job.d>.0001)
 let target=choices[0]?.target||patients[0],kind=null,limit=0
 const code=t=>(t.side?'R':'B')+number(t.slot)
 const plan=k=>choices.find(x=>x.target===target&&x.kind===k)
 const label=k=>treatmentNames[k]
 function draw(){
  const count=medical.tokens[u.side],max=target?medical.available(u,target):0
  if(!plan(kind))kind=keys.find(plan)
  limit=Math.min(limit,max)
  const selected=plan(kind)
  const list=patients.map(t=>'<button data-patient="'+t.id+'" aria-pressed="'+(target===t)+'"><small>'+code(t)+'　'+statusName(t)+'</small>'+t.name+'<em>PH '+t.ph+'</em></button>').join('')
  const cards=keys.map(k=>{
   const job=plan(k),name='<b>'+label(k)+'</b>'
   if(!job)return '<button disabled>'+name+'<small>'+(k==='medikit'?'没有合法射界或已接触':'剩余移动内无法接触')+'</small></button>'
   const {info:i,risk,d,origin}=job,again=k==='doctor'?limit:0
   const cure=again?1-(1-i.success)**(again+1):i.success
   const death=again?1-cure:i.lethal
   const rule=k==='doctor'?'WIP '+i.sv+(again?' · 最多重掷 '+again+' 次':''):k==='medikit'?'BS '+i.sv+' → PH '+i.ph:'直接投 PH '+i.ph
   const location=d>.0001?'前进 '+d.toFixed(2)+'″':origin&&origin.d<trail.at(-1).d?'沿途 '+origin.d.toFixed(2)+'″ 处':'原地'
   const range=k==='medikit'?' · 射距 '+i.range.toFixed(1)+'″'+(i.cover?' · 掩护 −3':''):' · 轮廓接触'
   return '<button data-method="'+k+'" aria-pressed="'+(kind===k)+'"><div>'+name+'<strong>'+percent(cure)+'</strong></div><span>'+rule+'</span><small>'+location+range+'<br>阵亡 '+percent(death)+(i.miss?' · 打偏 '+percent(i.miss):'')+'</small><small class="'+(risk?'red':'blue')+'">'+(risk?'预计 '+risk+' 人可射击医生':'预计无反应射击')+'</small></button>'
  }).join('')
  const reroll=plan('doctor')?'<div class="aidTokens"><span>医生 WIP 失败时　'+(!max?(count?'伤员没有 Cube':'指挥令已用尽'):'')+'</span>'+(max?'<select aria-label="失败时最多重掷次数" id="aidLimit">'+Array.from({length:max+1},(_,i)=>'<option value="'+i+'" '+(i===limit?'selected':'')+'>'+(i?'最多重掷 '+i+' 次':'不重掷')+'</option>').join('')+'</select>':'')+'<small>每次重掷用 1 枚指挥令，成功即停。医疗包不能重掷。</small></div>':''
  const movement=allowMovement?'<label style="display:block;margin:10px 0;color:#c3d9df"><input type="checkbox" id="aidStay" '+(choices===stationary?'checked':'')+'> 不再前进，只用当前位置和已经走过的路线</label>':''
  const summary=target?'<div class="aidPatients">'+list+'</div><h3>'+target.name+'　<small>VITA 0 / '+target.max+'　·　PH '+target.ph+'　·　'+(target.state==='nwi'?'仍可行动，救治失败会阵亡':'昏迷俯卧，救活后起身并恢复 1 点')+'</small></h3>'+movement+'<div class="aidChoices">'+cards+'</div>'+reroll:'<p>没有可救治的队友。只有 VITA 归零后昏迷或进入不怕疼的友军能接受救援。STR 单位需要维修。</p>'
  open('<div id="aidPanel"><small class="blue">战地救援　/　'+code(u)+'　'+u.name+'　·　剩余移动 '+budget.toFixed(1)+'″　·　指挥令 '+count+' / 4</small><h2>选择伤员和救援方式</h2>'+summary+
   '<div class="aidFooter"><small>'+(selected?(start?'使用 1 道命令':'本令第二项技能')+' · 施救时不能还击':target?'本令无法救治该目标':'')+'</small><button id="aidBack">返回</button>'+(selected?'<button id="aidGo" class="hot">确认'+label(kind)+' → '+target.name+'</button>':'')+'</div></div>')
  const el=modal.querySelector('#aidPanel')
  el.querySelectorAll('[data-patient]').forEach(b=>b.onclick=()=>{target=patients.find(t=>t.id===Number(b.dataset.patient));kind=null;limit=0;draw()})
  el.querySelectorAll('[data-method]').forEach(b=>b.onclick=()=>{kind=b.dataset.method;draw()})
  const stay=el.querySelector('#aidStay')
  if(stay)stay.onchange=()=>{
   if(stay.checked)stationary??=medical.plans(u,0,trail)
   choices=stay.checked?stationary:routes
   kind=null;limit=0;draw()
  }
  const menu=el.querySelector('select')
  if(menu)menu.onchange=()=>{limit=Number(menu.value);kind='doctor';draw()}
  el.querySelector('#aidBack').onclick=()=>modal.close()
  if(selected)el.querySelector('#aidGo').onclick=()=>{modal.close();accept(selected,kind==='doctor'?limit:0)}
 }
 draw()
}
