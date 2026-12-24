"""Extract exactly twenty selected entries from CB Army's English data.
python3 tools/army.py path/to/snapshot  # 201.json 103.json metadata.json
"""
from pathlib import Path
import json,sys,hashlib
source=Path(sys.argv[1])
def load(key): return json.loads((source/(str(key)+'.json')).read_text())
meta=load('metadata')
rosters=[[[150,16],[130,4],[124,1],[131,7],[1246,3],[137,1],[1756,1],[1752,6],[1840,1],[125,1]],[[6,3],[27,5],[1560,1],[1489,8],[1815,3],[1487,1],[771,3],[30,6],[43,5],[24,5]]]
cn=[['上级','盗匪','战士','诡道','海盗','战士医生','多克比','花郎','银蛇','鹰阶'],['医院骑士','圣地亚哥骑士','持杖廷卫','审判骑士','十字架骑士','医疗骑士','黑衣修士','条顿骑士','十字军','骑士团军士']]
keys={3:'hmg',2:'hmg',157:'spitfire',74:'spitfire',33:'combi',169:'marksman',41:'multi'}
teams=[]
weapons={}
for side,faction in enumerate((201,103)):
 data=load(faction)
 filters={k:{x['id']:x['name'] for x in l} for k,l in data['filters'].items() if k in ['extras','equip','skills','weapons','type','chars']}
 units=[]
 def term(k,item):
  extra=[filters['extras'][n] for n in (item.get('extra') or [])]
  name=filters[k][item['id']].replace('\xa0',' ')
  return {'id':item['id'],'name':name,'mod':extra,'q':item.get('q',1)}
 def info(w,ranged):
  # Use AP mode for MULTI. Keep the complete Army option separately.
  base=next(b for b in meta['weapons'] if b['id']==w['id'] and (b['id'] not in [41,169] or b['ammunition']==3))
  ps=next((x[3:] for x in w['mod'] if x.startswith('PS=')),base['damage'])
  rec={'id':base['id'],'name':base['name'],'ps':int(ps) if ps.isdigit() else None,'b':int(base['burst']),'save':base['saving'],'count':int(base['savingNum']),'ammo':base['ammunition'],'ap':base['ammunition']==3,'shock':base['ammunition']==8,'para':base['id']==71,'em':base['id']==7}
  if ranged:
   rec['bands']=sorted([(int(x['max']/2.5),int(x['mod'])) for x in base['distance'].values() if x])
   rec['key']=keys[base['id']]
   weapons[rec['key']]={'name':rec['name'].removeprefix('AP '),'b':rec['b'],'ps':int(base['damage']),'bands':rec['bands']}
  return rec
 for slot,(uid,oid) in enumerate(rosters[side]):
  u=next(u for u in data['units'] if u['id']==uid)
  g=next(g for g in u['profileGroups'] if g['id']==1)
  p,=g['profiles']
  o=next(o for o in g['options'] if o['id']==oid)
  assert not o['disabled'] and o['minis']==1 and not any(x.get(k) for x in [p,o] for k in ['includes','peripheral'])
  assert p['s']==2 and p['ava']>=1
  d={k:p[k] for k in ['bs','cc','ph','wip','arm','bts','s','w','str','ava']}
  d.update(factionId=faction,unitId=uid,groupId=g['id'],optionId=oid,unitName=u['name'],roman=o['name'].strip(),name=cn[side][slot],points=o['points'],swc=float(o['swc']),type=filters['type'][p['type']],mov=p['move'],orders=o['orders'],characteristics=[filters['chars'][n] for n in dict.fromkeys(p['chars']+o['chars'])])
  for k in ['weapons','skills','equip']:d[k]=[term(k,v) for v in p[k]+o[k]]
  d['primary']=info(next(w for w in d['weapons'] if w['id'] in keys),True)
  d['ccw']=info(next(w for w in d['weapons'] if w['name'].endswith('CC Weapon')),False)
  units.append(d)
 assert len({u['unitId'] for u in units})==10
 assert sum(u['points'] for u in units)==300 and sum(u['swc'] for u in units)<=6
 assert sum(s['name']=='Lieutenant' for u in units for s in u['skills'])==1
 assert all('REGULAR' in [o['type'] for o in u['orders']] for u in units)
 teams.append(dict(name=['玉京','泛大洋 · 骑士团'][side],factionId=faction,source='https://api.corvusbelli.com/army/units/en/'+str(faction),version=data['version'],units=units))
 print(faction,data['version'],sum(u['points'] for u in units),sum(u['swc'] for u in units))
assert teams[0]['version']==teams[1]['version']
out=dict(version=data['version'],metadataSource='https://api.corvusbelli.com/army/infinity/en/metadata',sha256={str(k):hashlib.sha256((source/(str(k)+'.json')).read_bytes()).hexdigest() for k in [201,103,'metadata']},teams=teams,weapons=weapons,martialArts=meta['martialArts'][:3])
Path('army-data.json').write_text(json.dumps(out,indent=2,ensure_ascii=False)+'\n')
