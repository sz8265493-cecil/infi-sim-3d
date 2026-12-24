import {inDeployment,radius} from './rules2d/engine.js'

// SVG and tabletop share their axes. Only the 2D deployment rule needs a
// translation from the centre of the table to its north-west corner.
export function hiddenMenu(ctx,u,save){
 const {$,popup,walls,troops,can,present}=ctx
 const counter={s:u.s??2,team:u.side},r=radius(counter)
 const visible=walls.filter(w=>w.cy+Math.hypot(w.w,w.h)/2>=12).sort((a,b)=>b.height-a.height)
 const nearby=troops.filter(v=>v!==u&&!v.hidden&&present(v)&&v.y>=12-r)
 const original={x:u.x,y:u.y,z:u.z||0}
 const xy=p=>'cx="'+p.x+'" cy="'+p.y+'"'
 const inches=n=>n.toFixed(2)+'″'
 function surface(p){
  return visible.find(w=>{
   const dx=p.x-w.cx,dy=p.y-w.cy
   return Math.abs(dx*w.cs-dy*w.sn)<=w.w/2&&Math.abs(dx*w.sn+dy*w.cs)<=w.h/2
  })
 }
 function shape(w){
  const transform='translate('+w.cx+' '+w.cy+') rotate('+(-w.rot*180/Math.PI)+')'
  const top=w.kind==='building',ax=w.w/2,ay=w.h/2
  const rect=(pad,style)=>'<rect x="'+(-ax+pad)+'" y="'+(-ay+pad)+'" width="'+(w.w-2*pad)+'" height="'+(w.h-2*pad)+'" '+style+'/>'
  return '<g transform="'+transform+'">'+rect(0,'fill="'+(top?'#284f61':'#304451')+'" stroke="#84acb8" stroke-width=".065"')+
   (ax>r&&ay>r?rect(r,'fill="'+(top?'#356c79':'#3f5863')+'" stroke="#98ccd4" stroke-width=".055" stroke-dasharray=".18 .13"'):'')+'</g>'+
   (top?'<text x="'+w.cx+'" y="'+(w.cy+.2)+'" fill="#dcf4f3" text-anchor="middle" font-size=".72">'+w.height.toFixed(1)+'″</text>':'')
 }
 const dots=nearby.map(v=>'<circle '+xy(v)+' r="'+r+'" fill="'+(v.side?'#f2836d':'#64e4ed')+'" stroke="#0c2933" stroke-width=".09"/>').join('')
 const board='<svg id="hiddenBoard" viewBox="-24 12 48 12" tabindex="0" role="group" aria-label="己方部署区，点选落点或按方向键微调">'+
  '<defs><pattern id="hdGrid" width="4" height="4" patternUnits="userSpaceOnUse">'+
  '<rect width="4" height="4" fill="#0c2330" stroke="#355563" stroke-width=".06"/>'+
  '<path d="M1 0V4 M2 0V4 M3 0V4 M0 1H4 M0 2H4 M0 3H4" stroke="#233f4c" stroke-width=".04"/></pattern></defs>'+
  '<rect x="-24" y="12" width="48" height="12" fill="url(#hdGrid)"/>'+
  visible.slice().reverse().map(shape).join('')+dots+
  '<rect x="'+(-24+r/2)+'" y="'+(12+r/2)+'" width="'+(48-r)+'" height="'+(12-r)+'" fill="none" stroke="#e4826327" stroke-width="'+r+'"/>'+
  '<circle '+xy(original)+' r="'+r+'" fill="none" stroke="#fff" stroke-dasharray=".16 .11" stroke-width=".095"/>'+
  '<g id="hiddenPin" stroke="currentColor" stroke-width=".1">'+
  '<path d="M-1.02 0H-.62 M.62 0H1.02 M0 -1.02V-.62 M0 .62V1.02"/>'+
  '<circle r="'+r+'" fill="currentColor" fill-opacity=".3"/><circle r=".09" fill="currentColor"/></g></svg>'
 popup('<section id="hiddenPanel"><small class="blue">隐蔽部署　/　B'+String(u.slot+1).padStart(2,'0')+'　'+u.name+'</small>'+
  '<h2>记录隐蔽位置</h2><div class="hdLine"><b>己方部署区 · 48″ × 12″</b><small>↑ 敌方方向　·　每小格 1″</small></div>'+
  board+'<div class="hdLine"><small><i></i>己方单位　<span>◎</span> 原位置　虚线内为可支撑区</small>'+
  '<button id="hiddenZoom">放大选区</button></div>'+
  '<div id="hiddenPosition"><label>X <input id="hiddenX" type="number" step="any" min="-24" max="24" aria-label="横坐标 X"></label>'+
  '<label>Y <input id="hiddenY" type="number" step="any" min="12" max="24" aria-label="纵坐标 Y"></label>'+
  '<strong id="hiddenSurface"></strong><button id="hiddenRestore">回到原位</button></div>'+
  '<p id="hiddenFeedback" aria-live="polite"></p><footer><button id="hiddenBack">取消</button>'+
  '<button class="hot" id="hiddenGo">确认记录</button></footer></section>')
 const svg=$('hiddenBoard'),pin=$('hiddenPin'),ok=$('hiddenGo'),feedback=$('hiddenFeedback')
 const X=$('hiddenX'),Y=$('hiddenY')
 let point={...original},zoom=false,saved=false
 const zoomTo=()=>{
  const x=Math.min(0,Math.max(-24,point.x-12))
  svg.setAttribute('viewBox',zoom?x+' 12 24 12':'-24 12 48 12')
  $('hiddenZoom').textContent=zoom?'显示全区':'放大选区'
  svg.classList.toggle('focused',zoom)
 }
 function update(x,y,write=true){
  const finite=Number.isFinite(x)&&Number.isFinite(y)
  let error=''
  if(!finite)error='请输入有效的 X、Y 坐标'
  else{
   const w=surface({x,y})
   point={x,y,z:w?.height||0}
   if(write){X.value=x.toFixed(2);Y.value=y.toFixed(2)}
   pin.setAttribute('transform','translate('+x+' '+y+')')
   $('hiddenSurface').textContent=(w?.name||(w?w.kind==='building'?'屋顶':'平台':'地面'))+' · 高度 '+inches(point.z)
   if(Math.abs(x)>24-r||y>24-r||!inDeployment(counter,{x:x+24,y:y+24,z:point.z}))error='整个底座都要位于己方部署区内'
   else if(!can(u,point)){
    const occupied=nearby.some(v=>Math.hypot(x-v.x,y-v.y)<2*r&&Math.abs(point.z-(v.z||0))<(ctx.H||40/25.4))
    error=occupied?'底座与其他单位重叠，请换个位置':w?'平台边缘无法支撑整个底座，请向内移动':'底座碰到地形，请移开或点选屋顶'
   }
  }
  ok.disabled=!!error
  pin.style.color=error?'#ff8065':'#ffcf64'
  feedback.className=error?'red':'blue'
  feedback.textContent=error||'位置可用 · 点选地图或用方向键微调，确认后生效'
 }
 const read=()=>update(X.valueAsNumber,Y.valueAsNumber,false)
 for(const input of [X,Y]){
  input.oninput=read
  input.onchange=()=>{if(zoom&&!ok.disabled)zoomTo()}
 }
 svg.onclick=e=>{
  const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
  update(+q.x.toFixed(2),+q.y.toFixed(2))
  svg.focus({preventScroll:true})
 }
 svg.onkeydown=e=>{
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(!d)return
  e.preventDefault();e.stopPropagation()
  const step=e.shiftKey ? .05 : .25
  update(+Math.min(24,Math.max(-24,point.x+d[0]*step)).toFixed(2),+Math.min(24,Math.max(12,point.y+d[1]*step)).toFixed(2))
  if(zoom)zoomTo()
 }
 $('hiddenRestore').onclick=()=>{update(original.x,original.y);zoomTo()}
 $('hiddenZoom').onclick=()=>{zoom=!zoom;zoomTo()}
 $('hiddenBack').onclick=()=>$('modal').close()
 ok.onclick=()=>{
  if(saved||ok.disabled)return
  read()
  if(ok.disabled)return
  saved=true
  $('modal').close()
  save({...point})
 }
 update(original.x,original.y)
}
