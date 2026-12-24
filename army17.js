import {decodeArmyCode,encodeArmyCode} from './faq-sim/army-code.js'
import {ARMY_EXAMPLES} from './faq-sim/army-examples.js'
import {teams,profile,gunName} from './team.js'
import {WEAPONS} from './legacy.js'
import {CHARTS} from './rules2d/fireteam-data.js'
export const labels={101:'泛大洋',103:'军事骑士团',201:'玉京',202:'帝国特勤局',204:'无敌军',205:'白旗军',301:'阿里亚德娜',401:'哈克伊斯兰',501:'游牧',601:'联合军',701:'ALEPH',801:'托哈',901:'无阵营',1001:'O-12',1101:'日本分离军'}
export const colors={101:[0x266899,0xd2e4ed],201:[0xdf852d,0x486555],301:[0x526245,0xb7ab81],401:[0xb59561,0x3c6b53],501:[0xba3839,0x443b4b],601:[0x5d395e,0xe6493d],701:[0xcfcddd,0x855694],801:[0x518b8a,0xf1ac5f],901:[0x7f8588,0xe0ab52],1001:[0x2469ac,0xf3be49],1101:[0xeee8e0,0xb8373a]}
export function paintScheme(f){
 const primary=colors[f.parent]||colors[100*Math.floor(f.id/100)+1]||colors[901]
 return f.id===f.parent?primary:[primary[0],f.id===103?0xe4e5db:((primary[1]&0xfefefe)>>1)+(([0xddd5b5,0x9bd6e1,0xefd88a,0xc9edd9][f.id%4]&0xfefefe)>>1)]
}
const baseList=team=>encodeArmyCode({factionId:team.factionId,factionName:team.factionId===201?'yu-jing':'military-orders',name:'Port 300',pointsLimit:300,groups:[{id:1,members:team.units}]})
// Optional 300 point practice roster. Reuse the Army importer, equipment,
// order generation and deployment rules without injecting extra models.
const combinedArms=encodeArmyCode({factionId:101,factionName:'panoceania',name:'Harbour 300',pointsLimit:300,groups:[{id:1,
 members:[[1803,1,11],[17,1,1],[35,1,2],[1816,1,3],[16,1,1],[1815,1,1],[20,1,1],[8,1,3],[14,1,1],[769,1,8]]
 .map(([unitId,groupId,optionId])=>({unitId,groupId,optionId}))}]})
export const examples=[{name:'玉京 · 东港 300',code:baseList(teams[0])},...ARMY_EXAMPLES.slice().reverse().map(e=>({...e,id:e.factionId===201?'igl':'knights',name:e.factionId===201?'玉京 · IGL C':'骑士团 · 5月月赛'})),{name:'泛大洋 · 机甲与遥控机',code:combinedArms,id:'mech'},
 {name:'骑士团 · 10月26日mo',id:'mo1026',code:'Zw9taWxpdGFyeS1vcmRlcnMMMTDmnIgyNuaXpW1vgSwCAQEACgCDAwEEAAAAHgEBAAAAHgEBAAAAHgEBAAAAhdEBAQAAAAYBBAAAAAYBCgAAAAYBBwAAAAYBBwAAAIY0AQEAAAIBAAUAJgEBAAAAKwEDAAAAEwEBAAAAEwEBAAAAMgEBAAA%3D'}]
