import * as T from 'three'
import {softwareRenderer} from './software-renderer.js'

export function createRenderer(){
 const canvas=document.createElement('canvas')
 let gl
 // Detect before constructing Three's renderer. Some browsers allow Canvas
 // 2D but block all GL contexts, even with antialiasing disabled.
 try{
   gl=canvas.getContext('webgl2',{antialias:true,alpha:true})||canvas.getContext('webgl2',{alpha:true})
   if(gl){
     const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true})
     canvas.dataset.renderer='webgl2'
     return renderer
   }
 }catch(e){console.warn('无法启动 WebGL 2，切换为兼容渲染。',e)}
 document.body.dataset.software='true'
 const hint=document.createElement('button')
 hint.id='compat'
 hint.textContent='兼容渲染'
 hint.title='此浏览器无法使用 WebGL 2，正在使用 CPU 绘制三维战场'
 const help=document.createElement('dialog')
 help.id='compatHelp'
 help.innerHTML='<small class="blue">图形设置</small><h2>兼容渲染已开启</h2><p>浏览器未能创建 WebGL 2。当前由 CPU 绘制三维战场，阴影和远景会简化，帧率可能降低。移动、视线、反应和掷骰规则保持一致。</p><p>如需完整画质，可用支持 WebGL 2 的浏览器打开游戏，或在 Chrome 的系统设置中检查图形加速。重新加载会重开本局。</p><button class="hot">继续游戏</button>'
 help.querySelector('button').onclick=()=>help.close()
 hint.onclick=()=>{if(!help.open)help.showModal()}
 document.body.append(hint,help)
 return softwareRenderer()
}
