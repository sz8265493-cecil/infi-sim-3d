import {present} from './life.js'
import {radius} from './rules2d/engine.js'
import {inZone} from './rules2d/hacking.js'

// The small pool is keyed by display order, not owner, so replaying frames
// out of order never mutates the live node array or allocates per frame.
export function renderNodes({T,scene},nodes){
 if(!T?.CylinderGeometry||!scene?.add)return ()=>{}
 const pool=[]
 function beacon(){
  const root=new T.Group()
  root.name='Pitcher · 中继器'
  const dark=new T.MeshStandardMaterial({color:0x253742,metalness:.55,roughness:.37})
  const rim=new T.MeshStandardMaterial({color:0xb8bcad,metalness:.5,roughness:.45})
  const light=new T.MeshBasicMaterial({color:0x62eaff})
  function add(g,mat,x,y,z){
   const m=new T.Mesh(g,mat);m.position.set(x,y,z);root.add(m);return m
  }
  const tube=(top,bottom,h,y,m,x=0)=>add(new T.CylinderGeometry(top,bottom,h,18),m,x,y,0)
  tube(.45,.49,.11,.06,dark)
  tube(.45,.45,.032,.13,light)
  tube(.25,.39,.12,.205,rim)
  tube(.155,.19,.38,.405,dark)
  tube(.157,.157,.072,.53,light)
  tube(.05,.08,.27,.69,rim)
  add(new T.OctahedronGeometry(.12),light,0,.86,0)
  for(const dir of [-1,1]){
   tube(.035,.055,.42,.4,rim,dir*.29)
   tube(.036,.036,.12,.65,light,dir*.29)
  }
  for(const r of [.19,.29])add(new T.TorusGeometry(r,.014,4,22),light,0,.85,0).rotation.x=Math.PI/2
  scene.add(root)
  return {root,light}
 }
 return function sync(list=nodes){
  while(pool.length<list.length)pool.push(beacon())
  pool.forEach(({root,light},i)=>{
   const n=list[i]
   root.visible=!!n
   if(n){
    root.position.set(n.x,(n.z||0)+.017,n.y)
    light.color.setHex(n.side?0xff563f:0x43ecff)
    root.userData.nodeId=n.id
   }
  })
 }
}

const color=side=>side?'#ff7967':'#3de7fb'
const label=u=>(u.side?'R':'B')+String(u.slot+1).padStart(2,'0')
const circle=(p,r,attrs)=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="'+r+'" '+attrs+'/>'
const perimeter=(p,c)=>circle(p,8+radius({s:1}),'fill="'+c+'" fill-opacity=".09" stroke="'+c+'" stroke-width=".095" stroke-dasharray=".4 .28"')
const line=(a,b,attrs)=>'<line x1="'+a.x+'" x2="'+b.x+'" y1="'+a.y+'" y2="'+b.y+'" '+attrs+'/>'
const fmt=n=>n.toFixed(2)+'″'
const k=n=>(n>0?'+':'')+n

