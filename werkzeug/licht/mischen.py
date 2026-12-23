"""Entrauscht die gerechneten Karten, mischt Tag/Abend/Nacht und legt sie in vh/licht ab: python3 mischen.py <Arbeitsordner> <vh/licht> [zone,…]"""
import sys, json, os, glob, time, numpy as np, cv2
MIX = {'tag': (('S', (1.6, 1.65, 1.72)), ('D', (.85, .85, .85)), ('L', (.5,) * 3)), 'abend': (('L', (.78,) * 3), ('S', (.46, .41, .54))), 'nacht': (('L', (.68,) * 3), ('S', (.035, .05, .1)))}
# Räume ohne oder mit wenig Fenstern: Lampen je Tageszeit stärker, sonst wirken sie tagsüber wie abgeschaltet
LAMPE = {'scout': {'tag': 5.4, 'abend': 3.5, 'nacht': 3.2}, 'kabine': {'tag': 1.15}, 'lager': {'tag': 1.05}, 'kraft': {'tag': 1.05}, 'eg': {'tag': .85}, 'buero': {'tag': 1.0}}
HIMMEL = {'buero': 1.75, 'trainer': 1.5}   # Fensterlicht am Tag in tiefen Holzräumen stärker
HELL = {'tag': 6.0, 'abend': 5.0, 'nacht': 5.0}   # hellster Wert, der in der Karte steht
def entrauschen(a):
    rgb = np.ascontiguousarray(a[..., :3].astype(np.float32))
    try:
        import pyoidn as o
        h, w = rgb.shape[:2]; d = o.Device(); d.commit(); f = o.Filter(d, 'RTLightmap'); f.set_int('maxMemoryMB', 900); out = np.zeros_like(rgb)
        f.set_image('color', rgb, o.OIDN_FORMAT_FLOAT3, w, h); f.set_image('output', out, o.OIDN_FORMAT_FLOAT3, w, h); f.commit(); f.execute(); return out
    except Exception as e: print('ohne OIDN:', str(e)[:200]); return cv2.bilateralFilter(rgb, 7, .15, 3)
if __name__ == '__main__':
    wo, ziel = sys.argv[1:3]; os.makedirs(ziel, exist_ok=True); namen = sys.argv[3].split(',') if len(sys.argv) > 3 else sorted({os.path.basename(p)[:-6] for p in glob.glob(wo + '/*_D.npy')})
    pf = ziel + '/plan.json'; plan = json.load(open(pf)) if os.path.exists(pf) else {'zonen': []}; plan['hell'] = HELL; plan['v'] = int(time.time()) % 10**7
    for z in namen:
        K = {q: entrauschen(np.load(f'{wo}/{z}_{q}.npy')) for q in 'LSD'}
        for t, teile in MIX.items():
            b = sum(np.maximum(K[q], 0) * (HIMMEL.get(z, 1) if t == 'tag' and q in 'SD' else 1) * np.array((LAMPE.get(z, {}).get(t, f[0]),) * 3 if q == 'L' else f, np.float32) for q, f in teile); b = np.sqrt(np.clip(b / HELL[t], 0, 1)); cv2.imwrite(f'{ziel}/{z}_{t}.webp', np.round(b[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
        open(f'{ziel}/{z}.bin', 'wb').write(open(f'{wo}/{z}.bin', 'rb').read()); plan['zonen'] = [x for x in plan['zonen'] if x['name'] != z] + [{'name': z, 'teile': json.load(open(f'{wo}/{z}.json'))}]; print(z, {t: os.path.getsize(f'{ziel}/{z}_{t}.webp') // 1024 for t in MIX}, 'KB', 'uv', os.path.getsize(f'{ziel}/{z}.bin') // 1024)
    json.dump(plan, open(pf, 'w'), separators=(',', ':'))
