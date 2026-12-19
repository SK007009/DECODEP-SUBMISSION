"""Prepare bundled illustrative Earth and terrain imagery.

Requires Pillow and NumPy. Place NASA BlackMarble_2016_3km.jpg and Natural
Earth admin-0 countries and disputed-areas GeoJSON files in .asset-work.
Sources and credits are documented in README.md.
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ImageDraw

root = Path(__file__).resolve().parents[1]
work = root / '.asset-work'
assets = root / 'src/assets'
assets.mkdir(parents=True, exist_ok=True)
Image.MAX_IMAGE_PIXELS = 120_000_000
source = Image.open(work / 'black-marble.jpg').convert('RGB')
# Equirectangular source, 37.5 pixels per degree. Output uses 30 px/degree.
crop = source.crop((247 * 37.5, 51 * 37.5, 279 * 37.5, 85 * 37.5)).resize((960, 1020), Image.Resampling.LANCZOS)
rgb = np.asarray(crop).astype(float)
lum = rgb.max(axis=2)
# Warm the city lights while keeping the ocean and land deep blue.
lights = np.clip((lum - 22) / 150, 0, 1) ** .82
base = rgb * np.array([.56, .61, .72]) + np.array([2, 5, 10])
bloom = np.asarray(Image.fromarray((lights * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(2.2))).astype(float) / 255
night = np.clip(base + lights[..., None] * np.array([115, 71, 18]) +
                bloom[..., None] * np.array([95, 60, 16]), 0, 255).astype('uint8')
Image.fromarray(night).save(assets / 'india-night.webp', quality=92, method=6)
context = np.clip(base * .43, 0, 255).astype('uint8')
Image.fromarray(context).save(assets / 'india-context.webp', quality=86, method=6)
off = np.minimum(rgb, 24) * np.array([.42, .57, .73]) + np.array([3, 7, 12])
Image.fromarray(off.astype('uint8')).save(assets / 'india-off.webp', quality=85, method=6)

data = json.loads((work / 'countries.geojson').read_text(encoding='utf-8'))
disputed = json.loads((work / 'disputed.geojson').read_text(encoding='utf-8'))
def simplify(points, tolerance=.7):
    if len(points) < 4: return points
    a, b = np.array(points[0]), np.array(points[-1])
    p = np.array(points[1:-1])
    v = b-a
    t = np.clip(((p-a) @ v) / (v @ v or 1), 0, 1)
    distances = np.linalg.norm(p - (a + t[:, None]*v), axis=1)
    i = int(distances.argmax())
    if distances[i] <= tolerance: return [points[0], points[-1]]
    return simplify(points[:i+2], tolerance)[:-1] + simplify(points[i+1:], tolerance)
def ring_path(ring):
    pts = [((p[0]-67)*30, (39-p[1])*30) for p in ring]
    if len(pts) < 4: return ''
    # Split closed rings at the midpoint for stable simplification.
    mid = len(pts)//2
    pts = simplify(pts[:mid+1])[:-1] + simplify(pts[mid:])
    if len(pts) < 4: return ''
    return 'M' + 'L'.join(f'{x:.1f},{y:.1f}' for x,y in pts[:-1]) + 'Z'
features = [f for f in data['features'] if f['properties'].get('ADMIN') == 'India']
# Natural Earth's India-view attribution includes areas claimed by India.
features += [f for f in disputed['features'] if f['properties'].get('ADM0_A3_IN') == 'IND']
paths = []
for feature in features:
    geometry = feature['geometry']
    polys = [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']
    paths.extend(p for poly in polys for ring in poly if (p := ring_path(ring)))
(root / 'src/data/india-outline.json').write_text(json.dumps(paths, separators=(',', ':')), encoding='utf-8')

# Deterministic, stylized terrain for the synthetic city map.
rng = np.random.default_rng(42)
w, h = 1400, 700
height = np.zeros((h,w), dtype=float)
for size, amplitude in [(7, .52), (16, .25), (36, .13), (80, .065), (180, .025), (400, .01)]:
    small = Image.fromarray((rng.random((size, size))*255).astype('uint8'))
    height += np.asarray(small.resize((w,h), Image.Resampling.BICUBIC)).astype(float)/255*amplitude
height = (height-height.min())/(height.max()-height.min())
dy, dx = np.gradient(height)
shade = np.clip(1 + (dx-dy)*8, .65, 1.35)
low, high = np.array([36, 52, 46]), np.array([112, 107, 73])
terrain = (low + height[...,None]*(high-low))*shade[...,None]
# Thin elevation contours.
contour = np.abs((height*24 + .5) % 1 - .5) < .035
terrain[contour] *= .82
Image.fromarray(np.clip(terrain,0,255).astype('uint8')).save(assets / 'city-terrain.webp', quality=88, method=6)
print('Prepared', len(paths), 'outline paths and local imagery')
