"""Encode the actual game frames captured by node interaction-qa.cjs --clip."""
import bpy
from pathlib import Path
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
seq=s.sequence_editor_create()
folder=root/'node_modules'/'.cache'/'dodge'
frames=[folder/f'{i:03}.png' for i in range(62)]
assert all(p.exists() for p in frames)
strip=seq.strips.new_image('Battle replay',str(frames[0]),1,1)
for frame in frames[1:]:
    strip.elements.append(frame.name)
s.frame_start=1;s.frame_end=len(frames)
s.render.fps=30;s.render.resolution_x=1280;s.render.resolution_y=720
s.render.resolution_percentage=100
s.render.use_sequencer=True
s.view_settings.view_transform='Standard'
s.render.filepath=str(root/'v16-dodge.mp4')
if hasattr(s.render.image_settings,'media_type'):
    s.render.image_settings.media_type='VIDEO'
s.render.image_settings.file_format='FFMPEG'
s.render.ffmpeg.format='MPEG4';s.render.ffmpeg.codec='H264'
s.render.ffmpeg.constant_rate_factor='HIGH'
bpy.ops.render.render(animation=True)

