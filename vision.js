import {front} from './rules2d/engine.js'
import {ready} from './life.js'

export const bearing=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI
export const rotation=f=>-(f+90)*Math.PI/180
export const fullArc=a=>!!(a.moving||a.camo||a.traits?.visor360||a.visor360)
export function inArc(a,b){
 if(fullArc(a)||!Number.isFinite(a.facing))return true
 return front(a,{x:b.x,y:b.y,s:b.s??2,baseRadius:b.baseRadius})
}
export function orient(u,facing){
 u.facing=((facing+180)%360+360)%360-180
 if(u.root)u.root.rotation.y=rotation(u.facing)
}
export const compass=u=>['东','东南','南','西南','西','西北','北','东北'][(Math.round(u.facing/45)+8)%8]+' '+Math.round((u.facing+450)%360)%360+'°'

export {makeSight} from './silhouette.js'

// Point towards public threats after a Move. A linked pair can cover
// complementary directions without inviting the AI to inspect hidden records.
export function watch(u,foes,geometry,preferred){
 const seen=foes.filter(v=>!v.hidden&&ready(v)&&!geometry(u,v))
 const goal=preferred&&!preferred.hidden?preferred:seen[0]||{x:0,y:0}
 const prior=bearing(u,goal)
 if(!seen.length)return prior
 let best=prior,max=-Infinity
 for(let i=0;i<24;i++){
  const f=prior+15*i
  let score=Math.cos(i*Math.PI/12)*1.65
  for(const v of seen){
   const weight=1+5/(Math.hypot(v.x-u.x,v.y-u.y)+1)
   if(front({facing:f,x:u.x,y:u.y},{x:v.x,y:v.y,s:v.s??2}))score+=weight
  }
  if(score>max){max=score;best=f}
 }
 return best
}

export function arcDisplay({T,troops}){
 const partial=new T.RingGeometry(.635,.696,56,1,0,Math.PI)
 const full=new T.RingGeometry(.636,.69,72)
 const tip=new T.BufferGeometry().setFromPoints([new T.Vector3(-.115,0,-.73),new T.Vector3(.115,0,-.73),new T.Vector3(0,0,-.97)])
 let hover=null
 const fanHalf=new T.CircleGeometry(3.7,52,0,Math.PI),fanFull=new T.CircleGeometry(3.7,80)
 const parts=troops.map(u=>{
  const g=new T.Group(),mat=new T.MeshBasicMaterial({color:u.side?0xff6f54:0x65f6ff,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide})
  const rim=new T.Mesh(partial,mat),arrow=new T.Mesh(tip,mat)
  rim.rotation.x=-Math.PI/2;g.add(rim,arrow);g.position.y=.143;u.base.add(g)
  const fan=new T.Mesh(partial,new T.MeshBasicMaterial({color:mat.color,transparent:true,opacity:.23,depthWrite:false,side:T.DoubleSide}))
  fan.rotation.x=-Math.PI/2;g.add(fan);fan.visible=false
  u.tag.addEventListener('pointerenter',()=>{hover=u;fan.geometry=fullArc(u)?fanFull:fanHalf;fan.visible=true})
  u.tag.addEventListener('pointerleave',()=>{if(hover===u)hover=null;fan.visible=false})
  return {u,g,rim,arrow,fan}
 })
 return (current,hide=false)=>{
  for(const {u,g,rim,arrow,fan} of parts){
   fan.visible=!hide&&u===hover
   fan.geometry=fullArc(u)?fanFull:fanHalf
   g.visible=!hide&&!u.offTable&&!u.hidden&&ready(u)
   if(!g.visible)continue
   g.rotation.y=rotation(u.facing)
   g.scale.setScalar(u===current?1.32:1)
   rim.geometry=fullArc(u)?full:partial
   arrow.visible=!u.camo
  }
 }
}
export function directionMenu(ctx,u,initial,commit){
 const {$,popup}=ctx
 let f=u.facing
 popup('<section id="facingPanel"><small class="blue">FIELD OF VIEW　/　'+u.name+'</small><h2>选择警戒方向</h2><svg id="bearing" viewBox="-102 -102 204 204"><circle r="88" fill="#183945" stroke="#417789"/><g id="arcNeedle"><path d="'+(u.camo||u.traits.visor360?'M 0 -88 A 88 88 0 1 1 0 88 A 88 88 0 1 1 0 -88 Z':'M 0 -88 A 88 88 0 0 1 0 88 Z')+'" fill="#48e1e633" stroke="#51e2f0"/><path d="M 0 0 H 72 l -8 -5 v 10 l 8 -5" stroke="#ffd069" fill="#ffd069" stroke-width="2"/></g><g fill="#cee7eb" text-anchor="middle" font-size="9"><text y="-91">北</text><text y="99">南</text><text x="95" y="3">东</text><text x="-95" y="3">西</text></g></svg><div id="bearingLabel"></div><p>点罗盘选择朝向。'+(initial?'部署阶段可以免费调整。':'移动结束后生效。')+(u.traits.visor360?' 目镜提供 360° 视野。':u.camo?' 迷彩标记为 360°，揭露后按所选方向警戒。':' 青色半圆为停步后的 180° 前弧。')+'</p><footer><button id="dirCancel">取消</button> <button class="hot" id="dirApply">确认朝向</button></footer></section>')
 const render=()=>{$('arcNeedle').setAttribute('transform','rotate('+f+')');$('bearingLabel').textContent=compass({facing:f})}
 const change=e=>{
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform($('bearing').getScreenCTM().inverse())
  if(Math.hypot(p.x,p.y)>4){f=Math.round(Math.atan2(p.y,p.x)*180/Math.PI);render()}
 }
 $('bearing').onpointerdown=e=>{$('bearing').setPointerCapture(e.pointerId);change(e)}
 $('bearing').onpointermove=e=>{if(e.buttons)change(e)}
 $('dirCancel').onclick=()=>$('modal').close()
 $('dirApply').onclick=()=>{$('modal').close();commit(f)}
 render()
}