export function pitcherPanel(ctx,net,u,trail,canSpeculate,submit,back){
 const {troops,walls=[],popup}=ctx,modal=ctx.$('modal')
 const bodies=troops.filter(v=>!v.hidden&&present(v))
 const routes=trail.length>1?'<label>发射位置 <output id="pitcherFrom"></output><input id="pitcherOrigin" type="range" min="0" max="'+(trail.length-1)+'" value="'+(trail.length-1)+'"></label>':''
 const map=[...walls,...(walls.stairs||[]).flatMap(s=>s.parts)].map(w=>'<rect x="'+w.x+'" y="'+w.y+'" width="'+w.w+'" height="'+w.h+'" fill="'+(w.tall?'#425a66':w.kind==='step'&&!w.step?'#927c50':'#2f4148')+'" stroke="#788e93" stroke-width=".08" transform="rotate('+(-(w.rot||0)*180/Math.PI)+' '+w.cx+' '+w.cy+')" />').join('')+
   circle({x:0,y:0},.64,'fill="#ac8647"')+
   bodies.map(v=>circle(v,radius(v),'fill="'+(v.camo?'#b1b6ca':color(v.side))+'" stroke="'+(v===u?'white':'#182332')+'" stroke-width=".12"')+
   (v.camo?'':'<text x="'+v.x+'" y="'+(v.y-.67)+'" text-anchor="middle" fill="'+color(v.side)+'" font-size=".81">'+label(v)+'</text>')).join('')+
   net.nodes.map(n=>perimeter(n,color(n.side))+circle(n,.45,'fill="#15202a" stroke="'+color(n.side)+'" stroke-width=".18"')).join('')+
   (trail.length?'<polyline points="'+trail.map(p=>p.x+','+p.y).join(' ')+'" fill="none" stroke="#79f5ea" stroke-width=".14"/>':'')
 popup('<section id="cyberPanel"><small class="blue">'+label(u)+'　'+u.name+'　·　投射器 '+net.remaining(u)+'/2</small>'+
   '<h2>投射中继器</h2><div class="pitcherGrid"><svg id="pitcherBoard" viewBox="-24 -24 48 48" aria-label="投射中继器落点地图">'+
   '<defs><pattern id="pitcher-grid" x="0" y="0" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 4V0H4" fill="none" stroke="#264454" stroke-width=".09"/></pattern></defs>'+
   '<rect x="-24" y="-24" width="48" height="48" fill="url(#pitcher-grid)"/>'+map+'<g id="pitcherPreview"></g></svg>'+
   '<div><small>点选地面或屋顶。虚线表示中继器自身的 8″ 控制区，房屋不能阻断信号。</small>'+
   routes+'<label><input type="checkbox" id="pitcherSpec" '+(!canSpeculate?'disabled':'')+'> 整令推测射击 −6</label>'+
   '<div id="pitcherResult" aria-live="polite"></div>'+
   '<small>0–16″　0　 /　24″　−3　 /　48″　−6</small><small>普通射击需要视线。命中后从下一道命令开始生效，未中也消耗 1 发。</small>'+
   '<div class="cyberActions"><button id="pitcherCancel">返回</button><button id="pitcherGo" class="hot" disabled>确认投射</button></div></div></div></section>')
 const find=id=>modal.querySelector('#'+id)
 const board=find('pitcherBoard'),preview=find('pitcherPreview'),button=find('pitcherGo'),spec=find('pitcherSpec'),slider=find('pitcherOrigin')
 let aim=null,job=null
 function update(){
  const origin=slider?trail[Number(slider.value)]:null,actor=origin||u
  if(slider)find('pitcherFrom').textContent='已移动 '+fmt(actor.d)
  const circleSrc=circle(actor,.73,'stroke="white" fill="none" stroke-width=".13"')
  const result=find('pitcherResult')
  if(!aim){
   preview.innerHTML=circleSrc
   result.innerHTML='在地图上选择落点'
   return
  }
  const request={kind:'pitcher',point:aim,speculative:spec.checked}
  const test=net.inspect(u,request,origin||trail.at(-1)||u,trail)
  const tint=test.error?'#ff7862':'#ffce66'
  preview.innerHTML=circleSrc+line(actor,aim,'stroke="'+tint+'" stroke-width=".105" stroke-dasharray=".22 .26"')+
   perimeter(aim,tint)+circle(aim,.49,'fill="'+tint+'" stroke="#fff" stroke-width=".085"')
  job=test.error?null:net.jobAt(u,request,origin,trail)
  button.disabled=!job
  const affected=bodies.filter(v=>v.side!==u.side&&!v.camo&&inZone({...aim,s:1},v))
  const h=aim.z?'屋顶 +'+fmt(aim.z):'地面'
  result.innerHTML='<small>'+h+'　('+aim.x.toFixed(1)+', '+aim.y.toFixed(1)+')</small>'+
   (job?'<b>BS ≤ '+job.info.sv+'　× 1</b><small>射程 '+fmt(job.info.range)+'　距离 '+k(job.info.r)+'</small><span>覆盖 '+(affected.map(v=>label(v)+' '+v.name).join('、')||'暂无已知目标')+'</span>':'<span class="red">'+test.error+'</span>')
 }
 board.onclick=e=>{
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse())
  aim={x:p.x,y:p.y,z:net.floorAt(p)}
  update()
 }
 if(slider)slider.oninput=update
 spec.onchange=update
 find('pitcherCancel').onclick=back
 button.onclick=()=>{if(job){modal.close();submit(job)}}
 update()
}
