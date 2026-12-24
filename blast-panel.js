import {area,description} from './weapons20.js'
import {present} from './life.js'
import {widthOf} from './scale.js'
import {number} from './team.js'
const who=u=>(u.side?'R':'B')+number(u.slot)
export function confirmBlast({$,popup,troops,walls},a,t,p,approve){
 const w=a.primary
 popup('<section id="blastPanel"><svg id="blastMap" role="img" aria-label="模板覆盖预览"></svg><div><small class="blue">'+who(a)+'　/　'+a.gun+'</small><h2>'+description(w)+'</h2><p>主目标　'+who(t)+' · '+(t.camo?'迷彩标记':t.name)+'</p><p>'+(w.direct?'无需命中骰。可微调方向，成功闪避可避开模板。':'以主目标底座中心为爆心。每个目标单独对抗，暴击只对主目标生效。')+'模板过保不加掩体。</p>'+(w.direct?'<label>偏转　<output id="offset20">0°</output><input type="range" id="blastAngle" min="-60" max="60" value="0"></label>':'')+'<p id="blastHits"></p><button id="blastCancel">返回瞄准</button> <button id="blastFire" class="hot">确认射击</button></div></section>')
 const list=troops.filter(u=>present(u)&&!u.hidden).map(u=>u===a?{...a,...p}:u)
 const id=i=>who(troops[i])
 const frame=$('blastMap')
 let result
 function draw(offset=0){
  result=area(a,t,p,w,troops,walls,offset)
  const {shape,friends,hits,can}=result,o=shape.origin
  const c=can?'#ffd265':'#ff7a62'
  const x=w.direct?o.x+.5*shape.length*Math.cos(shape.angle):t.x,y=w.direct?o.y+.5*shape.length*Math.sin(shape.angle):t.y,d=w.direct?shape.length+5:10
  frame.setAttribute('viewBox',[x-d/2,y-d/2,d,d].join(' '))
  const ring=shape.poly?'<polygon points="'+shape.poly.map(q=>q.x+','+q.y).join(' ')+'"/>':'<circle cx="'+o.x+'" cy="'+o.y+'" r="'+shape.r+'"/>'
  frame.innerHTML=walls.map(t=>'<rect transform="translate('+t.cx+' '+t.cy+') rotate('+(-Math.atan2(t.sn,t.cs)*180/Math.PI)+')" x="'+(-t.w/2)+'" y="'+(-t.h/2)+'" width="'+t.w+'" height="'+t.h+'" fill="#355265" stroke="#698598" stroke-width=".05"/>').join('')+
   '<g stroke="'+c+'" fill="'+c+'" fill-opacity=".25" stroke-width=".07">'+ring+'</g>'+
   list.map(u=>'<circle cx="'+u.x+'" cy="'+u.y+'" r="'+widthOf(u)+'" fill="'+(u.side?'#fa725b':'#49dedd')+'" stroke="'+(hits.includes(u.id)||friends.includes(u.id)?c:'#152834')+'" stroke-width=".10"/><text x="'+u.x+'" y="'+(u.y+.11)+'" font-size=".34" text-anchor="middle" fill="#0c1c29">'+who(u)+'</text>').join('')
  $('blastHits').textContent=friends.length?'波及友军 '+friends.map(id).join('、')+'，请调整射线':!can?'没有覆盖主目标，请调整角度':'覆盖 '+hits.length+' 人　'+hits.map(id).join('、')
  $('blastHits').className=can?'gold':'red'
  $('blastFire').disabled=!can
 }
 if($('blastAngle'))$('blastAngle').oninput=e=>{const n=+e.target.value;$('offset20').textContent=n+'°';draw(n)}
 $('blastFire').onclick=()=>{if(result.can){$('modal').close();approve(result)}}
 $('blastCancel').onclick=()=>$('modal').close()
 draw()
}
