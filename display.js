// The canvas buffer and CSS viewport are deliberately independent. Do not
// alter the browser zoom, camera ray coordinates or physical table scale.
const labels={fast:'流畅',native:'高清',ultra:'超清'}
const key='relay.display.v1'
export function density(mode,cpu,w,h,dpr){
 const cap=(cpu?{fast:.88,native:2.2,ultra:4.2}:{fast:3,native:8.4,ultra:12.6})[mode]
 const request={fast:1,native:Math.max(1,Math.min(2.5,dpr)),ultra:Math.min(3,Math.max(2,dpr*1.5))}[mode]
 return Math.min(request,Math.sqrt(cap*1e6/(w*h)),8192/w,8192/h)
}
export function displayOptions({$,renderer,cam,popup,reset,focus,zoom}){
 const canvas=renderer.domElement,cpu=canvas.dataset.renderer==='cpu'
 let mode='native'
 try{const saved=localStorage.getItem(key);if(Object.hasOwn(labels,saved))mode=saved}catch{}
 function resize(){
  const w=Math.max(innerWidth,1),h=Math.max(innerHeight,1)
  cam.aspect=w/h;cam.updateProjectionMatrix()
  renderer.setPixelRatio(density(mode,cpu,w,h,devicePixelRatio))
  renderer.setSize(w,h)
  canvas.dataset.quality=mode
  $('quality').textContent=labels[mode]+' ▾'
  $('quality').title='渲染画质 · '+canvas.width+' × '+canvas.height
  if($('bufferLabel'))$('bufferLabel').textContent=(cpu?'兼容渲染':'WebGL 2')+'　'+canvas.width+' × '+canvas.height+' px'
 }
 function panel(){
  popup('<section id="displayMenu"><small class="blue">DISPLAY　/　'+innerWidth+' × '+innerHeight+'　屏幕 '+devicePixelRatio.toFixed(2)+'×</small><h2>战场画质</h2><p id="bufferLabel"></p>'+
   Object.keys(labels).map(k=>{
    const d=density(k,cpu,innerWidth,innerHeight,devicePixelRatio)
    return '<button data-quality-choice="'+k+'" aria-pressed="'+(k===mode)+'">'+labels[k]+'<small>'+Math.floor(d*innerWidth)+' × '+Math.floor(d*innerHeight)+'</small></button>'
   }).join('')+'<p>高清匹配屏幕像素。超清会增加采样，适合小窗口和观察兵模。帧率下降时可切换流畅。选择会在本机保存。</p><button class="hot" id="qualityReturn">返回对局</button></section>')
  $('bufferLabel').textContent=(cpu?'兼容渲染':'WebGL 2')+'　'+canvas.width+' × '+canvas.height+' px'
  $('displayMenu').querySelectorAll('[data-quality-choice]').forEach(b=>b.onclick=()=>{
    mode=b.dataset.qualityChoice
    try{localStorage.setItem(key,mode)}catch{}
    resize();panel()
  })
  $('qualityReturn').onclick=()=>$('modal').close()
 }
 $('quality').onclick=panel
 const drawer=name=>{
  const hud=document.body.dataset.hud===name?'':name
  document.body.dataset.hud=hud
  for(const b of $('miniNav').children)b.setAttribute('aria-expanded',String(b.dataset.panel===hud))
 }
 for(const b of $('miniNav').children)b.onclick=()=>drawer(b.dataset.panel)
 $('tools').addEventListener('click',()=>drawer(''))
 $('roster').addEventListener('click',()=>drawer(''))
 canvas.addEventListener('pointerdown',()=>drawer(''))
 $('labelsToggle').onclick=()=>{
  $('labels').hidden=!$('labels').hidden
  $('labelsToggle').setAttribute('aria-pressed',String(!$('labels').hidden))
 }
 $('homeView').onclick=reset
 $('centerView').onclick=focus
 $('zoomIn').onclick=()=>zoom(.76)
 $('zoomOut').onclick=()=>zoom(1.32)
 window.addEventListener('resize',resize)
 resize()
}
