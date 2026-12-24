"""After node export-squad.cjs --pair, run in Blender 5 with --background --python."""
import bpy
from pathlib import Path

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'MILLIMETERS'
scene.render.fps = 30
for i, code in enumerate(['B03','R01']):
    parent = bpy.data.collections.new(code + ('   /   战士' if i==0 else '   /   医院骑士'))
    scene.collection.children.link(parent)
    existing = set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(root/'node_modules'/'.cache'/'editor-rigs'/(code+'.glb')),merge_vertices=True)
    new = set(scene.objects)-existing
    meshes=[o for o in new if o.type=='MESH']
    assert len(meshes)==7, len(meshes)
    for o in new:
        for col in list(o.users_collection):
            col.objects.unlink(o)
        parent.objects.link(o)
    for o in meshes:
        o.name=o.parent.name+'_Surface'
        o.data.name=o.name
        assert len(o.data.color_attributes)>=1
        for p in o.data.polygons:
            p.use_smooth = True
    for o in new:
        if o.type=='EMPTY':
            o.empty_display_type='PLAIN_AXES'
            o.empty_display_size=.0004/max(o.matrix_world.to_scale())
    bpy.ops.object.select_all(action='DESELECT')
    for o in new:
        o.select_set(True)
    bpy.context.view_layer.objects.active=bpy.data.objects[code]
    bpy.ops.export_scene.gltf(filepath=str(root/('v16-'+code+'.glb')),export_format='GLB',use_selection=True,
                              export_normals=True,export_vertex_color='ACTIVE',export_animations=False)
    bpy.data.objects[code].location.x=(2*i-1)*.017
bpy.ops.object.select_all(action='DESELECT')
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            s=a.spaces.active
            s.clip_start=.0001
            s.clip_end=10
            s.shading.type='SOLID'
            s.shading.color_type='VERTEX'
            s.shading.show_cavity=True
            s.shading.cavity_type='WORLD'
            s.overlay.show_extras=False
            s.overlay.show_floor=False
            s.region_3d.view_location=(0,0,.019)
            s.region_3d.view_distance=.081
            from mathutils import Vector
            s.region_3d.view_rotation=Vector((.24,-1,-.19)).to_track_quat('-Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'v16-pair.blend'),compress=True)

