"""Blender 5, background. Build two original field armor packs for the local demo."""
import bpy, json
from pathlib import Path
from math import radians
root=Path(__file__).resolve().parent.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
palette={'shell':(0.75,.24,.04),'trim':(.91,.68,.33),'ink':(.017,.036,.045),'alloy':(.34,.46,.54),'signal':(.11,.92,.76)}
mats={}
for name,rgb in palette.items():
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*rgb,1)
    mats[name]=m
out={}
def plate(name,poly,z,h,bevel,material,offset):
    # Faces lie in local XY, facing outwards on +Z. Keep bevels as modifiers
    # in the editable file and bake them only for the browser.
    n=len(poly)
    vertices=[(x,y,level) for level in (z,z+h) for x,y in poly]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces);mesh.update()
    obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
    obj.location=offset;obj.data.materials.append(mats[material])
    mod=obj.modifiers.new('Machined edges','BEVEL')
    mod.width=bevel;mod.segments=2
    return obj
for kit in ['harbor','coast']:
    for part in ['shoulder','knee']:
        origin=(.42*(kit=='coast'),-.38*(part=='knee'),0)
        label=kit+'-'+part
        objs=[]
        def add(m,pts,z,h,b=.002):
            objs.append(plate(label+'-'+m,pts,z,h,b,m,origin))
        def shape(scale,dy=0):
            base=[(-.083,-.052),(-.045,-.102),(.048,-.088),(.09,-.035),(.082,.074),(.035,.113),(-.064,.099),(-.094,.057)]
            if kit=='coast':
                base=[(-.093,.053),(-.081,-.038),(-.036,-.092),(0,-.122),(.061,-.071),(.098,.017),(.085,.081),(0,.112),(-.072,.092)]
            return [(x*scale,y*scale+dy) for x,y in base]
        add('ink',shape(1.04),-.023,.043,.007)
        add('trim',shape(.98),.017,.013,.003)
        add('shell',shape(.9,.003),.028,.015,.004)
        if kit=='harbor':
            for j in range(2):
                y=.012-j*.043
                add('ink' if j else 'trim',[(-.064,y+.012),(.0,y-.018),(.057,y+.006),(.057,y+.024),(0,y+.001),(-.064,y+.032)],.043,.005,.001)
        else:
            add('ink',[(-.039,.048),(0,-.078),(.039,.048),(0,.072)],.042,.005)
            add('trim',[(-.021,.042),(0,-.045),(.021,.042),(0,.055)],.047,.006)
        for k in (-1,1):
            x=k*.051
            add('alloy',[(x-.006,.055),(x+.006,.055),(x+.006,.067),(x-.006,.067)],.042,.006,.001)
        add('signal',[(-.024,.067),(.024,.067),(.024,.076),(-.024,.076)],.044,.006,.001)
        if part=='shoulder':
            for k in range(3):
                y=.07-k*.029
                add('ink',[(.063,y-.025),(.116,y-.016),(.119,y+.006),(.061,y-.004)],-.022,.043,.004)
        dg=bpy.context.evaluated_depsgraph_get()
        out[label]=[]
        for o in objs:
            e=o.evaluated_get(dg)
            mesh=e.to_mesh();mesh.calc_loop_triangles()
            out[label].append([o.data.materials[0].name,[round(v,5) for p in mesh.vertices for v in p.co],[i for t in mesh.loop_triangles for i in t.vertices]])
            e.to_mesh_clear()
(root/'v16-plates.json').write_text(json.dumps(out,separators=(',',':')))
bpy.ops.wm.save_as_mainfile(filepath=str(root/'v16-armor.blend'),compress=True)
print('Blender assemblies',[(k,len(v)) for k,v in out.items()])
