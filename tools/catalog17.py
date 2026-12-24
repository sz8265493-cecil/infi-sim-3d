"""Build the offline numeric Army index from one local CB snapshot directory."""
import json,gzip,sys
from pathlib import Path
src=Path(sys.argv[1])
read=lambda p:json.loads(p.read_text())
metadata=read(src/'metadata.json')
db={'weapons':metadata['weapons'],'ammo':{r['id']:r['name'] for r in metadata['ammunitions']},'factions':{}}
cn={}
for name in ['yujing','103']:
 for x in read(Path('faq-sim/assets/army-'+name+'.json'))['entries']:
  if x.get('zh'):cn[(x['unitId'],x['groupId'],x['optionId'])]=x['zh']
for f in metadata['factions']:
 fid=f['id']
 if fid%100>=98:continue
 army=read(src/(str(fid)+'.json'))
 fields={k:{x['id']:x['name'].replace('\xa0',' ') for x in army['filters'][k]} for k in ['weapons','skills','equip','chars','extras','type']}
 rows={}
 for u in army['units']:
  for g in u['profileGroups']:
   for o in g['options']:
    if o['disabled'] or not g['profiles']:continue
    ids=(u['id'],g['id'],o['id'])
    key='/'.join(map(str,ids))
    p=g['profiles'][0]
    def terms(kind):
     return [[t['id'],fields[kind].get(t['id'],'#'+str(t['id'])),[fields['extras'].get(n,str(n)) for n in t.get('extra') or []],t.get('q',1)] for t in p[kind]+o[kind] if 'id' in t]
    def kids(item):
     rows=[]
     for el in item.get('includes',[]):
      if 'group' in el and 'option' in el:rows+=['%s/%s/%s'%(ids[0],el['group'],el['option'])]*el.get('q',1)
     return rows
    desc={k:p[k] for k in ('cc','bs','arm','bts','wip','ph','w','str','s','ava','move')}
    desc.update(t=fields['type'].get(p['type']),name=cn.get(ids) or '',en=o['name'].strip(),unit=u['name'],slug=u['slug'],cost=o['points'],swc=o['swc'],orders=o['orders'],chars=[fields['chars'].get(n,'') for n in p['chars']+o['chars']],wp=terms('weapons'),sk=terms('skills'),eq=terms('equip'),minis=o['minis'])
    if len(g['profiles'])>1:desc['forms']=len(g['profiles'])
    if kids(o) or kids(p):desc['includes']=kids(o)+kids(p)
    rows[key]=desc
 db['factions'][fid]=dict(parent=f['parent'],name=f['name'],slug=f['slug'],version=army['version'],chart=army.get('fireteamChart'),rows=rows)
raw=json.dumps(db,separators=(',',':'),ensure_ascii=False).encode()
Path('army17.gz').write_bytes(gzip.compress(raw,mtime=0))
print(len(db['factions']),sum(len(r['rows']) for r in db['factions'].values()),len(raw))

