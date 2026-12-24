import * as T from 'three'
import {bodyHeight} from './scale.js'
import {statusName} from './life.js'
import {resolveDice} from './legacy.js'

// Preserve marker anonymity on the combat slate and the portrait stage.
export function publicUnit(u){
 if(!u?.camo&&!u?.hidden)return u
 return {...u,name:u.hidden?'隐蔽部署':'迷彩标记',gun:'未识别',masked:true}
}

// Keep each opposed roll independent on screen, even when several people
// declare AROs. All values come from the same immutable order.
export function duels(f,rolls,saves){
 const units=f.before,a=f.actor
 const active=rolls.filter(r=>!r.medical&&units[r.id].side===units[a].side)
 const others=rolls.filter(r=>!r.medical&&units[r.id].side!==units[a].side)
 const shown=u=>(u.hidden||u.camo)&&!f.after[u.id].hidden&&!f.after[u.id].camo&&rolls.some(r=>r.id===u.id)?f.after[u.id]:publicUnit(u)
 const scenes=[]
 function add(key,groups,ids,opp=false){
   let n=0
   const sounds=[]
   const show=groups.map(g=>{
     const delay=g.held?-2:n++*.87
     if(!g.held)for(const [beat,offset] of [.68,.97,1.175].entries()){
       sounds.push({at:delay+offset,side:g.side,beat,count:g.values.length})
     }
     return {...g,delay}
   }).sort((x,y)=>x.side-y.side)
   const pair=[null,null]
   for(const id of ids)if(id!=null&&units[id])pair[units[id].side]=shown(units[id])
   const reveal=1.61+Math.max(0,n-1)*.87
   const length=reveal+(opp?2.36:key==='save'?2.06:1.61)
   if(f.discovery?.ok&&!groups[0].precheck&&ids.includes(f.discovery.id)){
     const revealed=f.after[f.discovery.id]
     pair[revealed.side]=revealed
   }
   if(groups[0].nodeId&&key==='save')pair[groups[0].side]={name:groups[0].name,side:groups[0].side,gun:'STR 1',masked:true}
   const hits=groups[0].friendly?groups[0].values.length:groups[0].hits||0
   const medical=groups[0].medical?{kind:f.action,medic:shown(units[a]),patient:shown(units[f.medical.patient])}:null
   scenes.push({key,groups:show,pair,opp,reveal,length,sounds,hits,medical})
 }
 // Same-side rolls take turns. Putting both IDs into a single side-indexed
 // pair would overwrite the first portrait and make the patient look hostile.
 for(const j of f.arrivals||(f.arrival?[f.arrival]:[])){
   if(!j.die)continue
   const pilot=j.id??a
   add('roll',[{id:pilot,kind:'combatJump',label:'战斗空降 PH ≤'+j.sv,side:units[a].side,active:true,values:[j.die],kept:j.success?[j.die]:[],discarded:[],sv:j.sv,precheck:true}],[pilot])
 }
 const care=rolls.filter(r=>r.medical)
 for(const [i,r] of care.entries()){
   const nextAttempt=r.kind==='doctor'&&care[i+1]?.kind==='doctor'
   add('roll',[{...r,nextAttempt,attempt:i+1}],[r.id])
 }
 // Each active member owns one pool. A response to the wingman must
 // never borrow the leader's die, even when the two pools have equal faces.
 const paired=new Set()
 for(const main of active){
   const opposing=main.precheck?[]:others.filter(r=>r.opposed&&(r.to??a)===main.id&&(main.kind!=='shot'||main.to===r.id||r.blastAgainst))
   if(!opposing.length){
     const rival=main.to??(main.id===a?f.target:null)??others.find(r=>r.to===main.id)?.id
     add('roll',[main],[main.id,units[rival]?.side!==main.side?rival:null])
   }
   for(const [index,r] of opposing.entries()){
     let primary=main
     if(['dodge','reset','smoke'].includes(main.kind)||opposing.length>1||r.blastAgainst){
       const sv=r.againstDodge??r.againstReset??r.activeSv??main.sv
       const outcome=resolveDice(main.values,sv,r.values,r.sv,{aCritical:!r.blastAgainst})
       primary={...main,sv,label:main.label.replace(/≤-?\d+$/,'≤'+sv),held:index>0,kept:outcome.a}
     }
     add('roll',[primary,r],[main.id,r.id],true)
     paired.add(r)
   }
 }
 for(const r of others)if(!paired.has(r))add('roll',[r],[r.to??a,r.id])
 // Reorder presentation only. Frozen dice are never cast again, and a
 // simultaneous casualty still makes all their other declared attacks.
 const exchanges=scenes.splice(0),linked=new Map()
 for(const save of saves){
   let parent=exchanges.find(s=>s.groups.some(r=>
     save.weapon==='空降爆破'?r.kind==='combatJump'&&r.id===save.from:
     Number.isInteger(save.sourceRoll)&&save.sourceRoll>=0?r.index===save.sourceRoll:
     !r.precheck&&r.id===save.from&&(save.nodeId||r.to===save.id||save.friendly)))
   if(save.secondary){
    parent=exchanges.find(s=>s.groups.some(r=>r.id===save.id&&r.blastAgainst)&&s.groups.some(r=>r.index===save.sourceRoll))||parent
   }
   if(!parent&&save.direct){
    parent={direct:true,groups:[f.rolls[save.sourceRoll]]}
    exchanges.push(parent)
   }
   if(!parent)throw Error('Missing attack for saving roll '+save.from+' → '+save.id)
   if(!linked.has(parent))linked.set(parent,[])
   linked.get(parent).push(save)
 }
 const remaining=new Map(),lastWound=new Map()
 const wound=g=>!g.nodeId&&!g.para&&g.kind!=='hack'&&(g.damage??g.loss)>0
 for(const round of exchanges)for(const g of linked.get(round)||[])if(wound(g))lastWound.set(g.id,g)
 for(const [index,s] of exchanges.entries()){
   s.exchange=index+1;s.exchanges=exchanges.length
   const winner=s.opp&&s.groups.find(g=>g.kept?.length)
   if(winner){
     const loser=s.groups.find(g=>g.side!==winner.side)
     s.impact={side:loser.side,kind:'defeat',label:'拼骰落败',detail:linked.has(s)?'准备过保':'行动被抵消'}
   }else if(s.opp)s.draw=true
   if(!s.direct)scenes.push(s)
   for(const g of linked.get(s)||[]){
     const r=s.groups.find(r=>r.id===g.from)
     add('save',[{...g,hits:g.direct?g.values.length:r.kept?.length}],[g.from,g.id])
     const step=scenes.at(-1)
     step.exchange=s.exchange;step.exchanges=s.exchanges
     const fx=step.impact={side:g.side,kind:g.loss?'condition':'guard',label:g.loss?'过保失败':'全部挡下',detail:g.values.length+' 枚过保骰'}
     if(wound(g)){
       const before=units[g.id],after=f.after[g.id]
       const old=remaining.get(g.id)??before.hp
       const now=Math.max(after.hp,old-g.loss,0)
       remaining.set(g.id,now)
       const state=lastWound.get(g.id)===g?statusName(after):''
       fx.kind='wound'
       fx.label=old>now?'−'+(old-now)+' '+(before.stat||'HP'):state||'再次受创'
       fx.detail=(before.stat||'HP')+'  '+old+' → '+now+(state&&fx.label!==state?'   ·   '+state:'')
     }else if(g.loss){
       fx.label=g.condition|| (g.nodeId?'中继器损毁':g.para?'束缚 A':({immB:'束缚 B',isolated:'孤立',targeted:'标记'})[g.effect]||'程序生效')
       fx.detail=g.kind==='hack'?'BTS 未过':'过保失败'
     }
   }
 }
 for(const key of ['roll','save']){
   const series=scenes.filter(s=>s.key===key)
   series.forEach((s,i)=>{s.serial=i+1;s.total=series.length})
 }
 return scenes
}

