"""Package the offline game and the inputs necessary to reproduce the build."""
import argparse
import hashlib
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--offline-test', action='store_true')
args = parser.parse_args()
files = set()
for pattern in ['index.html','army17.gz','v20-*.png','v20-*.glb','v20-*.blend','v20-hac.json','*.command','*.js','*.mjs','*.cjs','*.md','shell.html','*.css','v16-*.blend','v16-*.glb','v16-plates.json','faq-sim/**/*','LICENSES.txt','package.json','package-lock.json','army-data.json','tools/*','rules2d/*','tests2d/*','v11-glb/*.glb','双方兵表-v0.11.csv']:
    for f in root.glob(pattern):
        if f.is_file() and not f.name.startswith('.') and f.suffix not in ['.bak','.log','.pyc']:
            files.add(f)
assert len([f for f in files if f.suffix=='.glb']) == 23
archive = root/'infi-sim-3d-v0.20.0.zip'
with TemporaryDirectory(prefix='infi-release-') as tmp:
    candidate = Path(tmp)/archive.name
    with ZipFile(candidate,'w',compression=ZIP_DEFLATED,compresslevel=6) as z:
        for path in sorted(files):
            z.write(path,path.relative_to(root))
    with ZipFile(candidate) as z:
        assert z.testzip() is None
        assert {'index.html','build.mjs','entry17.js','v20-hac.json','v20-HacTao.glb','v20-HacTao.blend','v20-HacTao.png','v16-armor.blend','v16-pair.blend','army17.gz','faq-sim/app.js','rules2d/engine.js','tests2d/extra-actions.test.mjs','LICENSES.txt'} <= set(z.namelist())
        out = Path(z.extract('index.html',path=Path(tmp)/'offline'))
        assert out.read_bytes()==(root/'index.html').read_bytes()
        print('Offline HTML',hashlib.sha256(out.read_bytes()).hexdigest(),flush=True)
    if args.offline_test:
        subprocess.run(['node','tools/offline-check.cjs',str(out)],cwd=root,check=True,timeout=180)
    from shutil import move
    move(str(candidate),str(archive))
    print(archive.name,len(files),'files',archive.stat().st_size,'bytes')
