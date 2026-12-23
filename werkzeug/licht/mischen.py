"""Entrauscht die gerechneten Karten, mischt Tag/Abend/Nacht und legt sie in vh/licht ab: python3 mischen.py <Arbeitsordner> <vh/licht> [zone,…]"""
import sys, json, os, glob, time, numpy as np, cv2
from PIL import Image
MIX = {'tag': (('S', (1.25, 1.3, 1.36)), ('D', (1.75, 1.7, 1.6)), ('L', (.47, .53, .64))), 'abend': (('L', (.78,) * 3), ('S', (.46, .41, .54))), 'nacht': (('L', (.68,) * 3), ('S', (.035, .05, .1)))}
# Räume ohne oder mit wenig Fenstern: Lampen je Tageszeit stärker, sonst wirken sie tagsüber wie abgeschaltet
LAMPE = {'scout': {'tag': 6.5, 'abend': 4.6, 'nacht': 4.2}, 'kabine': {'tag': 1.5, 'abend': .62, 'nacht': .5}, 'lager': {'tag': 1.35}, 'kraft': {'tag': 1.05}, 'eg': {'tag': .85}, 'buero': {'tag': 1.0}, 'trainer': {'tag': .9}, 'og1': {'tag': .8}, 'og2': {'tag': .95}}
HIMMEL = {'buero': 2.1, 'trainer': 1.9, 'kraft': 2.1, 'lager': 1.9, 'og2': 1.45, 'og1': 1.4, 'eg': 1.0, 'foyer': .9, 'turm': .85}   # Fensterlicht am Tag in tiefen Räumen stärker
SONNE = {'turm': .62, 'og1': .68, 'og2': .68, 'eg': .85, 'foyer': .85}   # weiße Bänder außen sollen nicht überstrahlen
TAGTON = np.array((.93, 1.02, 1.2), np.float32)   # am Tag Lampen neutraler, sonst werden weiße Wände gelb
HMAX = 6.0   # hellster Wert, der höchstens in der Karte steht; je Zone wird der Bereich so eng wie möglich gewählt, das gibt feinere Abstufungen im Dunkeln
def entrauschen(a):
    rgb = np.ascontiguousarray(a[..., :3].astype(np.float32))
    try:
        import pyoidn as o
        h, w = rgb.shape[:2]; d = o.Device(); d.commit(); f = o.Filter(d, 'RTLightmap'); f.set_int('maxMemoryMB', 900); out = np.zeros_like(rgb)
        f.set_image('color', rgb, o.OIDN_FORMAT_FLOAT3, w, h); f.set_image('output', out, o.OIDN_FORMAT_FLOAT3, w, h); f.commit(); f.execute(); return out
    except Exception as e: print('ohne OIDN:', str(e)[:200]); return cv2.bilateralFilter(rgb, 7, .15, 3)
if __name__ == '__main__':
    wo, ziel = sys.argv[1:3]; os.makedirs(ziel, exist_ok=True); namen = sys.argv[3].split(',') if len(sys.argv) > 3 else sorted({os.path.basename(p)[:-6] for p in glob.glob(wo + '/*_D.npy')})
    pf = ziel + '/plan.json'; plan = json.load(open(pf)) if os.path.exists(pf) else {'zonen': []}; hell = plan['hell'] = {k: v for k, v in plan.get('hell', {}).items() if isinstance(v, dict)}; plan['v'] = int(time.time()) % 10**7
    for z in namen:
        K = {q: entrauschen(np.load(f'{wo}/{z}_{q}.npy')) for q in 'LSD'}
        hell[z] = {}
        for t, teile in MIX.items():
            b = 0
            for q, f in teile:
                f = np.array(f, np.float32)
                if q == 'L' and t in LAMPE.get(z, {}): f = LAMPE[z][t] * (TAGTON if t == 'tag' else np.ones(3, np.float32))
                if t == 'tag' and q == 'S': f = f * HIMMEL.get(z, 1)
                if t == 'tag' and q == 'D': f = f * SONNE.get(z, 1)
                b = b + np.maximum(K[q], 0) * f
            if t == 'tag': g = b @ np.array((.3, .59, .11), np.float32); b = g[..., None] + (b - g[..., None]) * .66   # Weißabgleich: Holz und Rasen färben sonst Decken und Wände ein
            h = float(min(HMAX, max(.6, np.percentile(b.max(-1)[b.max(-1) > .004], 99.85)))); hell[z][t] = round(h, 3); b = np.sqrt(np.clip(b / h, 0, 1)); Image.fromarray(np.round(b * 255).astype(np.uint8)).save(f'{ziel}/{z}_{t}.webp', quality=94, method=6, use_sharp_yuv=True)
        open(f'{ziel}/{z}.bin', 'wb').write(open(f'{wo}/{z}.bin', 'rb').read()); plan['zonen'] = [x for x in plan['zonen'] if x['name'] != z] + [{'name': z, 'teile': json.load(open(f'{wo}/{z}.json'))}]; print(z, {t: os.path.getsize(f'{ziel}/{z}_{t}.webp') // 1024 for t in MIX}, 'KB', 'uv', os.path.getsize(f'{ziel}/{z}.bin') // 1024)
    json.dump(plan, open(pf, 'w'), separators=(',', ':'))
