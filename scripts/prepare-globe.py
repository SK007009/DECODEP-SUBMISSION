"""Build a compact global land mask from the existing Natural Earth country data."""
import json
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
data = json.loads((root / '.asset-work/countries.geojson').read_text(encoding='utf-8'))
width, height = 720, 360
mask = Image.new('1', (width, height))
draw = ImageDraw.Draw(mask)

def point(pair):
    return ((pair[0] + 180) * (width / 360), (90 - pair[1]) * (height / 180))

for feature in data['features']:
    geo = feature['geometry']
    polygons = [geo['coordinates']] if geo['type'] == 'Polygon' else geo['coordinates']
    for polygon in polygons:
        if not polygon:
            continue
        draw.polygon([point(p) for p in polygon[0]], fill=1)
        for ring in polygon[1:]:
            draw.polygon([point(p) for p in ring], fill=0)

rows = []
for y in range(height):
    intervals = []
    active = False
    for x in range(width):
        land = bool(mask.getpixel((x, y)))
        if land != active:
            intervals.append(x)
            active = land
    if active:
        intervals.append(width)
    rows.append(intervals)
(root / 'src/data/globe-land.json').write_text(json.dumps(rows, separators=(',', ':')), encoding='utf-8')
