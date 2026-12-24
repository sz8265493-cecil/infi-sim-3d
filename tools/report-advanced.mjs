import fs from 'node:fs'
import './check-advanced.mjs'
const {total,results}=JSON.parse(fs.readFileSync('advanced-results.json'))
const path='TEST.md',doc=fs.readFileSync(path,'utf8')
const number=x=>Number(x||0).toLocaleString('en-US')
const stats=(name,list)=>'| '+name+' | '+[list.length,...['rounds','orders','reactions','dice'].map(k=>list.reduce((n,r)=>n+r[k],0))].map(number).join(' | ')+' |'
const rows=[
 ['splitFire','分枪，实际命中检定涉及多个目标'],['vaulted','路径含翻越'],['group-jump','组内跳跃'],['group-climb','组内攀爬'],['aro-lookOut','警告队友'],['finish','补击昏迷者'],['cautious','谨慎移动'],['suppressive','压制射击'],
 ['stairs','走楼梯'],['formation','逐人规划移动'],['doubleFormation','其中独立规划两段移动'],
 ['discoverShot','发现 + 射击'],['bypass','其中对方反应揭露，免发现检定'],
 ['cancelled','其中发现失败，取消对该标记射击'],['tested','其中完成检定后射击'],
 ['pitcher','投射中继器'],['deployed','其中架设成功'],['relayActive','经中继器主动入侵'],['relayARO','经中继器反应'],
 ['destroyRepeater','射击中继器'],['destroyed','其中拆除成功'],['climb','攀爬'],['jump','跳跃，含短超级跳接射击'],
 ['hack','主动黑客攻击'],['aro-hack','反应黑客攻击'],['smoke','主动投烟'],['aro-smoke','反应投烟'],
 ['recamo','重新进入迷彩'],['hidden','隐蔽部署后现身'],['fireteam','激活含跟随者的火力组']
]
const begin='## 新战术完整对局',end='## 定点与网页验证'
if(!doc.includes(begin)||!doc.includes(end))throw Error('missing test report headings')
const text=[
 begin,'',
 '运行 `node advanced-qa.cjs --games='+total.games/2+' --save` 后用 `node tools/report-advanced.mjs` 独立核对并汇总本节。固定骰序仅用于内存中的回归构建，关闭逐帧绘制与电影，保留实际移动、敌方决策和结算。蓝方用多套脚本轮换行动顺序，部分首轮命令指定要验证的战术。敌方使用正式 AI。发布页使用 Web Crypto 随机骰。','',
 '| 场景 | 完整对局 | 轮次 | 命令 | 反应 | 骰子 |','|---|---:|---:|---:|---:|---:|',
 stats('标准十人',results.filter(g=>!g.lab)),stats('联合演练十人',results.filter(g=>g.lab)),stats('合计',results),'',
 '| 记录项 | 蓝方脚本 | 红方 AI |','|---|---:|---:|',...rows.map(([key,title])=>'| '+title+' | '+total.tactics.map(d=>number(d[key])).join(' | ')+' |'),'',
 '每个种子只计一次。该表按实际执行一方统计，主动和反应分开。楼梯、火力组与射击可在同一令内发生，次数有重叠。蓝方脚本不测试第二段的手动编队，这项另用键鼠场景验证。隐蔽现身包含主动出击与反应。烟雾与红方迷彩只在联合演练提供。测试检查命令支出、移动预算、支撑、占位、朝向复位、血量、ARO 唯一性、B 值、网络有效性、射击取消与 D20 范围。结果反映功能覆盖，无法据此推断真人对局平衡性。','',''
].join('\n')
fs.writeFileSync(path,doc.slice(0,doc.indexOf(begin))+text+doc.slice(doc.indexOf(end)))

