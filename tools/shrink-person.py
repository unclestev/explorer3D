"""Smaller person files with nothing lost: the hair / lash picture inside each .glb (a big PNG) is stored as lossless WebP instead.
Every pixel is checked to be identical, and every other byte of the model is kept as it is. Needs Pillow and numpy.
  python tools/shrink-person.py models/person/male-adult-06.glb models/person/female-adult-01.glb
Bump the ?v= in js/enh/people.js afterwards."""
import io, json, struct, sys
import numpy as np
from PIL import Image

def shrink(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o = 28 + n
    parts = [b[o + v.get('byteOffset', 0):][:v['byteLength']] for v in j['bufferViews']]
    for im in j['images']:
        if im['mimeType'] != 'image/png': continue
        k = im['bufferView']; src = Image.open(io.BytesIO(parts[k])); z = io.BytesIO()
        src.save(z, 'WEBP', lossless=True, quality=100, method=6, exact=True); new = z.getvalue()
        assert np.array_equal(np.array(src), np.array(Image.open(io.BytesIO(new)).convert(src.mode))), 'pixels changed'
        if len(new) < len(parts[k]): parts[k] = new; im['mimeType'] = 'image/webp'
    out = b''
    for v, p in zip(j['bufferViews'], parts):
        out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(p); out += p
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out)
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    r = struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(out)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(out), 0x004E4942) + out
    if len(r) < len(b): open(path, 'wb').write(r)
    print(path, len(b), '->', min(len(r), len(b)))

for p in sys.argv[1:]: shrink(p)
