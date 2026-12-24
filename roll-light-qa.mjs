import test from 'node:test'
import assert from 'node:assert/strict'
import {describeDice,faceLight,revealLight} from './roll-light.js'
import {resolveDice} from './legacy.js'

const shot=(values,sv,kept,side=0)=>({kind:'shot',values,sv,kept,side})
function opposed(a,b,asv=13,bsv=14){
 const result=resolveDice(a,asv,b,bsv)
 return {opp:true,groups:[shot(a,asv,result.a),shot(b,bsv,result.b,1)]}
}
test('only surviving criticals get a gold result and correct winner',()=>{
 const s=opposed([13,8,3,19],[5])
 const before=JSON.stringify(s)
 assert.equal(revealLight(s,-.001),null)
 assert.deepEqual(describeDice(s.groups[0]),['暴击','命中','抵消','失败'])
 assert.deepEqual(describeDice(s.groups[1]),['抵消'])
 assert.equal(revealLight(s,0).tone.icon,'crit')
 assert.equal(revealLight(s,.58).side,0)
 assert.equal(JSON.stringify(s),before)
 const both=opposed([13,4],[14])
 assert.deepEqual(describeDice(both.groups[0]),['抵消','抵消'])
 assert.equal(revealLight(both,.2).side,null)
 assert.equal(revealLight(both,.2).tone.icon,'miss')
 assert.equal(revealLight(opposed([19],[20]),.2).side,null)
 assert.equal(revealLight(opposed([18],[14]),.2).side,1)
})
test('duplicates, dodge, face values above 20 and held dice remain separate',()=>{
 const repeat=shot([7,7,17],13,[7])
 assert.deepEqual(describeDice(repeat),['命中','抵消','失败'])
 assert.deepEqual(repeat.kept,[7])
 const close={kind:'cc',sv:23,values:[20,1,3,4],kept:[20,1,3,4]}
 assert.deepEqual(describeDice(close),['暴击','暴击','暴击','命中'])
 const dodge={kind:'dodge',values:[6],sv:12,kept:[6],held:true}
 assert.deepEqual(describeDice(dodge),['成功'])
 assert.deepEqual(describeDice({...dodge,kept:[]}),['抵消'])
})
test('mixed saves use a shield per die and a separate aggregate color',()=>{
 const g={kind:'shot',save:true,side:1,sv:7,values:[7,8,2,20],loss:2}
 assert.deepEqual(describeDice(g),['挡下','未过','挡下','未过'])
 const tint=(g,kind)=>revealLight({groups:[g],impact:{kind}},.24).tone.icon
 assert.equal(tint(g,'wound'),'break')
 assert.equal(tint({...g,loss:0,values:[1,2]},'guard'),'guard')
 assert.equal(tint({...g,kind:'hack'},'condition'),'break')
 assert.equal(revealLight({groups:[g],impact:{kind:'condition'}},.2).title,'生效')
 assert.notEqual(faceLight('失败',0).ink,faceLight('抵消',0).ink)
 assert.notEqual(faceLight('命中',0).ink,faceLight('命中',1).ink)
})
