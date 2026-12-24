import {bodyHeight} from './scale.js'
import * as T from 'three'
import {number,teams,armyVersion,termName} from './team.js'
import {statusName,down} from './life.js'
import {loadGLB,releaseModel} from './studio-glb.js'
import {OBJLoader} from 'three/examples/jsm/loaders/OBJLoader.js'
export function studio({$,battle,troops,renderer,H,BASE,pause}){
const panel=$('studio'),stage=new T.Scene(),cam=new T.PerspectiveCamera(28,1,.025,22)
// Faint machined backdrop keeps the silhouettes legible at both zoom levels.
const back=document.createElement('canvas')
back.width=1536;back.height=950
const ctx=back.getContext('2d')
const grad=ctx.createRadialGradient(770,352,75,765,408,750)
grad.addColorStop(0,'#3c5867');grad.addColorStop(.5,'#1e3542');grad.addColorStop(1,'#0b1928')
ctx.fillStyle=grad;ctx.fillRect(0,0,1536,950)
ctx.fillStyle='#9ad7ea23'
for(let x=0;x<1536;x+=24)for(let y=0;y<950;y+=24)ctx.fillRect(x,y,1.5,1.5)
ctx.strokeStyle='#c3e5ef19';ctx.lineWidth=1
for(let radius of [300,340,355,401]){
  ctx.beginPath();ctx.arc(768,455,radius,0,Math.PI*2);ctx.stroke()
}
ctx.fillStyle='#e6faff33'
for(let k=0;k<144;k++){
  ctx.save();ctx.translate(768,455);ctx.rotate(2*Math.PI*k/144);ctx.fillRect(342,0,k%6?4:11,1.5);ctx.restore()
}
stage.background=new T.CanvasTexture(back);stage.background.colorSpace=T.SRGBColorSpace
stage.add(new T.HemisphereLight(0xe6fbff,0x9da7ba,1.54))
for(let [x,y,z,col,p] of [[-3,4,4,0xffe2c0,2.35],[3,3,-2,0x79dbff,3.6],[3,0,2,0xb7d5ff,.68]]){
let l=new T.DirectionalLight(col,p);l.position.set(x,y,z);stage.add(l)}
const deck=new T.Mesh(new T.CylinderGeometry(.92,.97,.13,80),new T.MeshStandardMaterial({color:0x244556}))
deck.position.y=-.067;stage.add(deck)
for(let i=0;i<60;i++){
let tick=new T.Mesh(new T.BoxGeometry(.006,.006,i%5?.032:.082),new T.MeshBasicMaterial({color:i%5?0x547389:0xffbd54}))
let a=i*Math.PI/30;tick.position.set(.835*Math.sin(a),0,.835*Math.cos(a));tick.rotation.y=a;stage.add(tick)}
let view=new T.Group();stage.add(view)
let spin=2.65,dist=4.83,idx=0,drag=null
const size=battle?Math.max(10,battle.list.units.length):troops.length/2,slots=$('slots')
panel.querySelector('header small').textContent='INFI　 /　 ARMORY　　'+size+' + '+size
slots.style.setProperty('--slots',size)
const ordered=troops.slice().sort((a,b)=>a.side-b.side||a.slot-b.slot)

function show(id){
idx=id;let u=troops[idx];view.clear();if(battle)dist=4.83*bodyHeight(u)/H
const team=battle&&!u.side?battle.list:teams[u.side],list=team.units.slice(0,size)
const total=k=>list.reduce((acc,item)=>acc+item[k],0)
panel.dataset.side=u.side
panel.querySelector('header small').textContent=team.name+'　/　'+total('points')+' PT　·　'+(battle&&!u.side?team.swc:total('swc'))+' SWC'
let m=(u.custom||u.root).clone()
m.visible=true;m.position.set(0,BASE,0);m.rotation.set(0,0,0)
if(!u.custom||u.custom.userData.articulated){m.children[0].position.y=0;m.children.slice(1).forEach(l=>l.rotation.x=0)}
let base=u.base.clone();base.visible=true;base.position.set(0,0,0);view.add(m,base)
$('identity').textContent=(u.side?'R':'B')+number(u.slot)+'　'+u.name+'　/　'+u.roman
$('specs').textContent=u.gun+'　/　'+u.points+' PT　·　'+u.swc+' SWC'+(u.traits.lt?'　·　中尉':'')
$('statsGrid').innerHTML=[['MOV',u.move+'–'+u.second],['CC',u.cc],['BS',u.bs],['PH',u.ph],['WIP',u.wip],['ARM',u.arm],['BTS',u.bts],[u.stat,u.max],['S',u.s],['AVA',u.ava===255?'∞':u.ava]].map(([label,val])=>'<div><small>'+label+'</small><b>'+val+'</b></div>').join('')
const description=w=>({'No Wound Incapacitation':'不怕疼 · NWI','Remote Presence':'遥控存在','Martial Arts L1':'武术 L1','Martial Arts L2':'武术 L2','Martial Arts L3':'武术 L3','Camouflage':'迷彩','Hidden Deployment':'隐蔽部署','Infiltration':'潜入','Doctor':'医生','Hacker':'黑客','Lieutenant':'中尉','Tactical Awareness':'战术意识','Number 2':'二把手','Courage':'勇气','Frenzy':'狂暴','Stealth':'潜行','Impetuous':'鲁莽','Religious Troop':'虔信部队','Specialist Operative':'专业特工','Chain of Command':'指挥链','Multispectral Visor L2':'多光谱目镜 L2'}[w.name]||termName(w))
const badges=u.skills.map(w=>'<span title="'+termName(w)+'">'+description(w)+'</span>').join('')
$('abilityList').innerHTML='<div class="liveline">'+u.type+'　·　'+u.stat+'　'+u.hp+' / '+u.max+'　'+(statusName(u)||(u.hp===u.max?'完好':'负伤'))+(down(u)?' · 俯卧':u.immA?' · 束缚 A':'')+'</div><h3>特殊技能</h3><div class="chips">'+(badges||'无')+'</div>'
if(u.traits.nwi){
 const button=document.createElement('button')
 button.disabled=!u.hp
 button.id='nwiChoice'
 button.textContent='归零时'+(u.useNwi?'启用不怕疼':'选择昏迷')+'　↻'
 button.onclick=()=>{u.useNwi=!u.useNwi;show(id)}
 $('abilityList').append(button)
}
const words=list=>list.map(termName).join(' · ')||'无'
$('loadout').innerHTML='<small>ARMY　'+u.factionId+' / '+u.unitId+' / '+u.groupId+' / '+u.optionId+'</small><strong>'+u.unitName+'</strong><h3>主武器　B'+u.primary.b+'　PS '+u.shotPS+'</h3><div>'+u.primary.name+' · '+(u.ap?'AP':'N')+(u.traits.shock?' + Shock':'')+(u.traits.sd?' +1SD':'')+'</div><h3>配置武器</h3><div>'+words(u.weapons)+'</div><h3>装备</h3><div>'+words(u.equip)+'</div><p>'+(u.traits.doctor?'H 现场救援 · 医生 WIP '+u.wip+'，医疗枪 BS '+u.bs+'，接触医疗包投队友 PH。':'本版可用主武器与近战武器。部分特殊技能和装备仅展示。')+'</p>'
$('rotateModel').disabled=!u.custom||!!u.custom.userData.articulated
$('status').textContent=u.custom?'本机 '+u.custom.userData.format+' · 本局生效':'CB Army '+armyVersion+'　/　拖动旋转 · 滚轮缩放'
Array.from(slots.children).forEach((b,j)=>{
  const v=ordered[j]
  b.className=v.id===id?'hot':v.side?'red':'blue'
  b.setAttribute('aria-pressed',v.id===id?'true':'false')
})
}
ordered.forEach(u=>{
 const b=document.createElement('button')
 b.textContent=u.name
 b.title=(u.side?'R':'B')+number(u.slot)+'　'+u.gun
 b.onclick=()=>show(u.id)
 slots.append(b)
})
$('inspect').onclick=()=>{pause();panel.hidden=false;show(idx);}
$('leave').onclick=()=>{panel.hidden=true;drag=null}
panel.onpointerdown=e=>{if(e.target===panel){drag=e.clientX;panel.setPointerCapture(e.pointerId)}}
panel.onpointermove=e=>{if(drag!==null){spin+=(e.clientX-drag)*.011;drag=e.clientX}}
panel.onlostpointercapture=()=>drag=null
panel.onwheel=e=>{if(e.target.closest('header,section,footer'))return;dist=T.MathUtils.clamp(dist+e.deltaY*.002,2.1,6)}
$('clearModel').onclick=()=>{let u=troops[idx];if(u.custom){releaseModel(u.custom);u.custom=null;show(idx)}}
$('upload').onchange=async e=>{
let files=Array.from(e.target.files),obj=files.find(f=>/\.obj$/i.test(f.name)),tex=files.find(f=>/\.(jpe?g|png|webp)$/i.test(f.name)),u=troops[idx]
e.target.value=''
try{
let wrap
const H=bodyHeight(u)
const glb=files.find(f=>/\.glb$/i.test(f.name))
if(glb){
 wrap=await loadGLB(await glb.arrayBuffer(),H-BASE)
}else{
if(!obj)throw Error('请选择 GLB 或 OBJ')
let model=new OBJLoader().parse(await obj.text()),map=null
if(tex){let url=URL.createObjectURL(tex);try{map=await new T.TextureLoader().loadAsync(url);map.colorSpace=T.SRGBColorSpace}finally{URL.revokeObjectURL(url)}}
let material=new T.MeshStandardMaterial({map,color:map?0xffffff:u.side?0xcd4630:0x318fc4,side:T.DoubleSide})
model.traverse(m=>{if(m.isMesh){m.material=material;m.castShadow=m.receiveShadow=true}})
if($('axis').checked)model.rotation.x=-Math.PI/2
let bounds=new T.Box3().setFromObject(model,true),v=bounds.getCenter(new T.Vector3()),scale=(H-BASE)/(bounds.max.y-bounds.min.y)
if(!Number.isFinite(scale)||scale<=0)throw Error('无有效高度，请检查网格和朝向')
model.scale.setScalar(scale);model.position.set(-v.x,-bounds.min.y,-v.z).multiplyScalar(scale)
wrap=new T.Group();wrap.userData.format='OBJ · 静态';wrap.add(model)
}
releaseModel(u.custom)
u.custom=wrap;u.root.parent.add(wrap)
wrap.position.copy(u.root.position);wrap.rotation.copy(u.root.rotation);wrap.visible=u.root.visible
show(u.id)
}catch(err){$('status').textContent='导入失败 · '+err.message}
}
$('rotateModel').onclick=()=>{let u=troops[idx];if(u.custom){u.custom.children[0].rotateOnWorldAxis(new T.Vector3(0,1,0),Math.PI/2);u.custom.children[0].position.applyAxisAngle(new T.Vector3(0,1,0),Math.PI/2);show(idx)}}
return ()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();cam.position.set(0,troops[idx].s>=3?bodyHeight(troops[idx])*(troops[idx].s<=4?.54:.68):1.54,dist);cam.lookAt(0,.80*bodyHeight(troops[idx])/H,0);view.rotation.y=spin;renderer.render(stage,cam)}
}
