import {widthOf,reach,bodyHeight} from './scale.js'
import {burstMenu} from './burst.js'
import {canHold,canCross} from './watch-orders.js'
// Planning controls keep all previews outside the live order and dice source.
export function tacticsMenu(ctx,field,cyber,u,{map,busy,free,solo,initial,status,finish,open}){
 const {$,popup,lab}=ctx
 const canAct=(!map||free)&&!u.wall&&!busy&&!u.immB
 const options=[]
 function row(id,title,desc,ok,key=''){
  options.push('<button data-tactic="'+id+'" '+(ok?'':'disabled')+'><b>'+title+'</b>'+'<small>'+desc+'</small></button>')
 }
 row('vertical','楼梯、攀爬、跳跃与翻越',u.wall?'继续上攀或下墙':map?'选择台阶、墙面、屋顶或越障落点':'整令技能，请在出击前选择',free&&!busy&&!u.immB,'Z')
 row('cyber',cyber.capable(u)?'黑客攻击 / 中继器':'重启 / 清除中继器',cyber.capable(u)?`入侵网络 · 投射器余 ${cyber.remaining?.(u)??2} 发`:(cyber.status(u)||'清除通讯状态')+' · WIP ≤ '+cyber.resetSV(u),(!map||free)&&!u.wall,'K')
 row('squads','火力组',u.ftId?'查看队员、改组或解散':'查看可用编组与指挥令',map,'J')
 if(u.ftId&&map&&!solo)row('formation','分开规划路线','每人添加路点，独立设定警戒方向',free&&!busy&&!u.immB)
 if(finish)row('finish','补击 · '+finish.target.name,'移动 '+finish.cost.toFixed(2)+'″ 后接触昏迷者，免掷骰',canAct,'C')
 if(map){
  row('cautious','谨慎移动','单兵整令 · 起点和终点安全可穿过敌方射界',free&&!busy&&canCross(u))
  row('suppressive','压制射击','单兵整令 · 24″ 内对抗 −3、还击 B3',free&&!busy&&canHold(u))
 }
 if(!map||initial)row('facing','警戒方向',map?'部署阶段 · 点选前方 180°':'设定移动结束时的朝向',!busy&&!u.wall&&!u.immB,'L')
 if(!ctx.battle||u.smoke)row('smoke',screenName(u),u.smoke?'点选落点 · 可预览模板':lab?'选择 08 号投烟':'本兵表未携带 · 联合演练可用',u.smoke&&canAct)
 if(field.hasHD(u)&&!ctx.battle)row('hidden',u.hidden?'改为迷彩部署':'隐蔽部署',initial?'部署阶段 · 隐蔽时保留个人令':'已过部署阶段',map&&initial)
 if(field.hasHD(u)&&initial&&map)row('position','记录隐蔽位置','点选部署区地面或屋顶 · 确认后进入隐蔽',true)
 if(field.canHide(u)){
  const ok=free&&field.recamo(u)
  row('camo','重新进入迷彩',u.hidden?'隐蔽出击时先放置标记':u.camo?'已处于迷彩状态':ok?'花费整令，敌方须重新发现':'需脱离敌方视线，在出击前选择',ok)
  if(u.hidden||u.camo)row('ambush','伏击策略',u.holdAmbush?'保留隐蔽 · 点击改为自动伏击':'看到优质射界时反击 · 点击改为潜伏',map)
 }
 const finds=canAct?field.finds(u):[]
 for(const job of finds){
  const v=job.target
  if(map&&free&&field.combos(u,v).length)row('combo-'+v.id,'发现 + 射击',job.info.d.toFixed(1)+'″ · WIP ≤ '+job.info.sv+' · 选择攻击目标',true)
  row('find-'+v.id,'发现 · 迷彩 '+(v.traits.mim||''),job.info.d.toFixed(1)+'″ · WIP ≤ '+job.info.sv+' · 失败后本回合不可重试',true)
 }
 if(!finds.length)row('find','发现','没有可见且可再次尝试的迷彩标记',false)
 popup('<section id="tacticsPanel"><small class="blue">TACTICS　/　B'+String(u.slot+1).padStart(2,'0')+'　'+(ctx.battle?'战斗组 '+u.combatGroup:lab?'联合演练':'标准部署')+'</small><h2>'+u.name+'<small>'+status+'</small></h2>'+
  '<div class="tpGrid">'+options.join('')+'</div><p>'+(ctx.battle?(map?'选中单位后可查看行动详情。点击火力组可编组或调整队员。':'已完成的移动计入本令。整令技能须在出击前选择。'):lab?'演练附加器材 · 双方 08 烟雾，红 03、05 迷彩，红 05 隐蔽。':'02 盗匪可迷彩，04 诡道可隐蔽部署，07 多克比可黑客攻击。')+'</p>'+
  '<footer>'+(ctx.battle?'':'<button data-tactic="lab">'+(lab?'标准部署':'联合演练')+'</button>')+'<button class="hot" data-tactic="back">返回战场</button></footer></section>')
 for(const btn of $('tacticsPanel').querySelectorAll('[data-tactic]'))btn.onclick=()=>open(btn.dataset.tactic)
}

