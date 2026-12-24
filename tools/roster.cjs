// Run from project root. The printable roster is derived from the in-game data.
const {teams,profile,armyVersion,termName}=require('../team.js')
const fs=require('node:fs')
let source='# 玉京与泛大洋骑士团 · v0.11\n\n[离线游戏](index.html) · [两队造型对照](v11-factions.png) · [CSV 全部属性](双方兵表-v0.11.csv) · [CB Army](https://infinityuniverse.com/army/infinity)\n\n本表取自 2026 年 12 月 18 日读取的 CB Army '+armyVersion+'。中文名称便于游戏内辨识，英文名和配置编号供交叉核对。两方分别从玉京总表和泛大洋军事骑士团分表选定。采用标准的 [300 分与 6 SWC 上限](https://infinitythewiki.com/Army_List)。每队一名中尉，十个不同单位，每人一枚常规命令，未选附带随从的选项。\n'
const records=[['阵营','序号','中文简称','Army 配置名','单位原文','阵营编号','单位编号','组编号','选项编号','兵种','分值','SWC','MOV (in)','CC','BS','PH','WIP','ARM','BTS','生命类型','上限','S','AVA','主武器','B','PS','近战武器','武器配置','特殊技能','装备','命令','Army 版本']]
for(const [i,t] of teams.entries()){
 const sum=k=>t.units.reduce((n,u)=>n+u[k],0)
 source+='\n## '+t.name+'　'+sum('points')+' 分　'+sum('swc')+' SWC\n\n'
 source+='| 编号 | 短名 | Army 配置 | 主武器 | MOV | BS | ARM | 上限 | 分值 | SWC | 单位 / 组 / 选项 |\n|---|---|---|---|---|---:|---:|---|---:|---:|---|\n'
 for(const [j,raw] of t.units.entries()){
   const u=profile(raw),id=(i?'R':'B')+String(j+1).padStart(2,'0'),mov=u.move+'–'+u.second
   const pack=k=>u[k].map(termName).join(' / ')
   records.push([t.name,id,u.name,u.roman,u.unitName,u.factionId,u.unitId,u.groupId,u.optionId,u.type,u.points,u.swc,mov,u.cc,u.bs,u.ph,u.wip,u.arm,u.bts,u.stat,u.max,u.s,u.ava===255?'Total':u.ava,u.primary.name,u.primary.b,u.shotPS,u.ccw.name,pack('weapons'),pack('skills'),pack('equip'),u.orders.map(q=>q.type).join(' / '),armyVersion])
   source+='| '+[id,u.name+(u.traits.lt?' · 中尉':''),u.roman,u.gun,mov,u.bs,u.arm,u.stat+' '+u.max+(u.traits.nwi?' · NWI':''),u.points,u.swc,[u.unitId,u.groupId,u.optionId].join(' / ')].join(' | ')+' |\n'
 }
}
source+='\n## 核对方法\n\n在游戏右上角点「兵模」，第一排为玉京，第二排为泛大洋。右侧首行依次是阵营、单位、配置组、选项编号。完整武器、装备和技能名称保留在 CSV。兵表中的公制移动量按游戏的标准档位改为英寸。\n\n当前使用的 [玉京数据](https://api.corvusbelli.com/army/units/en/201)、[骑士团数据](https://api.corvusbelli.com/army/units/en/103) 和 [武器资料](https://api.corvusbelli.com/army/infinity/en/metadata) 由浏览器正常加载 Army 时获得。原始响应的 SHA-256 和抽取结果见 [army-data.json](army-data.json)。本地游戏不会自动同步后续勘误。\n'
fs.writeFileSync('ROSTERS.md',source)
fs.writeFileSync('双方兵表-v0.11.csv','\ufeff'+records.map(r=>r.map(s=>'"'+String(s).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
