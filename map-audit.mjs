// No renderer required. Test the projected walls with independent SAT and
// compare transformed local edges against the collision and line tests.
import {readFileSync} from 'node:fs'
import {buildSync} from 'esbuild'
import assert from 'node:assert/strict'
const load = contents=>import('data:text/javascript;base64,'+Buffer.from(buildSync({stdin:{contents,resolveDir:process.cwd()},format:'esm',bundle:true,write:false}).outputFiles[0].contents).toString('base64'))
const {pointRect,segmentRect}=await load(readFileSync('legacy.js','utf8'))
const source=readFileSync('harbor.js','utf8')
const {footprints,walls}=Function("const pi=Math.PI,red=0,navy=0,brass=0,bronze=0,verdigris=0,geo={},group=()=>({rotation:{}}),build=()=>{},freight=()=>{},hedge=()=>{},vent=()=>{},hauler=()=>{},footprints=[],walls=[];"+source.slice(source.indexOf('function place('),source.indexOf('// Perimeter'))+source.slice(source.indexOf('for(let s of [-1,1]){\n   function item'),source.indexOf('pavement({'))+'return {footprints,walls}')()
const axes=r=>[[r.cs,-r.sn],[r.sn,r.cs]]
const radius=(r,x,y)=>.5*(r.w*Math.abs(x*r.cs-y*r.sn)+r.h*Math.abs(x*r.sn+y*r.cs))
let overlaps=0
for(const [i,a] of walls.entries()){
 const pos=(x,y)=>({x:a.cx+x*a.cs+y*a.sn,y:a.cy-x*a.sn+y*a.cs})
 for(let dx of [-1,1]){
  const p=pos(dx*(a.w/2+.5),0),q=pos(dx*(a.w/2+.5),a.h)
  assert.ok(Math.abs(pointRect(p,a)-.5)<1e-6)
  assert.equal(segmentRect(p,q,a),false)
  assert.equal(segmentRect(p,pos(0,0),a),true)
  assert.equal(segmentRect(p,q,a,.51),true)
 }
 for(const [j,b] of walls.slice(0,i).entries()){
  const gap=Math.max(...axes(a).concat(axes(b)).map(([x,y])=>Math.abs((a.cx-b.cx)*x+(a.cy-b.cy)*y)-radius(a,x,y)-radius(b,x,y)))
  if(gap<-.001){console.log('intersect',i,j,gap,footprints[i],footprints[j]);overlaps++}
 }
}
for(const [x,y] of [[-11,12.6],[-1.1,13],[4,12.6],[18,15.1],[0,21],[0,18],[3,21],[-7,22],[-10,22]]){
 for(const w of walls)assert.ok(pointRect({x,y},w)>=12.5/25.4,'spawn '+x+' '+y+' '+JSON.stringify(w))
}
console.log(walls.length+' solids, '+walls.filter(r=>r.tall).length+' tall, '+walls.filter(r=>!r.tall).length+' low, '+overlaps+' overlaps')
assert.equal(overlaps,0)