// A separate, tight two-figure stage keeps spectators out of a duel. Clone
// pose hierarchies only; geometry and materials stay shared with the board.
export function portraits(troops){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.05,25),cast=[]
 cam.position.set(0,0,5)
 const bg=document.createElement('canvas')
 bg.width=1600;bg.height=900
 const g=bg.getContext('2d')
 g.fillStyle='#081322';g.fillRect(0,0,1600,900)
 for(let side=0;side<2;side++){
   g.save()
   if(side){g.translate(1600,0);g.scale(-1,1)}
   g.beginPath();g.moveTo(0,0);g.lineTo(side?752:848,0);g.lineTo(side?848:752,900);g.lineTo(0,900);g.clip()
   const cx=430,cy=361
   const shade=g.createRadialGradient(cx,cy,40,cx,cy,505)
   for(const [k,v] of (side?[[0,'#d96852'],[.53,'#793535'],[1,'#1d1623']]:[[0,'#4caccb'],[.53,'#1b536e'],[1,'#071829']]))shade.addColorStop(k,v)
   g.fillStyle=shade;g.fillRect(0,0,940,900)
   g.save();g.transform(1,0,-.49,1,80,0)
   for(let j=-2;j<9;j++){
     g.fillStyle=j%2?'#06091829':'#eaffff08'
     g.fillRect(j*140,0,32+j*12,900)
     g.fillStyle='#b4e4ff16';g.fillRect(j*140+29,0,2,900)
   }
   g.restore()
   g.strokeStyle='#eeffff2c';g.lineWidth=1
   for(let r of [217,237,290,303]){
     g.beginPath();g.arc(cx,cy,r,0,Math.PI*2);g.stroke()
   }
   g.fillStyle='#ddf4ff45'
   for(let i=0;i<90;i++){
     const angle=2*Math.PI*i/90
     g.save();g.translate(cx,cy);g.rotate(angle);g.fillRect(292,0,i%5?4:11,i%5?1.5:3);g.restore()
   }
   for(let x=4;x<900;x+=20)for(let y=0;y<890;y+=20){g.fillStyle='#dfffff28';g.fillRect(x,y,1.15,1.15)}
   g.restore()
 }
 const img=g.getImageData(0,0,1600,900);let seed=135
 for(let i=0;i<img.data.length;i+=4){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   const v=(seed/4294967296-.5)*10
   for(let k=0;k<3;k++)img.data[i+k]+=v
 }
 g.putImageData(img,0,0)
 const bgMap=new T.CanvasTexture(bg);bgMap.colorSpace=T.SRGBColorSpace;scene.background=bgMap
 scene.add(new T.HemisphereLight(0xe6f3ff,0x667793,1.04))
 for(const [x,y,z,color,power] of [[-2,4,3,0xffebd8,2.32],[3,1,3,0xc0dcff,1.18],[-3,2,-3,0x6ecaff,4.25],[4,1,-3,0xff8d69,3.5]]){
   let l=new T.DirectionalLight(color,power)
   l.position.set(x,y,z);scene.add(l)
 }
 function clear(){
   for(const m of cast)if(m)scene.remove(m)
   cast.length=0
 }
 let prev
 function pose(s,t){
   if(prev!==s){
     clear();prev=s
     for(const u of s.pair)if(u&&!u.masked){
       const src=troops[u.id],root=(src.custom||src.root).clone()
       if(!src.custom){
         root.children[0].position.y=0
         for(let j=1;j<3;j++)root.children[j].rotation.x=0
       }
       // Frame different silhouettes on the portrait stage only. Keep the
       // rule cylinder and the field model at their original physical scale.
       const type=src.s??2
       const size=type===3?.51:type===4?.41:type===1?.49:type>=6?.76:1
       root.scale.multiplyScalar(size*37/(bodyHeight(src)*25.4-3))
       root.userData.vehicle=type>=3&&type<=6
       root.userData.portraitCenter=type===4?.41:type===3?.54:type===5?1.28:type===6?.95:type===1?.52:type>=7?.95:1.315
       root.visible=true;scene.add(root);cast[u.side]=root
     }
   }
   const aspect=innerWidth/innerHeight,H=Math.max(1.07,1.72/aspect),W=aspect*H
   const push=1-Math.pow(1-Math.min(t/.62,1),3)
   cam.left=-W/2;cam.right=W/2;cam.top=H/2;cam.bottom=-H/2;cam.updateProjectionMatrix()
   for(let i=0;i<2;i++)if(cast[i]){
     const m=cast[i],sign=i?1:-1
     m.position.set(sign*W*(.289+.055*(1-push)),.208*H-m.userData.portraitCenter+.004*Math.sin(3*t+i),0)
     m.rotation.set((m.userData.vehicle?-.035:.035)+.009*Math.sin(3*t+i),sign*(Math.PI-(m.userData.vehicle?.45:.69)-.17*(1-push)+.038*t/s.length),0,'YXZ')
   }
 }
 return {scene,cam,pose,clear:()=>{clear();prev=null}}
}
