// node build-wav.cjs audio.json film.wav
const fs=require('node:fs')
const {buildSync}=require('esbuild')
const sampleRate=48000
const [input,output]=process.argv.slice(2)
if(!input||!output)throw Error('Usage: node build-wav.cjs audio.json film.wav')

const {frames,fps,sounds}=JSON.parse(fs.readFileSync(input,'utf8'))
if(!Number.isSafeInteger(frames)||frames<0||!Number.isFinite(fps)||fps<=0||!Array.isArray(sounds)){
  throw Error('Expected a frame count, positive fps and a sounds array.')
}
const n=Math.round(frames*sampleRate/fps)
if(n*4>0xffffffff-36)throw Error('Track exceeds RIFF size limit.')
const bundled=buildSync({
  stdin:{contents:"export {synthDice} from './dice-timbre.js'; export {PAN,GAIN} from './dice-audio.js'",resolveDir:__dirname},
  bundle:true,platform:'node',format:'cjs',write:false
})
const lib={exports:{}}
Function('module','exports',bundled.outputFiles[0].text)(lib,lib.exports)
const {synthDice,PAN,GAIN}=lib.exports
const cache=new Map(),mix=new Float32Array(n*2)
for(const [index,event] of sounds.entries()){
  const {at,side,beat,count}=event
  if(!Number.isFinite(at)||![0,1].includes(side)||![0,1,2].includes(beat)||!Number.isInteger(count)||count<1||count>8){
    throw Error('Invalid dice event at sounds['+index+']')
  }
  const key=side*100+beat*10+count
  if(!cache.has(key))cache.set(key,synthDice({side,beat,count,sampleRate}))
  const clip=cache.get(key),start=Math.round(at*sampleRate)
  // Match the mono input law of Web Audio's StereoPannerNode.
  const angle=(PAN[side]+1)*Math.PI/4
  const left=GAIN*Math.cos(angle),right=GAIN*Math.sin(angle)
  for(let i=Math.max(0,-start),end=Math.min(clip.length,n-start);i<end;i++){
    const j=2*(start+i)
    mix[j]+=left*clip[i]
    mix[j+1]+=right*clip[i]
  }
}

const wav=Buffer.alloc(44+n*4)
wav.write('RIFF',0)
wav.writeUInt32LE(36+n*4,4)
wav.write('WAVEfmt ',8)
wav.writeUInt32LE(16,16)
wav.writeUInt16LE(1,20)
wav.writeUInt16LE(2,22)
wav.writeUInt32LE(sampleRate,24)
wav.writeUInt32LE(sampleRate*4,28)
wav.writeUInt16LE(4,32)
wav.writeUInt16LE(16,34)
wav.write('data',36)
wav.writeUInt32LE(n*4,40)
let peak=0,clipped=0
for(let i=0;i<mix.length;i++){
  const x=mix[i]
  peak=Math.max(peak,Math.abs(x))
  if(Math.abs(x)>1)clipped++
  wav.writeInt16LE(Math.round(Math.max(-1,Math.min(1,x))*32767),44+i*2)
}
fs.writeFileSync(output,wav)
console.log(JSON.stringify({output,sampleRate,channels:2,bits:16,frames,fps,seconds:n/sampleRate,events:sounds.length,peak,clipped}))
