// Inspect 20 actual production armory slots and render paired roster sheets.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1440,height:860}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>{
    let cb,t=0
    window.requestAnimationFrame=f=>{cb=f;return 1}
    window.step=()=>cb(t+=75)
  })
  await p.goto('file://'+__dirname+'/index.html')
  const step=()=>p.evaluate(()=>step()),key=k=>p.keyboard.press(k)
  await step();await key('0');await step()
  assert.match(await p.innerText('#bottom'),/鹰阶/)
  assert.equal(await p.locator('#roster button').count(),10)
  assert.equal(await p.locator('#labels button').count(),20)
  await key('2');await step()
  await p.screenshot({path:'v11-map.png'})
  await p.evaluate(()=>document.getElementById('inspect').click())
  await step()
  assert.equal(await p.locator('#slots button').count(),20)
  await p.screenshot({path:'v11-studio.png'})
  await p.evaluate(()=>{document.querySelectorAll('#slots button')[10].click();step()})
  await p.screenshot({path:'v11-hospital.png'})
  await p.evaluate(()=>{document.querySelectorAll('#slots button')[4].click();step()})
  await p.screenshot({path:'v11-haidao.png'})
  const orig=await p.addStyleTag({content:'#studio header,#studio section,#studio footer,#studio button{visibility:hidden}'})
  const strip=await b.newPage({viewport:{width:2000,height:1470}})
  const squad=[]
  for(const side of [0,1]){
   const pictures=[]
   for(let i=0;i<10;i++){
     const data=await p.evaluate(k=>{
       const buttons=document.querySelectorAll('#slots button')
       buttons[k].click();step()
       const title=document.getElementById('identity').textContent.split('　/　')
       const gun=document.getElementById('specs').textContent.split('/')[0]
       return {name:buttons[k].textContent,gun,code:title[0].slice(0,3),roman:title[1]}
     },10*side+i)
     const picture=await p.screenshot({clip:{x:480,y:75,width:480,height:685}})
     pictures.push({...data,picture:picture.toString('base64')})
     squad.push(pictures.at(-1))
   }
   console.log(pictures.map(k=>k.code+' '+k.name).join(' '))
   assert.equal(new Set(pictures.map(k=>k.name)).size,10)
   assert.equal(new Set(pictures.map(k=>k.picture)).size,10)
   await strip.setContent(`<meta charset="UTF-8"><style>body{margin:0;background:#152a38;color:#fbf8ef;font:18px system-ui;--ink:${side?'#ff916e':'#60e6ff'}} header{display:flex;align-items:center;justify-content:space-between;font-weight:750;font-size:28px;letter-spacing:1px;margin:0 36px;height:94px;border-bottom:2px solid #7296ad55}header i{font:21px monospace;color:var(--ink)}main{display:grid;grid-template-columns:repeat(5,400px);text-align:center}article{height:682px;overflow:hidden;position:relative}img{width:394px;display:block;margin:7px auto 2px;border-radius:5px}article section{position:absolute;top:561px;background:linear-gradient(transparent,#152a38 34px);left:0;width:100%;padding-top:26px}b{font-size:26px}em{font:700 20px monospace;color:var(--ink);padding-right:13px}p{font-size:16px;margin:8px 0;color:#bad3e4;letter-spacing:1.2px}</style><header><div>${side?'泛大洋 · 骑士团':'玉京'}　/　300 PT　·　${side?'6':'5.5'} SWC</div><i>INFI　　 10 × 10　　 /　　 40 mm  ·  S2　　 /　　 0.11</i></header><main>${pictures.map(u=>'<article><img src="data:image/png;base64,'+u.picture+'"><section><em>'+u.code+'</em><b>'+u.name+'</b><p>'+u.roman+'　/　'+u.gun+'</p></section></article>').join('')}</main>`)
   await strip.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
   await strip.screenshot({path:side?'v11-pano.png':'v11-yujing.png'})
  }
  await strip.setViewportSize({width:1680,height:910})
  await strip.setContent(`<meta charset="UTF-8"><style>
  *{box-sizing:border-box}body{margin:0;font:600 16px system-ui;background:#0d1d2a;color:#edf5fc;display:flex}section{width:840px;padding:27px 12px}section:first-child{--accent:#62e5ed}section:last-child{--accent:#ff9374;border-left:1px solid #405464}
  header{display:flex;align-items:center;justify-content:space-between;padding:0 19px 21px;border-bottom:2px solid var(--accent);margin:0 6px 12px}strong{font-size:25px}em{font:600 16px monospace;color:var(--accent);letter-spacing:1.2px}
  main{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
  article{position:relative;overflow:hidden;background:#142b37;height:384px;border-radius:5px}article img{display:block;width:100%;height:374px;object-fit:cover;object-position:center}
  p{position:absolute;inset:auto 0 0;margin:0;display:flex;align-items:baseline;justify-content:center;gap:12px;font-size:17px;background:linear-gradient(transparent,#0d1f2efc 50%);padding:32px 0 12px}
  </style>${[[0,1,3,2,6,5],[10,11,13,12,16,15]].map((idx,side)=>`<section><header><strong>${side?'泛大洋 · 骑士团':'玉京'}</strong><em>${side?'MILITARY ORDERS':'YU JING'}　 /　300 PT</em></header><main>${idx.map(i=>`<article><img src="data:image/png;base64,${squad[i].picture}"><p><em>${squad[i].code}</em>${squad[i].name}</p></article>`).join('')}</main></section>`).join('')}`)
  await strip.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
  await strip.screenshot({path:'v11-factions.png'})
  await strip.setViewportSize({width:984,height:786})
  await strip.setContent(`<meta charset="utf-8"><style>
  body{margin:0;background:#0e202c;display:flex;color:white;font:600 19px system-ui;text-align:center}div{width:492px;padding-top:14px}
  b{color:#64e2de;font:700 20px monospace}div+div b{color:#ff9873}img{display:block;width:480px;margin:12px auto 0}
  p{font:500 16px monospace;letter-spacing:.3px;color:#bfd2df;margin:9px 0}</style>${[5,15].map(i=>`<div><b>${squad[i].code}</b>　${squad[i].name}　/　${squad[i].roman}<img src="data:image/png;base64,${squad[i].picture}"><p>Doctor　·　MediKit　 /　 WIP 13　·　BS ${i===5?11:13}</p></div>`).join('')}`)
  await strip.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
  await strip.screenshot({path:'v11-medics.png'})
  await orig.evaluate(s=>s.remove());await key('Escape');await step()
  await key('0');await key('Space');await step();await p.screenshot({path:'v11-tenth.png'})
  assert.match(await p.innerText('#bottom'),/鹰阶/)
  assert.deepEqual(errors,[])
  console.log('20 distinct original models, field activation, roster, WebGL ok')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
