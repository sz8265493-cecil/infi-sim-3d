import {widthOf,reach,bodyHeight} from './scale.js'
import {stature,radius} from './silhouette.js'
// The witness list is scoped to one declaration path. Neither first- nor
// third-person camera occlusion can grant, suppress or spend a shot.
export function sightHUD(ctx,aro,select){
 const {T,scene,troops,living,blocked,cover,$}=ctx
 const list=$('sightList'),rings=$('sightRings')
 const devices=document.createElement('div')
 devices.id='deviceLabels';document.body.append(devices)
 const shapes=new T.Group()
 const mesh=new T.CylinderGeometry(radius,radius,1,40)
 const rim=new T.EdgesGeometry(mesh,10)
 const boxes=troops.map(v=>{
  const color=v.side?0xff8360:0x48fff7
  const g=new T.Mesh(mesh,new T.MeshBasicMaterial({color,transparent:true,opacity:.29,depthWrite:false}))
  g.add(new T.LineSegments(rim,new T.LineBasicMaterial({color})))
  shapes.add(g)
  const badge=document.createElement('span')
  badge.className='reticle';rings.append(badge)
  return {v,g,badge}
 })
 shapes.visible=false;scene.add(shapes)
 let seen=new Map(),path=null,scanned=0,key='',enabled=false
 list.onclick=e=>{
  const button=e.target.closest('[data-lock-id]')
  if(!button||button.disabled)return
  const target=troops.find(t=>t.id===+button.dataset.lockId)
  if(target&&!target.hidden&&!target.camo)select(target)
 }
 const observer=(u,p)=>({x:p.x,y:p.y,z:p.z,s:u.s,id:u.id,traits:u.traits,camo:u.camo,moving:u.moving,facing:u.facing,prone:p.prone??u.prone})
 function clear(){
  shapes.visible=false;list.hidden=true;rings.hidden=true;devices.hidden=true
 }
 function tick(a,mode,enabledOrder,view,cam){
  const order=enabledOrder&&mode!=='map'&&a===aro.actor&&!aro.done
  const route=order?aro.path:null
  if(path!==route){seen.clear();scanned=0;path=route;key=''}
  devices.hidden=false
  const nodes=ctx.cyber.nodes||[]
  while(devices.children.length>nodes.length)devices.lastChild.remove()
  for(const [i,n] of nodes.entries()){
   const tag=devices.children[i]||document.createElement('span')
   if(!tag.parentElement)devices.append(tag)
   const q=new T.Vector3(n.x,n.z+1.17,n.y).project(cam)
   tag.hidden=q.z<0||q.z>1||Math.abs(q.x)>1||Math.abs(q.y)>1
   tag.className=n.side?'red':'blue'
   tag.textContent='⌁ '+n.name+' · S1'
   tag.style.left=(q.x+1)*50+'%';tag.style.top=(1-q.y)*50+'%'
  }
  if(!enabledOrder||a.side||a.offTable||a.hidden||!ctx.ready(a)){shapes.visible=false;list.hidden=true;rings.hidden=true;return}
  if(mode==='map'&&!enabled){shapes.visible=false;list.hidden=rings.hidden=true;return}
  const enemies=living(1).filter(v=>!v.hidden)
  if(route){
   for(;scanned<route.length;scanned++){
    const p=route[scanned],src=observer(a,p)
    for(const v of enemies){
     if(blocked(src,v))continue
     const item=seen.get(v)||{}
     item.p=p
     if(!item.legal&&!v.camo&&aro.shotInfo(p,v,null,true))item.legal=p
     seen.set(v,item)
    }
   }
  }
  const src=observer(a,view),hits=[]
  shapes.visible=enabled
  for(const {v,g,badge} of boxes){
   const now=enemies.includes(v)&&!blocked(src,v)
   badge.hidden=true
   g.visible=enabled&&!v.hidden&&ctx.present(v)&&(!v.side||now)
   if(g.visible){
    const h=stature(v)
    g.scale.set(widthOf(v)/radius,h,widthOf(v)/radius)
    g.position.set(v.x,(v.z||0)+h*.5,v.y)
   }
   if(!now&&(!order||!enemies.includes(v)||!seen.has(v)))continue
   const marker=!!v.camo,memory=seen.get(v)
   const pos=now?src:memory.legal||memory.p
   const shield=cover(pos,v)
   const reaction=order&&!marker&&aro.choose(v,'shot',v)
   const paired=!!reaction&&reaction.prey===a&&['shot','dodge','cc','hack'].includes(reaction.kind)
   const legal=order&&!marker&&aro.split===null&&!!memory?.legal
   hits.push({v,now,marker,legal,shield,paired})
   if(now){
    const c=new T.Vector3(v.x,(v.z||0)+stature(v)*.5,v.y).project(cam)
    if(c.z>0&&c.z<1&&Math.abs(c.x)<.99&&Math.abs(c.y)<.99){
     const w=Math.min(128,Math.max(mode==='map'?16:30,innerHeight*cam.projectionMatrix.elements[5]*.92/Math.max(.1,cam.position.distanceTo(new T.Vector3(v.x,(v.z||0)+.8,v.y)))))
     badge.style.cssText='left:'+((c.x+1)*50)+'%;top:'+((1-c.y)*50)+'%;width:'+w+'px;height:'+w+'px'
     const code=marker?'◇':'R'+String(v.slot+1).padStart(2,'0')
     if(badge.dataset.text!==code){badge.dataset.text=code;badge.innerHTML='<b>'+code+'</b>'}
     badge.dataset.kind=marker?'marker':shield?'shield':'exposed'
     badge.hidden=false
    }
   }
  }
  hits.sort((a,b)=>b.now-a.now||a.v.slot-b.v.slot)
  const code=hits.map(({v,now,marker,legal,shield,paired})=>[v.id,+now,+marker,+legal,+shield,+paired].join('.')).join('/')+mode
  if(code!==key){
   key=code
   list.innerHTML=hits.map(({v,now,marker,legal,shield,paired})=>{
    const label=marker?'迷彩':'R'+String(v.slot+1).padStart(2,'0')
    return '<button data-lock-id="'+v.id+'" data-now="'+now+'" '+(!legal?'disabled':'')+' title="'+(marker?'标记需先发现':v.name+(legal?' · 点击选射击点':' · 仅视线提示'))+'">'+
      '<b>'+(now?'◎ 可见':'◷ 途经')+'</b> '+label+(paired&&legal?' · 可拼骰':'')+(shield?' <i>掩体</i>':'')+'</button>'
   }).join('')
  }
  list.hidden=!hits.length||!order
  rings.hidden=!order&&!enabled
 }
 function toggle(){enabled=!enabled;$('showS2').setAttribute('aria-pressed',String(enabled))}
 $('showS2').onclick=toggle
 return {tick,clear,toggle}
}