export function comboMenu(ctx,field,u,id,submit){
 const {$,popup,troops}=ctx
 const marker=troops.find(v=>v.id===id)
 const jobs=marker&&field.combos(u,marker)
 if(!jobs?.length)return
 const title=v=>v.camo?'迷彩标记 '+(v.traits.mim||''):v.name
 popup('<section id="comboPlan"><small class="blue">DISCOVER + BS ATTACK　/　一令两技能</small><h2>发现 + 射击</h2>'+
  '<p>① '+u.name+' 发现 '+title(marker)+'　'+jobs[0].info.d.toFixed(1)+'″　<b class="gold">WIP ≤ '+jobs[0].info.sv+'</b></p>'+
  '<p>② 选择射击目标。若标记反应并主动揭露，跳过发现检定。若发现失败，只取消对该标记的射击。其他敌人的反应照常结算。</p>'+
  '<div class="tpGrid">'+jobs.map((j,i)=>'<button data-fire="'+i+'"><b>'+title(j.target)+'</b><small>'+(j.target===marker?'同一目标 · 需显形':'另一目标 · 独立射击')+'</small><small>'+j.shot.d.toFixed(1)+'″ · '+u.gun+' BS ≤ '+j.shot.sv+'</small></button>').join('')+'</div>'+
  '<footer><small>已包含两个短技能，本令不可再移动</small>'+(jobs.length>1?'<button id="comboBurst" class="hot">分配射击</button>':'')+'<button id="comboBack">取消</button></footer></section>')
 if($('comboBurst'))$('comboBurst').onclick=()=>burstMenu(ctx,u,null,jobs.map(j=>({target:j.target,info:j.shot})),jobs[0].target,null,bursts=>{
  submit({...jobs.find(j=>j.target===bursts[0].target),bursts})
 },true)
 $('comboBack').onclick=()=>$('modal').close()
 for(const b of $('comboPlan').querySelectorAll('[data-fire]'))b.onclick=()=>submit(jobs[+b.dataset.fire])
}

function screenName(u){return ({eclipseLauncher:'日蚀榴弹发射器',eclipseGrenade:'日蚀手雷',smokeLauncher:'烟雾榴弹发射器',symbioMirrorball:'镜球'})[u.screen]||'烟雾手雷'}
export function smokeMenu(ctx,field,u,canSpeculate,submit){
 const {$,walls,dist,troops,present,popup}=ctx
 const launcher=u.screen?.endsWith('Launcher'),size=launcher?50:38,x=launcher?-25:u.x-size/2,y=launcher?-25:u.y-size/2,r=4.6833/2
 const rect=w=>'<rect x="'+w.x+'" y="'+w.y+'" width="'+w.w+'" height="'+w.h+'" transform="rotate('+(-w.rot*180/Math.PI)+' '+w.cx+' '+w.cy+')" fill="'+(w.tall?'#476775':'#324e5d')+'" stroke="#73979e" stroke-width=".09"/>'
 const dot=v=>'<circle cx="'+v.x+'" cy="'+v.y+'" r=".49" fill="'+(v===u?'#ffcb62':v.side?'#fa785e':'#44e2f5')+'"/>'
 const plot='<svg id="smokeBoard" viewBox="'+[x,y,size,size].join(' ')+'">'+
 '<rect x="-24" y="-24" width="48" height="48" fill="#0e2734" stroke="#7696a7" stroke-width=".1"/>'+
 walls.map(rect).join('')+field.zones.map(z=>'<circle cx="'+z.x+'" cy="'+z.y+'" r="'+z.r+'" fill="#bee9f344"/>').join('')+
 (launcher?[24.49,32.49,48.49]:[8.49,16.49]).map(d=>'<circle cx="'+u.x+'" cy="'+u.y+'" r="'+d+'" fill="none" stroke="#5f8c99" stroke-width=".11" stroke-dasharray=".34 .36"/>').join('')+
 troops.filter(v=>present(v)&&!v.hidden).map(dot).join('')+
 '<circle id="smokeDisc" r="'+r+'" stroke-width=".16"/><path id="smokeRay" stroke="#ffc669" stroke-width=".1" stroke-dasharray=".32 .18"/></svg>'
 popup('<section id="smokePlan"><small class="blue">SCREEN　/　区域遮蔽</small><h2>'+screenName(u)+'</h2><div>'+plot+'<aside><b class="gold">'+u.name+(launcher?' · BS '+u.bs:' · PH '+u.ph)+'</b><p>点选地面或楼顶。虚线圈是射程分段，金点是你。</p><label><input id="speculate" type="checkbox" '+(canSpeculate?'':'disabled')+'> 整令推测射击 −6</label><p id="smokeInfo"></p><small>成功后持续至当前玩家回合结束。普通烟雾可被多光谱目镜看穿，日蚀遮挡目镜。</small></aside></div><footer><button id="smokeBack">返回</button><button id="smokeGo" class="hot">确认投掷</button></footer></section>')
 let point={x:u.x,y:u.y,z:u.z||0},job
 const board=$('smokeBoard')
 function update(){
  job=field.smoke(u,point,false,$('speculate').checked)
  const disc=$('smokeDisc'),c=job?'#60e6e7':'#ff7b61'
  disc.setAttribute('cx',point.x);disc.setAttribute('cy',point.y);disc.setAttribute('stroke',c);disc.setAttribute('fill',c+'48')
  $('smokeRay').setAttribute('d','M '+u.x+' '+u.y+' L '+point.x+' '+point.y)
  $('smokeGo').disabled=!job
  $('smokeInfo').innerHTML=job?'<strong>'+job.reason+'</strong><br>水平距离 '+dist(u,point).toFixed(1)+'″ · 高度 '+point.z.toFixed(1)+'″':'<b class="red">超出射程或落点不可见</b>'
 }
 board.onclick=e=>{
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse())
  const w=walls.find(w=>{const dx=p.x-w.cx,dy=p.y-w.cy;return Math.abs(dx*w.cs-dy*w.sn)<=w.w/2&&Math.abs(dx*w.sn+dy*w.cs)<=w.h/2})
  point={x:p.x,y:p.y,z:w?.height||0};update()
 }
 $('speculate').onchange=update
 $('smokeGo').onclick=()=>{if(job)submit(job)}
 $('smokeBack').onclick=()=>$('modal').close()
 update()
}

