"""East Dock | custom game-scale HMG armour. Run with Blender --background --factory-startup."""
import bpy, json, math, sys, os
from mathutils import Vector, Quaternion
from math import pi, cos, sin
from pathlib import Path
out=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name='01  |  Dock patrol   •   heavy gunner'
mats={}
def mat(key,hex,metal,rough,emit=0):
 m=bpy.data.materials.new(key)
 m.use_nodes=True
 rgb=[(int(hex[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
 p=m.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',rgb),('Metallic',metal),('Roughness',rough),('Emission Color',rgb),('Emission Strength',emit)]:p.inputs[k].default_value=v
 m.diffuse_color=rgb
 m['color']=int(hex,16)
 mats[key]=m
 return key
ink=mat('Graphite','1c222b',.34,.51)
plate=mat('Gunmetal ceramic','38404c',.56,.34)
edge=mat('Cobalt steel','657380',.73,.31)
seal=mat('Carbon flex','0d131b',.09,.6)
copper=mat('Saffron enamel','fa791b',.34,.31)
white=mat('Ivory shell','ede0c7',.19,.31)
aqua=mat('Optics','38ffe5',.17,.22,3.1)
tendon=mat('Braid','4c9e98',.4,.35)
gold=mat('Brass','dca55a',.68,.4)
parts={}
pivot={}
def bone(k,pt=(0,0,0),parent=None):
 global active
 active=k
 ob=bpy.data.objects.new(k,None)
 sc.collection.objects.link(ob);ob.empty_display_size=2
 ob.parent=parts.get(parent);ob.location=Vector(pt)-Vector(pivot.get(parent,(0,0,0)))
 parts[k]=ob;pivot[k]=pt
def solid(k,c,vs,fs,b=.5):
 mesh=bpy.data.meshes.new(k)
 mesh.from_pydata(vs,[],fs);mesh.update()
 ob=bpy.data.objects.new(k,mesh)
 sc.collection.objects.link(ob)
 ob.parent=parts[active];ob.location=-Vector(pivot[active])
 mesh.materials.append(mats[c])
 if b:
  mod=ob.modifiers.new('Rim','BEVEL');mod.width=b;mod.segments=1;mod.harden_normals=True
 return ob
def band(k,c,rings,b=.49,n=8,rot=0):
 vs=[];fs=[]
 for j,(x,y,z,w,d) in enumerate(rings):
  for i in range(n):
   a=2*pi*(i+.5)/n+rot
   vs.append((x+cos(a)*w/(2*cos(pi/n)),y+sin(a)*d/(2*cos(pi/n)),z))
   if j:
    p=(j-1)*n+i;q=(j-1)*n+(i+1)%n
    fs.append((p,q,q+n,p+n))
 fs.extend([tuple(range(n-1,-1,-1)),tuple(range(len(vs)-n,len(vs)))])
 return solid(k,c,vs,fs,b)
def box(k,c,p,d,b=.45,rot=None):
 vs=[]
 for a in range(8):
  v=Vector([d[j]*(.5 if a&(1<<j) else -.5) for j in range(3)])
  if rot is not None:v=rot@v
  vs.append(Vector(p)+v)
 return solid(k,c,vs,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(1,3,7,5),(0,4,6,2)],b)
def rod(k,c,p,q,r,R=None,n=10,b=.21):
 a=Vector(p);d=Vector(q)-a
 rot=d.to_track_quat('Z','Y')
 ob=band(k,c,[(0,0,0,2*r,2*r),(0,0,d.length,2*(R if R is not None else r),2*(R if R is not None else r))],b,n)
 for v in ob.data.vertices:v.co=a+rot@v.co
 return ob
def brace(k,c,p,q,w,d,b=.45):
 v=Vector(q)-Vector(p)
 return box(k,c,Vector(p)+v*.5,(w,d,v.length),b,v.to_track_quat('Z','Y'))
def patch(k,c,points,deep=1,b=.18):
 # front (-Y) surface, with arbitrary winding
 vs=list(points);n=len(vs)
 if (Vector(vs[1])-Vector(vs[0])).cross(Vector(vs[2])-Vector(vs[1])).y>0:vs.reverse()
 vs+= [(x,y+deep,z) for x,y,z in vs]
 fs=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]
 for i in range(n):
  j=(i+1)%n;fs.append((j,i,n+i,n+j))
 return solid(k,c,vs,fs,b)
bone('Chest')
band('Spinal sleeve',seal,[(0,1,67,22,17),(0,1,82,20,15),(0,0,105,32,21),(0,0,115,31,20)])
band('Hip socket',ink,[(0,2,66,23,16),(0,2,73,30,21),(0,1,78,26,17)],.9)
for i in range(4):
 z=73+i*5.25
 band('Overlapping abdominal lamellae',plate if i%2==0 else ink,[(0,-1,z,17+i*1.8,17),(0,-.4,z+4.4,23+i*1.9,19),(0,0,z+5,21+i*1.9,18)])
 box('Floating buckle',edge if not i else ink,(0,-10.6,z+2.8),(8+i,2.2,3.9),.64)
band('Breastplate',plate,[(0,0,92,23,21),(0,-1,102,37,25),(0,0,110,40,26),(0,.2,117,28,18)],1)
band('Raised gorget',ink,[(0,0,114,22,20),(0,0,120,29,24),(0,.5,121,26,23)])
rod('Neck',tendon,(0,0,118),(0,-1,127),8)
for j in range(4):rod('Neck rib',seal,(0,0,119+j*1.6),(0,0,119.5+j*1.6),8.3,b=.09)
for s in [-1,1]:
 def face(k,c,points,d=1,b=.18):return patch(k,c,[(x*s,y,z) for x,y,z in points],d,b)
 for z in [79,85,91]:
  rod('Synthetic muscle',tendon,(s*9,-4,z-2),(s*14,5,z+5),2)
  for j in range(3):rod('Suture',seal,(s*(10+j),-2+j*1.6,z+j*1.3),(s*(10.2+j),-1.7+j*1.6,z+.3+j*1.3),2.15,b=.04)
 face('Heart shell',ink,[(.4,-14,106),(10,-13.6,114),(18,-10,111),(17,-11,102),(5,-14.4,98),(.4,-14.4,100)],5,.68)
 face('Chest chevron',copper,[(.2,-14.8,100),(6,-14.8,100),(16,-11.7,107),(16,-11.7,110),(5,-15,103),(.2,-15,103)])
 for z in [108,111,114]:rod('Diagnostic lamp',aqua,(s*(z-103),-14.4,z),(s*(z-102),-14.4,z+.6),.37,b=.06)
 brace('Collar rail',edge,(s*13,-6,116),(s*14,9,119),4,3)
 # backpack
 brace('Vector cowling',ink,(s*9,13,92),(s*14,13,121),10,11,.97)
 brace('Heat sink',plate,(s*14,14,106),(s*17,12,123),6,9,.8)
 for j in range(5):box('Exhaust vane',edge,(s*13,19,106+j*2),(6,2,1.1),.2)
 for z in [113,117]:box('Enamel band',copper,(s*14,17,z),(9,4,2),.42)
 rod('Return pipe',tendon,(s*6,10,80),(s*10,15,100),1.9)
 for j in range(8):rod('Ferrule',ink,(s*(6+j*.5),10+j*.625,80+j*2.5),(s*(6.27+j*.5),10.34+j*.625,81.35+j*2.5),2.2,b=.12)
band('Dorsal shield',plate,[(0,12,85,8,10),(0,15,111,23,14),(0,13,119,16,10)],.95)
for j in range(7):
 box('Spine',ink,(0,18+j*.6,90+j*3.7),(7+j,3,3.2))
 box('Signal',copper if j<5 else aqua,(0,19.7+j*.6,90+j*3.7),(3.1,1.3,2),.22)
# Ivory split mask
bone('Head',(0,0,120),'Chest')
band('Helm core',ink,[(0,-3,121.6,9,12),(0,-2,126,15.4,18),(0,-1,136,17,20),(0,0,142.6,13,14)],.48,10)
band('Crown',white,[(0,-2,132.9,17.8,20),(0,-1,138,17.9,21),(0,.3,142.8,14.2,17.5),(0,1,144.2,9.5,13)],.4)
for s in [-1,1]:
 face('Brow',white,[(.1,-13.4,130),(3,-13.3,132),(8.65,-9.4,135.6),(7,-10,139),(.1,-12.8,140)],2,.21)
 face('Temple stripe',copper,[(1.9,-13.4,134.6),(3.3,-13.05,134.85),(6.15,-10.94,139.1),(4.9,-11.61,139.32)],2.5,.06)
 face('Temple stripe',copper,[(4.9,-11.61,139.32),(6.15,-10.94,139.1),(7,-6.15,141.3),(5.7,-6.8,142.6)],2.5,.08)
 face('Brow rail',ink,[(1,-13.7,131.5),(2,-13.52,132.4),(8.2,-9.94,135.3),(8.1,-9.94,134.1)],1.15,.08)
 for i in range(3):
  x=s*(4.15+i*1.16)
  brace('Mask louvre',seal,(x,-12.46+i*.37,126.8+i*.41),(x+s*.55,-12.1+i*.37,128.4+i*.42),.57,.98,.11)
 rod('Temple rivet',gold,(s*7,-9,130.9),(s*7,-11.4,130.9),.35,n=6,b=.04)
 face('Eye recess',seal,[(1,-12.9,129),(2,-13.15,131.9),(8.6,-9.35,135),(8.3,-9.45,131)],2,.11)
 face('Emerald visor',aqua,[(1.85,-13.38,130.4),(2.1,-13.43,131.42),(7.62,-10.35,133.86),(6.8,-10.85,132.2)],.65,.04)
 face('Cheek blade',edge,[(2.2,-12,125.9),(2.7,-12.6,129.1),(8.6,-8.7,131.2),(7.3,-8.8,125.8),(4,-10,122)],3,.33)
 rod('Audio ring',plate,(s*7,-1,130),(s*9.7,-1,130),4.5,n=8)
 rod('Audio disk',edge,(s*9.5,-1,130),(s*10,-1,130),3,n=8)
 rod('Audio inlay',seal,(s*10,-1,130),(s*10.4,-1,130),1.6,n=8)
 brace('Crown flange',ink,(s*6,1,142),(s*7,10,144),2.7,3.1)
patch('Jaw',ink,[(0,-14,121),(4,-12.9,125),(3,-13.7,129),(0,-14.4,130),(-3,-13.7,129),(-4,-12.9,125)],4,.34)
for j in [-1,0,1]:box('Respirator',edge,(1.2*j,-14.3,126),(0.58,.77,4-abs(j)),.16)
brace('Crest',copper,(0,-13.5,133.1),(0,-12.8,138.9),1.88,.87)
brace('Crest',copper,(0,-12.75,138.8),(0,-6,143.87),2.1,1.2)
brace('Nose',edge,(0,-14.2,127.5),(0,-13.25,132.5),1.8,1.2)
brace('Crest',copper,(0,-7,144),(0,6,144.5),2.2,1)
for s in [-1,1]:
 hip=(s*9,1,71);knee=(s*12,-4-s*7,40);ankle=(s*16,1-s*9,10)
 bone('Thigh'+str(s),hip)
 x,y,_=knee
 rod('Femur flex',seal,hip,knee,7,5.8)
 band('Thigh cuisse',plate,[(x,y+1,46,13,13),(x,y+1,53,16,16),(s*10,1,66,17,19),(s*10,2,69,13,15)],.85)
 brace('Abductor',ink,(x+5*s,y,48),(s*18,1,70),6,9)
 brace('Inlay',copper,(x+5*s,y-4,50),(s*17, -4,66),2.5,2)
 band('Rank band',copper,[(x,y+1,50,16,16),(x,y+1,53.7,16.6,16.6)],.23)
 brace('Socket cover',ink,(x,y-6.9,54),(s*10,-8.6,66),6,2)
 rod('Knee',seal,(x-7,y,40),(x+7,y,40),5.8)
 bone('Shin'+str(s),knee,'Thigh'+str(s))
 a,t,_=ankle
 band('Greave',plate,[(a,t,11,11,11),(a,t,16,14,16),(x,y+3,31,16,19),(x,y+1,36,13,14)],.75)
 brace('Shin keel',ink,(a,t-6,14),(x,y-7,36),8,4,.65)
 brace('Tibia overlap',plate,(a,t-8,16),(x,y-8.5,30),9,3,.88)
 brace('Central ridge',edge,(a,t-9.25,16),(x,y-10,29.6),1.45,1.3,.26)
 brace('Outside spur',ink,(a+4*s,t-6,15),(x+6*s,y-4,32),3,3,.43)
 for j in range(3):
  box('Greave grille',seal,(x*.8+a*.2,y-10+j*.12,29-j*1.4),(6.2,.7,.77),.14)
 rod('Axle cap',edge,(x+s*5,y,40),(x+s*7.4,y,40),3.65,n=8)
 rod('Knee cam',ink,(x+s*7.4,y,40),(x+s*7.85,y,40),2.5,n=8)
 rod('Axle hub',gold,(x+s*7.85,y,40),(x+s*8.1,y,40),.76,n=6,b=.09)
 brace('Piston',edge,(a+s*4,t+4,14),(x+s*6,y+8,31),3,3)
 band('Patella',ink,[(x,y-6,32,7,6),(x,y-7,39,13,8),(x,y-6,45,12,8),(x,y-6,47,8,6)])
 patch('Knee flash',copper,[(x-3.7,y-11,38),(x+3.7,y-11,38),(x+4,y-10,44),(x-4,y-10,44)],2)
 box('Knee ridge',plate,(x,y-11,42),(5,1.4,5),.3)
 box('Knee light',aqua,(x,y-10.7,45),(4,.4,.55),.12)
 bone('Boot'+str(s),ankle,'Shin'+str(s))
 band('Sole',seal,[(a,t-4,0,14,24),(a,t-4,3,15,25),(a,t-4,4,14,24)],.38)
 band('Toe',ink,[(a,t-4,3.5,14,24),(a,t-5,7,14,22),(a,t,12,12,14)],.53)
 for i in range(3):box('Toe cap',plate,(a+(i-1)*4,t-14,5),(3.6,5,5),.73)
 band('Ankle lock',copper,[(a,t,9,13,16),(a,t,11.6,15,15)],.32)
 band('Ankle guard',plate,[(a,t,11,15.5,16),(a,t,15,16,15)])
 for j in [0,1]:rod('Achilles line',tendon,(a+s*7,t-9,4+j*2),(a+s*6,t+5,5+j*1.8),.77)
# Gun axis is slightly lowered, forward and across the chest
O=Vector((-9,-20,97));axis=Vector((.75,-.65,-.14)).normalized()
Q=axis.to_track_quat('X','Z')
def gun(x,y=0,z=0):return O+Q@Vector((x,y,z))
def gbox(k,c,x,y,z,w,d,h,b=.4):box(k,c,gun(x,y,z),(w,d,h),b,Q)
bone('HMG',O,'Chest')
gbox('Stock',ink,-10,0,1,18,5,8,.85)
gbox('Recoil pad',edge,-19,0,1,2,6,10,.52)
gbox('Receiver',plate,4,0,1,25,7,10,.85)
gbox('Upper',ink,9,0,5,33,6,4,.54)
gbox('Mag well',edge,8,0,-4,10,5,3)
gbox('Magazine',ink,8,0,-10,9,4.5,10)
for j in range(4):gbox('Mag rib',edge,8,0,-7-2*j,9.2,4.8,.74,.13)
gbox('Butt grip',seal,0,0,-6,4,4,10)
gbox('Forend',plate,26,0,1,22,6,8,.75)
for i in range(9):gbox('Top rail',edge,16+i*2.3,0,5.3,1.35,4,1.1,.16)
for s in [-1,1]:
 gbox('Bolt cover',edge,3,s*3.45,1,13,1,4)
 gbox('Bolt',seal,4,s*4,1.3,9,.45,1.9,.12)
 gbox('ID plate',copper,13,s*3.7,1,3.5,.7,5,.16)
 for j in range(6):gbox('Vent',seal,21+j*2.5,s*3,2,1.4,.7,3,.21)
for x1,x2,r,c in [(34,46,2,ink),(38,42,2.6,edge),(44,51,3,plate),(46,48,3.1,copper),(50,52,2.25,seal),(51.8,52.1,1,ink)]:
 rod('Barrel',c,gun(x1,0,1),gun(x2,0,1),r)
gbox('Optic base',ink,2,0,8,11,4,3)
rod('Combat optic',plate,gun(-3,0,10),gun(9,0,10),2.6)
rod('Lens',aqua,gun(9,0,10),gun(9.25,0,10),1.9)
for j in range(3):
 gbox('Index',gold,12+j,-4.21,2,.45,.45,2.6,.09)
for j in [-1,1]:
 for i in [-6,10,17]:
  rod('Pivot pin',seal,gun(i,j*3,0),gun(i,j*3.85,0),.83,n=8)
  rod('Pivot inset',edge,gun(i,j*3.87,0),gun(i,j*4.02,0),.48,n=6,b=.05)
gbox('Bipod rail',ink,31,0,-3.6,10,4,1)
muzzle=gun(52,0,1)
for s in [-1,1]:
 shoulder=Vector((s*21,0,109))
 elbow=Vector((s*28,-11 if s<0 else -14,86))
 hand=gun(0 if s<0 else 22,0,-6 if s<0 else -4)
 bone('Arm'+str(s),shoulder,'Chest')
 rod('Tricep',seal,shoulder,elbow,6.5,5)
 rod('Bicep',plate,shoulder.lerp(elbow,.29),shoulder.lerp(elbow,.78),7.4,6.5)
 band('Pauldron',ink,[(24*s,-3,100,13,17),(23*s,-1,110,17,20),(22*s,0,116,14,18),(21*s,0,119,8,10)],.83)
 band('Pauldron line',copper,[(24*s,-3,101,13.8,18),(23*s,-1.9,105,15.7,19.1)],.26)
 band('Pauldron carapace',plate,[(23*s,-1.8,105,16,19.3),(23*s,-1,110,17.6,20.6),(22*s,0,117,14,17),(21*s,0,119.6,8,9)],.59)
 for j in [-1,1]:
  x=23*s+j*3
  rod('Shoulder lock',ink,(x,-9,106.9),(x,-11.27,106.9),.77,n=8)
  rod('Fastener',gold,(x,-11,106.9),(x,-11.49,106.9),.33,n=6,b=.05)
 for j in range(3):
  box('Shoulder slash',ink,(s*31.25,-1.25,108+j*1.6),(1.33,5,.89),.15)
 for i in range(2):box('IFF',aqua,(23*s,-11.5,109+i*2.7),(3.1,1,.65),.1)
 bone('Elbow'+str(s),elbow,'Arm'+str(s))
 rod('Elbow',ink,(elbow.x-5,elbow.y,86),(elbow.x+5,elbow.y,86),5.6)
 rod('Gauntlet',plate,elbow,hand,7,4.2,n=8)
 rod('Gauntlet trim',copper,elbow.lerp(hand,.39),elbow.lerp(hand,.55),6.6,6.15,n=8)
 rod('Vambrace flange',ink,elbow.lerp(hand,.19),elbow.lerp(hand,.29),7.1,6.95,n=8)
 rod('Vambrace ridge',edge,elbow.lerp(hand,.17),elbow.lerp(hand,.202),7.2,7.15,n=8,b=.1)
 for j in [-1,0,1]:
  h=elbow.lerp(hand,.325)+Vector((s*3,-4.9,j*1.44))
  rod('Gauntlet lamp',aqua,h,h+Vector((0,-1,0)),.36,n=6,b=.04)
 rod('Wrist',seal,elbow.lerp(hand,.74),hand,5.15,4.2)
 box('Glove',ink,hand,(7,7,6),.87,Q)
 for i in range(4):
  h=hand+Q@Vector((-2.5+i*1.7,-3.1,0))
  rod('Digit',edge,h,h+Vector((0,0,3.6)),.85,n=6,b=.12)
  box('Knuckle',plate,h+Vector((0,-.85,1.54)),(1.61,.98,1.8),.16,Q)
  rod('Tip',ink,h+Vector((0,0,3.55)),h+Q@Vector((0,2.4,4.35)),.83,n=6,b=.09)
 rod('Thumb',edge,hand+Q@Vector((-2,2,0)),hand+Q@Vector((1,3,4)),1.6)

def xp(v):return [round(t,3) for t in (-v[0],v[2],v[1])]
pack={'muzzle':xp(muzzle),'geo':{},'pivot':{name:xp(p) for name,p in pivot.items()}}
deps=bpy.context.evaluated_depsgraph_get()
for ob in sc.objects:
 if ob.type!='MESH':continue
 ev=ob.evaluated_get(deps)
 me=ev.data;me.calc_loop_triangles()
 k=ob.parent.name
 if not k.startswith(('Shin','Thigh','Boot')):k='Chest'
 xyz,ix=pack['geo'].setdefault(k,{}).setdefault(str(me.materials[0]['color']),[[],[]])
 offset=len(xyz)//3
 for v in me.vertices:xyz+=xp(ev.matrix_world@v.co)
 for face in me.loop_triangles:ix+=[i+offset for i in face.vertices]
(out/'v20-hac.json').write_text(json.dumps(pack,separators=(',',':')))
print('triangles',sum(len(ix)//3 for p in pack['geo'].values() for xyz,ix in p.values()),flush=True)
sc.unit_settings.system='METRIC';sc.unit_settings.scale_length=.01
sc.render.engine='CYCLES';sc.cycles.samples=6;sc.cycles.use_denoising=True
sc.world=bpy.data.worlds.new('Slate')
sc.world.use_nodes=True
bg=sc.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.48,.54,.64,1);bg.inputs[1].default_value=.54
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
bpy.ops.object.select_all(action='SELECT')
# Export in glTF metres, keeping editable parts in centimetres in Blender.
top=[o for o in sc.objects if not o.parent]
for o in top:o.scale*=.01;o.location*=.01
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=str(out/'v20-HacTao.glb'),export_format='GLB',export_apply=True,export_animations=False)
for o in top:o.scale*=100;o.location*=100
bpy.context.view_layer.update()
bpy.ops.object.select_all(action='DESELECT')
def orient(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def light(loc,power,col,size):
 bpy.ops.object.light_add(type='AREA',location=loc)
 ob=bpy.context.object;ob.data.energy=power;ob.data.color=col;ob.data.shape='DISK';ob.data.size=size;orient(ob,(0,0,78))
light((-145,-195,249),1040000,(1,.88,.75),135)
light((155,-132,160),610000,(.7,.83,1),120)
light((50,103,205),1430000,(.7,.95,1),100)
bpy.ops.object.camera_add(location=(0,-520,73))
cam=sc.camera=bpy.context.object
cam.data.clip_end=2000;cam.data.type='ORTHO';cam.data.ortho_scale=165
orient(cam,(0,0,73))
sc.render.resolution_x=sc.render.resolution_y=1080;sc.render.resolution_percentage=100
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'v20-HacTao.blend'),compress=True)
# Render an orthographic contact sheet from shared geometry. No changes to the saved asset.
coll=bpy.data.collections.new('Gunner')
for ob in list(sc.objects):
 if ob.type not in ('MESH','EMPTY'):continue
 coll.objects.link(ob);sc.collection.objects.unlink(ob)
for i,(x,yaw) in enumerate([(-98,0),(0,pi/2),(98,pi)]):
 inst=bpy.data.objects.new('View '+str(i+1),None);sc.collection.objects.link(inst);inst.instance_type='COLLECTION';inst.instance_collection=coll
 inst.location.x=x;inst.rotation_euler.z=yaw
bpy.ops.mesh.primitive_plane_add(size=1500,location=(0,0,-.03))
bpy.context.object.data.materials.append(mats[mat('Paper','bbc6cf',0,.8)])
cam.data.ortho_scale=303
sc.render.resolution_x=2424;sc.render.resolution_y=1320
sc.render.filepath=str(out/'v20-HacTao.png')
bpy.ops.render.render(write_still=True)
