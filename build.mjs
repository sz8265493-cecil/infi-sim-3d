import {faqBundle} from './faq-build.mjs'
import {build} from 'esbuild'
import fs from 'node:fs'
const lessons=await faqBundle()
const js=(await build({entryPoints:['entry17.js'],loader:{'.glb':'binary'},bundle:true,minify:true,write:false})).outputFiles[0].text
const tmp='.index-'+process.pid+'.tmp'
fs.writeFileSync(tmp, fs.readFileSync('shell.html','utf8').replace('/* army */',()=>fs.readFileSync('army17.gz').toString('base64')).replace('/* lessons */',()=>lessons).replace('/* team-style */',()=>['team','tactics','vertical','cyber','squads','hidden-ui','manual-aro','burst','resolution','pregame17','command-deck','airborne19'].map(n=>fs.readFileSync(n+'.css','utf8')).join('\n')).replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))+'\n<!-- '+fs.readFileSync('LICENSES.txt')+' -->')
fs.renameSync(tmp,'index.html')
