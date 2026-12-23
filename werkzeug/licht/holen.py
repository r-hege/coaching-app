"""Holt die Hausgeometrie aus der laufenden Seite (Testmodus) für die Lichtberechnung: python3 holen.py <Port> <Ziel.npz>"""
import asyncio, base64, sys, json, numpy as np
from playwright.async_api import async_playwright
JS = '''async () => { const L = await import('./vh/js/licht.js'), P = window.__vh.P, out = [], bufs = []; const nimm = a => { const f = new Float32Array(a); bufs.push(f); return f.length; };
 const weg = ['gang', 'baum', 'gelaende', 'stadion', 'zug', 'enten', 'tuerA', 'tuerB'], Q = {}; for (const n in P) if (!weg.includes(n)) Q[n] = P[n];
 for (const f of L.flaechen(Q)) { const g = f.m.geometry; out.push({ key: f.key, teil: f.teil, mat: f.m.userData.mat, art: 'flaeche', n: g.attributes.position.count }); nimm(g.attributes.position.array); nimm(g.attributes.normal.array); nimm(g.attributes.color.array); }
 for (const n in Q) Q[n].g.children.forEach(m => { const k = m.userData.mat || ''; if (k.startsWith('glow')) { const g = m.geometry; out.push({ key: n, teil: n, mat: k, art: 'licht', n: g.attributes.position.count }); nimm(g.attributes.position.array); nimm(g.attributes.normal.array); nimm(g.attributes.color.array); } });
 let len = 0; bufs.forEach(b => len += b.length); const all = new Float32Array(len); let o = 0; bufs.forEach(b => { all.set(b, o); o += b.length; }); window.__blob = new Uint8Array(all.buffer); return { out, bytes: window.__blob.length }; }'''
async def main(port, ziel):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width': 640, 'height': 360}); pg.on('pageerror', lambda e: print('ERR', str(e)[:300]))
        await pg.route('**/*supabase*', lambda r: r.abort()); await pg.add_init_script("window.__test=1;window.__tod='tag';window.__ohneKarten=1;")
        await pg.goto(f'http://127.0.0.1:{port}/vereinsheim.html'); await pg.wait_for_function('window.__bereit===true', timeout=280000)
        r = await pg.evaluate(JS); d = bytearray()
        for i in range(0, r['bytes'], 6_000_000):
            d += base64.b64decode(await pg.evaluate('([a,b])=>{const u=window.__blob.subarray(a,b);let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)}', [i, min(i + 6_000_000, r['bytes'])]))
        await b.close(); np.savez(ziel, d=np.frombuffer(bytes(d), np.float32), m=json.dumps(r['out'])); print(len(r['out']), 'Teile,', sum(x['n'] for x in r['out']) // 3, 'Dreiecke')
asyncio.run(main(sys.argv[1], sys.argv[2]))
