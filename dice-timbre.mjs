// node dice-timbre.mjs — no renderer, audio device or external library needed.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const source=readFileSync(new URL('./dice-timbre.js',import.meta.url))
const {synthDice}=await import('data:text/javascript;base64,'+source.toString('base64'))

const rateList=[44100,48000],caps=[.47,.30,.18]
const lo=[1,1,1],hi=[0,0,0]
let clips=0,worstMix=0,tail=0,minDrop=Infinity,maxDC=0
const start=performance.now()
for(const sampleRate of rateList){
  const mixes=[[],[]]
  for(const side of [0,1])for(let count=1;count<=8;count++){
    const mix=new Float32Array(sampleRate)
    let lastPower=Infinity,lastPeak=1
    for(const beat of [0,1,2]){
      const args={side,count,sampleRate,beat}
      const p=synthDice(args)
      assert.ok(p instanceof Float32Array)
      assert.ok(p.length>0&&p.length<=sampleRate*.45)
      assert.deepEqual(p,synthDice(args))
      assert.ok(!p[0]&&!p.at(-1))
      const offset=Math.round(sampleRate*[0,.29,.495][beat])
      let power=0,peak=0,sum=0
      for(let i=0;i<p.length;i++){
        const x=p[i]
        power+=x*x;peak=Math.max(peak,Math.abs(x));sum+=x
        if(i>sampleRate*.32)tail=Math.max(tail,Math.abs(x))
        mix[i+offset]+=x
      }
      assert.ok(peak<=caps[beat]+.000001&&peak>.07)
      assert.ok(peak<lastPeak&&power<lastPower,JSON.stringify(args))
      minDrop=Math.min(minDrop,10*Math.log10(lastPower/power))
      maxDC=Math.max(maxDC,Math.abs(sum/p.length))
      hi[beat]=Math.max(hi[beat],peak);lo[beat]=Math.min(lo[beat],peak)
      lastPeak=peak;lastPower=power;clips++
    }
    mixes[side].push(mix)
  }
  for(const a of mixes[0])for(const b of mixes[1]){
    assert.notDeepEqual(a,b)
    for(let i=0;i<a.length;i++)worstMix=Math.max(worstMix,Math.abs(a[i]+b[i]))
  }
}
assert.ok(worstMix<1&&tail<.003&&maxDC<.0001)
console.log({clips,lo,hi,worstMix,tail,minDrop,maxDC,elapsedMs:Math.round(performance.now()-start)})
