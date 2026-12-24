import {draftAir,groupEffects,reserve,restriction} from './air-team20.js'
import {checkDrop,landing,jumpPH,modes,visibleUnits} from './airborne19.js'
import {widthOf} from './scale.js'
import {number} from './team.js'
const label={combatJump:'战斗空降',parachutist:'伞降'}
const coords=p=>'X '+(24+p.x).toFixed(2)+'″ · Y '+(24+p.y).toFixed(2)+'″ · 高 '+p.z.toFixed(2)+'″'
export function showHidden({$,popup},u,preview,enter){
 const p=u.hiddenRecord||u
 popup('<small class="blue">隐蔽部署　/　B'+number(u.slot)+'</small><h2>'+u.name+'</h2><p>'+coords(p)+' · '+(p.prone?'俯卧':'站立')+' · 朝向 '+p.facing+'°</p><p>'+(preview?(preview!==u?'记录位置已被占用，移至最近合法点 '+coords(preview):'消耗自身命令，从记录位置出场并行动。'):'记录位置被占用，附近没有合法落脚点。')+'</p><button id="holdHidden">保持隐蔽</button> <button class="hot" id="showHidden">出场并行动</button>')
 $('holdHidden').onclick=()=>$('modal').close()
 $('showHidden').disabled=!preview
 $('showHidden').onclick=()=>{$('modal').close();enter()}
}
export function showAir({$,popup},u,env,roll,enter){
 let action=modes(u)[0],failure=null,selected=null,angle=u.facing
 const lead=u,party=[lead],spots=[]
 let results=null
 const others=env.troops.filter(v=>v!==lead&&v.side===lead.side&&v.offTable&&v.airborneOrderAvailable)
 const occupied=()=>reserve(env,results||spots)
 const {walls,troops,nodes}=env,own=u.deploymentSide==='south'?12:-24
 const dot=(v,c,r)=>'<circle cx="'+v.x+'" cy="'+v.y+'" r="'+r+'" fill="'+c+'" stroke="#fff" stroke-width=".06"/>'
 const map='<rect x="-24" y="-24" width="48" height="48" fill="#0a2330"/><rect x="-24" y="'+own+'" width="48" height="12" fill="#11525f"/><rect x="-24" y="'+(-12-own)+'" width="48" height="12" fill="#532e37"/>'+
  [...walls,...(walls.stairs||[]).flatMap(s=>s.parts)].map(w=>'<rect transform="translate('+w.cx+' '+w.cy+') rotate('+(-Math.atan2(w.sn,w.cs)*180/Math.PI)+')" x="'+(-w.w/2)+'" y="'+(-w.h/2)+'" width="'+w.w+'" height="'+w.h+'" fill="'+(w.height>1.6?'#456276':'#516565')+'" stroke="#a4b8bf" stroke-width=".08"/>').join('')+
  dot({x:0,y:0},'#e69833',.64)+nodes.map(n=>dot(n,'#c691ff',.5)).join('')+(walls.zones||[]).map(z=>dot(z,'#fbffff66',z.r||2.34)).join('')+
  visibleUnits(troops).map(v=>dot(v,v.side?'#fb6350':'#3acfd5',widthOf(v))+'<text x="'+v.x+'" y="'+(v.y+.19)+'" text-anchor="middle" fill="black" font-size=".57">'+(v.side&&v.camo?'?':number(v.slot))+'</text>').join('')
 const dialog=$('modal')
 const guard=e=>{if(failure)e.preventDefault()}
 dialog.addEventListener('cancel',guard)
 dialog.addEventListener('close',()=>dialog.removeEventListener('cancel',guard),{once:true})
 function render(){
  selected=null
  const partners=spots.length||!others.length?'':'<div id="airParty"><small>协同空降　·　最多 4 人</small>'+others.map(v=>{
   const why=restriction(lead,v,action,env)||(!party.includes(v)&&party.length===4?'已满 4 人':'')
   return '<label><input type="checkbox" data-partner="'+v.id+'" '+(party.includes(v)?'checked ':'')+(why?'disabled':'')+'> B'+number(v.slot)+' '+v.name+' <small>G'+v.combatGroup+' '+why+'</small></label>'
  }).join('')+'</div>'
  const marks=(results||spots).filter(j=>j.p).map(j=>dot(j.p,'#e5b345',widthOf(troops[j.id]))).join('')
  popup('<section id="airPanel"><svg id="airMap" viewBox="-24 -24 48 48" aria-label="北向上 · 选择落点">'+map+marks+'<g id="dropMark"></g></svg><div><small class="blue">桌外待命　/　B'+number(u.slot)+' · S'+u.s+'</small><h2>'+u.name+'</h2>'+
  (spots.length&&!failure?'<strong>协同 · '+(spots.length+1)+' / '+party.length+'　'+label[action]+'</strong>':failure?'<strong class="red">D20 掷出 '+failure.die+' ＞ PH '+failure.sv+' · 空降失败</strong>':modes(u).map(a=>'<button data-air="'+a+'" aria-pressed="'+(a===action)+'">'+label[a]+(a==='combatJump'?' PH '+jumpPH(u):'')+'</button>').join(' '))+partners+
  '<p>'+(failure?'请重新点选青色己方部署区桌边，不再掷骰。':action==='combatJump'?'点选地面或屋顶。确认后掷一次 PH，失败须回到己方部署区桌边。'+(u.combatJumpExplosion?' 落地爆破，波及友军会取消爆破。':''):'点选桌边，自动贴边，无需投骰。'+(u.parachutistDZ?'可进入敌方部署区。':'避开红色敌方部署区。'))+'</p><small>↑ 北　·　青色为我方　·　灰色为建筑</small><p id="airHint" role="status">请在图中点选落点</p><label>朝向　<output id="az">'+angle+'°</output><input type="range" min="-180" max="180" id="airFace" value="'+angle+'"></label><p>'+(party.length>1?'矛头 B'+number(lead.slot)+' · 1 指挥令 + G'+lead.combatGroup+' 常规令 1 枚。各人失去本轮自身命令。':'使用自身命令。')+'本令无局部掩体。</p><button id="airConfirm" class="hot" disabled>确定'+(failure?'回退':spots.length+1<party.length?'落点，下一人':party.length>1?'协同入场':'')+(party.length===1&&!failure?label[action]:'')+'</button>'+(failure?'':' <button id="airCancel">继续待命</button>')+'</div></section>')
  for(const b of dialog.querySelectorAll('[data-air]'))b.onclick=()=>{action=b.dataset.air;party.splice(1);render()}
  for(const b of dialog.querySelectorAll('[data-partner]'))b.onchange=()=>{
   const v=troops[+b.dataset.partner]
   if(b.checked)party.push(v);else party.splice(party.indexOf(v),1)
   render()
  }
  if($('airCancel'))$('airCancel').onclick=()=>dialog.close()
  function mark(){
   if(!selected)return
   const {p,can,reason}=selected,r=widthOf(u),c=can?'#fed763':'#ff5b46'
   $('dropMark').innerHTML='<g transform="translate('+p.x+' '+p.y+') rotate('+angle+')"><circle r="'+r+'" stroke="'+c+'" fill="#ffcc4440" stroke-width=".18"/><path d="M0 0 H2 l-.6 -.4 v.8 L2 0" stroke="'+c+'" fill="'+c+'" stroke-width=".14"/></g>'
   $('airHint').textContent=can?coords(p):reason
   $('airConfirm').disabled=!can
  }
  $('airFace').oninput=e=>{angle=+e.target.value;$('az').textContent=angle+'°';mark()}
  $('airMap').onclick=e=>{
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform($('airMap').getScreenCTM().inverse())
   selected=checkDrop(u,p,action,occupied(),!!failure);mark()
  }
  $('airConfirm').onclick=()=>{
   if(!selected?.can||!u.offTable)return
   if(failure){
    const j=landing(u,selected.p,action,occupied(),roll,failure)
    if(j.error){$('airHint').textContent=j.error;return}
    results[party.indexOf(u)]={...j,facing:angle}
   }else{
    spots.push({id:u.id,p:selected.p,facing:angle})
    if(spots.length<party.length){u=party[spots.length];angle=u.facing;render();return}
    results=draftAir(party,action,spots,env,roll)
   }
   failure=results.find(j=>j.fallbackPending)
   if(failure){u=troops[failure.id];angle=failure.facing;render();return}
   dialog.removeEventListener('cancel',guard);dialog.close()
   const final=groupEffects(party,results,env)
   enter(final.length===1?final[0]:final)
  }
 }
 render()
}