// Same 15 profiles as IGL C. Only the practice list moves Meteor into the free G1 slot.
const dropList=decodeArmyCode(examples.find(e=>e.id==='igl').code)
dropList.name='Port Air'
dropList.groups[0].members.push(dropList.groups[1].members.splice(4,1)[0])
examples.push({id:'air',name:'玉京 · 协同空降',code:encodeArmyCode(dropList)})
function screenFor(weapons){
 const keys={45:'smokeGrenade',46:'eclipseGrenade',76:'eclipseLauncher',195:'smokeLauncher',205:'symbioMirrorball'}
 const screen=weapons.map(w=>keys[w.id]).filter(Boolean).sort((a,b)=>Number(b.startsWith('eclipse'))-Number(a.startsWith('eclipse')))[0]
 return {screen,smoke:!!screen}
}
const term=([id,name,mod,q])=>({id,name,mod,q})
const count=(a,k)=>a.orders.filter(o=>o.type===k).reduce((v,o)=>v+(o.total||1),0)
const aliases={18:'链式步枪',65:'纳米脉冲器',80:'链式手炮',212:'登舰手枪',47:'电磁手雷',44:'手雷',56:'轻型火焰喷射器',57:'重型火焰喷射器',187:'轻型镇暴枪',188:'重型镇暴枪',213:'电磁卡宾枪',194:'榴弹发射器',201:'电磁榴弹发射器',175:'电磁脉冲器',28:'轻型霰弹枪',36:'MULTI 狙击步枪',58:'导弹发射器',4:'MULTI 重机枪',15:'超速磁轨炮',69:'手枪',72:'闪光脉冲',77:'微型冲锋枪',89:'重型火箭筒',68:'铁拳火箭筒',26:'重型手枪',...gunName}
import templates from './faq-sim/templates.json' with {type:'json'}
export function modes(db,weapons){
 const ranged=[],melee=[]
 for(const w of weapons)for(const m of db.weapons.filter(m=>m.id===w.id)){
  const props=m.properties||[],cc=props.includes('CC')&&/CC Weapon/.test(w.name)&&m.mode!=='BS Mode',ps=+(w.mod.find(n=>n.startsWith('PS='))?.slice(3)||m.damage)
  const bands=Object.values(m.distance||{}).filter(Boolean).map(x=>[x.max/2.5,+x.mod]).sort((a,b)=>a[0]-b[0])
  const ammo=db.ammo[m.ammunition]||'',para=/^PH-6/.test(m.saving)
  const direct=props.find(s=>s.startsWith('Direct Template')),impact=props.includes('Impact Template (Circular)')
  const template=direct?direct.includes('Large')?'large':'small':impact?'circle':null
  if(direct)bands.push([templates[template].length,0])
  if(!cc&&(!bands.length||props.some(x=>/Targetless|Deployable|No LoF/.test(x))))continue
  if((!Number.isFinite(ps)&&!para)||!+m.burst||(!cc&&!/^(ARM|BTS|PH-6)/.test(m.saving)))continue
  const b=(+m.burst)+Number(w.mod.find(x=>/^\+\dB$/.test(x))?.slice(1,-1)||0)
  const value={template,direct:!!direct,props,attr:props.includes('BS Weapon (PH)')?'ph':props.includes('BS Weapon (WIP)')||props.includes('Technical Weapon')?'wip':'bs',
   continuous:props.some(s=>/Contin.* Damage/.test(s)),viral:props.some(s=>s.startsWith('Bioweapon')),mono:props.includes('State: Dead'),sepsitor:props.includes('State: Sepsitorized'),
   id:w.id,name:w.name,mode:m.mode||'',ps:para?0:ps,b,save:m.saving,count:+m.savingNum||1,ammo,ap:m.saving?.includes('/2'),shock:/Shock/i.test(ammo),para,em:/E\/M/.test(ammo),stun:/Stun/i.test(ammo),bands,key:'army'+w.id+'-'+m.ammunition+'-'+ps+'-'+b+'-'+JSON.stringify(bands)}
  value.key+='-'+(m.mode||'')+'-'+m.saving
  WEAPONS[value.key]=value
  if(cc)melee.push(value)
  else ranged.push(value)
 }
 const priority=w=>(w.direct?-120:0)+w.b*15+(w.ap?3:0)+(w.stun||w.para?-70:0)+(/Pistol/.test(w.name)?-20:0)+(w.mode==='Hit Mode'?4:0)-(w.mode.includes('Blast')?4:0)
 return {ranged:ranged.sort((a,b)=>priority(b)-priority(a)),melee}
}
export const gunLabel=w=>aliases[w.id]||w.name
export function arm(u,w){
 u.primary=w;u.key=w.key;u.shotPS=w.ps;u.ap=w.ap
 u.gun=gunLabel(w)
 WEAPONS[u.key]=w
}
export function deploymentSkills(skills){
 const has=name=>skills.some(t=>t.name===name)
 const mods=name=>skills.filter(t=>t.name===name).flatMap(t=>t.mod||[])
 const attr=name=>Number(mods(name).find(m=>/^PH=/.test(m))?.slice(3))||undefined
 const jump=mods('Combat Jump')
 return {
  forwardDeployment:(parseFloat(mods('Forward Deployment')[0])||0)/2.5,
  infiltration:has('Infiltration'),infiltrationPH:attr('Infiltration'),
  combatJump:has('Combat Jump'),combatJumpPH:attr('Combat Jump'),
  combatJumpMod:Number(jump.find(m=>/^[-+]\d+$/.test(m)))||0,
  combatJumpExplosion:jump.includes('Explosion'),
  parachutist:has('Parachutist'),parachutistDZ:mods('Parachutist').includes('Dep. Zone')
 }
}
export function readArmy(input,db,{practice=false}={}){
 const list=decodeArmyCode(input),fid=list.factionId,f=db.factions[fid]
 if(!f)throw Error('缺少阵营 '+fid+' 的普通军表资料，请检查是否使用了增援军表。')
 if(list.pointsLimit!==300)throw Error('这场任务采用 300 分规格，收到的是 '+list.pointsLimit+' 分规格。')
 if(fid===901)throw Error('NA2 总目录没有中尉档案，请从 Army 选择具体的无阵营分支导出。')
 const warnings=new Set(),limits=new Map(),units=[],seen=new Map()
 let cost=0,swc=0,bonus=0
 const colors=paintScheme({...f,id:fid})
 for(const g of list.groups)for(const [n,m] of g.members.entries()){
  const ref=[m.unitId,m.groupId,m.optionId].join('/'),row=f.rows[ref],loc='G'+g.id+' · '+(n+1)+' 号 '+ref
  if(!row)throw Error(loc+' 找不到对应配置。资料版 '+f.version+'，没有替换单位。')
  if(!row.minis||row.minis>1||row.s<1||row.s>8||!row.w||row.move?.length!==2)throw Error(loc+' '+row.en+' 非单人可上场配置')
  if(row.chars.includes('Peripheral'))throw Error(loc+' 是从属模型，需要从控制者携带')
  const weapons=row.wp.map(term),skills=row.sk.map(term),equip=row.eq.map(term)
  const {ranged,melee}=modes(db,weapons)
  const localized={6:'医院骑士',24:'骑士团军士',28:'蒙特萨骑士',1838:'龙王驾驶员'}
  const name=row.name||localized[m.unitId]||row.en.split(' (')[0].split(',')[0].trim()||row.unit
  const primary=ranged[0]||{id:0,name:'无可用直射',b:0,bands:[],ps:0,count:1,key:'none'}
  const ccw=melee[0]||{id:0,name:'徒手',ps:8,b:1,count:1}
  const skill=key=>skills.find(w=>w.name===key)
  const unit=profile({...m,factionId:fid,slug:row.slug,unitName:row.unit,roman:row.en,name,skills,weapons,equip,points:row.cost,swc:+row.swc,orders:row.orders,characteristics:row.chars,type:row.t,
   mov:row.move,w:row.w,str:row.str,arm:row.arm,bs:row.bs,cc:row.cc,ph:row.ph,wip:row.wip,bts:row.bts,s:row.s,ava:row.ava,primary,ccw})
  const lieutenant=!!skill('Lieutenant')||count(row,'LIEUTENANT')>0
  unit.traits.lt=lieutenant
  Object.assign(unit,{slot:units.length,side:0,combatGroup:g.id,i:primary.b>=4?0:row.t==='HI'?1:2,colors,imported:true,ranged,
   lieutenant,strategos:skill('Strategos L2')?2:skill('Strategos L1')?1:0,irregular:!!count(row,'IRREGULAR'),tactical:count(row,'TACTICAL'),ltOrders:count(row,'LIEUTENANT'),
   ...deploymentSkills(skills),...screenFor(weapons)})
  arm(unit,primary)
  if(!ranged.length)warnings.add(name+' 没有可用直射模式，可移动和近战')
  if(row.forms)warnings.add(name+' 采用首个形态，战中不会切换形态')
  if(row.includes?.length)warnings.add(name+' 含附属配置，当前只操作主体')
  if(row.minis!==1||!Number.isFinite(row.cost)||!Number.isFinite(unit.swc))throw Error(loc+' 点数或人数无效')
  const qty=(seen.get(m.unitId)||0)+1;seen.set(m.unitId,qty)
  if(row.ava>0&&qty>row.ava){
   if(!practice)throw Error(name+' 超出 AVA '+row.ava)
   limits.set(m.unitId,name+' × '+qty+'，当前资料 AVA '+row.ava)
  }
  cost+=row.cost
  if(String(row.swc).startsWith('+'))bonus+=unit.swc
  else swc+=unit.swc
  units.push(unit)
 }
 if(units.length>15||!units.length)throw Error('普通军表需要 1–15 个主单位')
 if(cost>300||swc>6+bonus)throw Error('超出任务预算 · '+cost+' / 300 分 · '+swc+' / '+(6+bonus)+' SWC')
 if(units.filter(u=>u.lieutenant).length!==1)throw Error('必须有一名明确的中尉，请检查导出的 Army 配置')
 if(f.chart?.teams?.length)CHARTS[fid]={version:f.version,chart:f.chart}
 return {red:opponent(db),factionId:fid,version:f.version,name:labels[fid]||f.name,force:list.name||f.name,units,cost,swc,bonus,groups:list.groups.length,warnings:[...warnings],limits:[...limits.values()],colors}
}
export function opponent(db){
 return teams[1].units.map((p,slot)=>{
  const u=profile(p)
  if(db){
   const {ranged,melee}=modes(db,u.weapons)
   u.ranged=ranged
   if(ranged.length)arm(u,ranged.find(w=>w.id===u.primary.id&&w.b===u.primary.b&&w.ps===u.primary.ps)||ranged[0])
   if(melee.length)u.ccw=melee[0]
  }
  return {...u,...screenFor(u.weapons),...deploymentSkills(u.skills),slot,side:1,combatGroup:1,i:[0,1,2,3,0,2,1,1,3,3][slot],lieutenant:u.traits.lt}
 })
}
export async function openCatalog(){
 const packed=document.getElementById('armyArchive').textContent.trim()
 const data=Uint8Array.from(atob(packed),c=>c.charCodeAt(0))
 return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
}