// Smoke is a table marker. The faded crown suggests height, its rules volume
// is unbounded above the template. Share geometry across all orders/replays.
export function signals({T,troops,scene},field){
 const marker=new T.CylinderGeometry(12.5/25.4,12.5/25.4,40/25.4,48)
 const fog=new T.CylinderGeometry(1,1,1,48,1,true)
 const ring=new T.RingGeometry(.95,1,64)
 const effects=new T.Group();scene.add(effects)
 const cloud=new T.SphereGeometry(1,14,9)
 function mesh(parent,geo,color,opacity){
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide}))
  parent.add(m);return m
 }
 for(const u of troops){
  const c=u.side?0xff8162:0x46e7ff
  const m=mesh(u.base,marker,c,.21);m.position.y=bodyHeight(u)/2;m.scale.set(widthOf(u)*25.4/12.5,bodyHeight(u)*25.4/40,widthOf(u)*25.4/12.5);m.visible=false;m.name='S'+u.s
  for(const h of [-.65,-.32,0,.32,.78]){
   const band=mesh(m,ring,c,h===.78?.96:.52)
   band.rotation.x=-Math.PI/2;band.position.y=h;band.scale.setScalar(12.5/25.4)
  }
  u.camoMarker=m
  const r=mesh(u.base,ring,c,.88);r.rotation.x=-Math.PI/2;r.position.y=.19;r.scale.setScalar(widthOf(u)+.13);r.visible=false
  u.linkRing=r
 }
 let prev=''
 function sync(zones=field.zones){
  for(const u of troops){u.camoMarker.visible=!!u.camo;u.linkRing.visible=!!u.ftId}
  const key=zones.map(z=>z.id).join(',')
  if(key===prev)return
  prev=key
  effects.traverse(m=>m.material?.dispose());effects.clear()
  for(const z of zones){
   const parent=new T.Group();effects.add(parent)
   parent.position.set(z.x,z.z+.14,z.y)
   const rim=mesh(parent,ring,0xc2fcff,.9)
   rim.rotation.x=-Math.PI/2;rim.scale.setScalar(z.r)
   const mist=mesh(parent,fog,0xb6f4ff,.12)
   mist.position.y=1.55;mist.scale.set(z.r,3.1,z.r)
   for(let i=0;i<13;i++){
    const m=mesh(parent,cloud,0xe6f7ff,.18)
    const a=i*2.4,d=i%4?.54*z.r:.42
    m.position.set(Math.cos(a)*d,.6+i*.125,Math.sin(a)*d)
    m.scale.set(.84,1.05,.84)
   }
  }
 }
 function tick(t){
  for(const g of effects.children)g.rotation.y=t*.18
 }
 return {tick,sync}
}
