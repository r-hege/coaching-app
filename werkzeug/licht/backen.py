"""Rechnet Lichtkarten in Blender: python3 backen.py <haus.npz> <Arbeitsordner> [zone,zone …] [licht,licht …]
Licht: L = Lampen, S = Himmel, D = Sonne am Tag. mischen.py macht daraus Tag, Abend und Nacht. Braucht: pip install bpy numpy"""
import bpy, sys, json, math, time, os, numpy as np
ZONEN = {'eg': (['rohbau0', 'h0', '0L', '0R', '0F', '0M'], 2048), 'foyer': (['foyer', 'treppen', 'treppeM', 'treppeO'], 1536), 'turm': (['turm', 'vorn'], 1024), 'og1': (['rohbau1', 'h1', '1F', '1L', '1R'], 2048), 'og2': (['rohbau2', 'h2', '2F', '2L', '2R', 'dach'], 1536),
         'kabine': (['kabine'], 2048), 'kraft': (['kraft'], 1536), 'lager': (['material', 'technik'], 1536), 'trainer': (['trainer'], 2048), 'scout': (['scout'], 1536), 'buero': (['buero'], 1536)}
PROBEN = {'L': 44, 'S': 28, 'D': 14}
STOFF = {'wood': (.188, .12, .074), 'oakfloor': (.235, .15, .093), 'terrazzo': (.55, .5, .47), 'metal': (.45,) * 3, 'spiegel': (.5,) * 3, 'leaf': (.55, .62, .4), 'concrete': (.75,) * 3, 'beton': (.76, .76, .745), 'schlaemme': (.9, .9, .885), 'paint': (.93, .93, .92), 'fabric': (.66,) * 3, 'leder': (.84,) * 3, 'carpet': (.6,) * 3, 'rubber': (.32,) * 3, 'gloss': (.8,) * 3, 'brick': (.35, .12, .09), 'turf': (.55, .6, .4)}
GLUT = {'glowW': 11, 'glowF': 4, 'glowR': 1.6, 'glowG': 2}
BL = lambda P: np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1)   # three.js → Blender

def laden(npz):
    z = np.load(npz); d = z['d']; o = 0; T = []
    for x in json.loads(str(z['m'])):
        n = x['n']; T.append({**x, 'P': BL(d[o:o + 3 * n].reshape(-1, 3)), 'N': BL(d[o + 3 * n:o + 6 * n].reshape(-1, 3)), 'C': d[o + 6 * n:o + 9 * n].reshape(-1, 3)}); o += 9 * n
    return T

def netz(name, P, N, C, mat, glatt=True):
    n = len(P) // 3; q = np.round(P * 5000).astype(np.int64); _, erst, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    # doppelte Ecken im selben Dreieck (Splitter) getrennt lassen
    F = inv.reshape(-1, 3).copy(); V = P[erst]; schlecht = (F[:, 0] == F[:, 1]) | (F[:, 1] == F[:, 2]) | (F[:, 0] == F[:, 2]); k = np.where(schlecht)[0]
    if len(k): zus = P.reshape(-1, 3, 3)[k].reshape(-1, 3); F[k] = (len(V) + np.arange(len(k) * 3)).reshape(-1, 3); V = np.concatenate([V, zus])
    me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(n * 3); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel()); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype=np.int32)); me.update(calc_edges=True)
    a = me.attributes.new('farbe', 'FLOAT_COLOR', 'CORNER'); a.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).astype(np.float32).ravel())
    if glatt: me.normals_split_custom_set(N.astype(np.float32))
    me.materials.append(mat); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

def stoff(name, glut=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'farbe'; b.inputs['Roughness'].default_value = .9; b.inputs['Specular IOR Level'].default_value = 0
    if glut: e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(a.outputs[0], e.inputs[0]); e.inputs[1].default_value = glut; nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs[0])
    else: nt.links.new(a.outputs[0], b.inputs['Base Color'])
    return m

def lampe(x, z, y, w, h, watt, farbe=(1, .72, .43), auf=False):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = w; l.size_y = h; l.energy = watt; l.color = farbe; o = bpy.data.objects.new('a', l); bpy.context.scene.collection.objects.link(o); o.location = (x, -z, y); o.rotation_euler = (math.pi if auf else 0, 0, 0); return o

def lampen():
    W = (1, .76, .5); o = [lampe(-3.5, 0, 14.4, 6, 6, 900, W), lampe(7, 0, 10.2, 12, 8, 900, W)]
    for s in (-1, 1): o.append(lampe(7, s * 7, 6.7, 12, 2.2, 400, W))
    o += [lampe(18.4, 0, 3.1, 6, 6, 330, W), lampe(25.4, -4.5, 3.1, 4.5, 7, 260, W), lampe(25.4, 4.5, 3.1, 4.5, 7, 260, W), lampe(18.4, -6.3, 3.1, 7, 2.5, 170, W), lampe(18.4, 7.1, 3.1, 7, 2, 150, W), lampe(18.4, 5, 3.1, 7, .8, 45, W)]
    o += [lampe(18, -5.2, 6.7, 6.5, 5, 330, W), lampe(25, -4.6, 6.7, 6, 6, 330, W), lampe(24.5, 0, 6.7, 6, 3, 130, W), lampe(17.5, 5.3, 6.7, 5.5, 5, 70, W), lampe(24.5, 5.3, 6.7, 7, 5, 60, (1, .6, .38)), lampe(24.7, 0, 10.2, 7, 9, 420, W), lampe(-10.4, 0, 3.0, 1.6, 3.6, 60, W)]
    return o

def main():
    npz, wo = sys.argv[1], sys.argv[2]; wahl = sys.argv[3].split(',') if len(sys.argv) > 3 else list(ZONEN); licht = sys.argv[4].split(',') if len(sys.argv) > 4 else ['L', 'S', 'D']; os.makedirs(wo, exist_ok=True); T = laden(npz)
    for zone in wahl:
        teile, G = ZONEN[zone]; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; c = S.cycles; c.device = 'CPU'; c.max_bounces = 5; c.diffuse_bounces = 4; c.sample_clamp_indirect = 8; c.caustics_reflective = c.caustics_refractive = False; c.use_adaptive_sampling = False
        m0, m1 = stoff('stoff'), stoff('stoff_ziel'); faktor = lambda x: x['C'] * np.array(STOFF.get(x['mat'], (.85,) * 3))
        ziel = [x for x in T if x['art'] == 'flaeche' and x['teil'] in teile]; rest = [x for x in T if x['art'] == 'flaeche' and x['teil'] not in teile]
        netz('rest', *(np.concatenate([x[k] if k != 'C' else faktor(x) for x in rest]) for k in 'PNC'), m0)
        gl = {}; 
        for x in T:
            if x['art'] == 'licht':
                q = x['P'].reshape(-1, 3, 3); f = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) / 2   # winzige Spots rauschen nur, sie leuchten bloß im Bild; große Leuchtfelder schwächer
                x['C'] = x['C'] * np.repeat(np.where(f > .02, .1, 1.), 3)[:, None] if x['mat'] == 'glowW' else x['C']; gut = np.repeat(f > 8e-4, 3)
                if not gut.any(): continue
                x['P'], x['N'], x['C'] = x['P'][gut], x['N'][gut], x['C'][gut]
                gl.setdefault(x['mat'], []).append(x)
        leuchten = [netz('l_' + k, *(np.concatenate([x[q] for x in v]) for q in 'PNC'), stoff('g_' + k, GLUT[k]), False) for k, v in gl.items()]
        P, N, C = np.concatenate([x['P'] for x in ziel]), np.concatenate([x['N'] for x in ziel]), np.concatenate([faktor(x) for x in ziel]); n3 = len(P) // 3; mitte = P.reshape(-1, 3, 3).mean(1); unten = (mitte[:, 2] < -.06) | ((mitte[:, 2] < .001) & (N.reshape(-1, 3, 3).mean(1)[:, 2] < -.5)); gut = np.repeat(~unten, 3)
        ob = netz('ziel', P[gut], N[gut], C[gut], m1); gp = bpy.data.meshes.new('boden'); gp.from_pydata([(-200, -200, -.12), (200, -200, -.12), (200, 200, -.12), (-200, 200, -.12)], [], [(0, 1, 2, 3)]); gm = bpy.data.materials.new('boden'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.16, .17, .11, 1); gp.materials.append(gm); S.collection.objects.link(bpy.data.objects.new('boden', gp))
        bpy.context.view_layer.objects.active = ob; ob.select_set(True); uv = ob.data.uv_layers.new(name='licht'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); t = time.time(); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=1.6 / G, area_weight=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
        U = np.zeros(int(gut.sum()) * 2, np.float32); ob.data.uv_layers['licht'].data.foreach_get('uv', U); U = U.reshape(-1, 2); full = np.zeros((len(P), 2), np.float32); full[gut] = U; full[:, 1] = 1 - full[:, 1]; np.clip(full, 0, 1, out=full); (np.round(full * 65535).astype(np.uint16)).tofile(f'{wo}/{zone}.bin')
        json.dump([[x['key'], x['n']] for x in ziel], open(f'{wo}/{zone}.json', 'w')); q3 = U.reshape(-1, 3, 2); e1, e2 = q3[:, 1] - q3[:, 0], q3[:, 2] - q3[:, 0]; ab = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum() / 2; print(zone, 'UV', round(time.time() - t), 's, belegt', round(float(ab), 2), flush=True)
        bild = bpy.data.images.new('b', G, G, float_buffer=True, alpha=True); tn = m1.node_tree.nodes.new('ShaderNodeTexImage'); tn.image = bild; m1.node_tree.nodes.active = tn; LA = lampen()
        w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sx.inputs[0]); r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (.95, .97, 1, 1); r.color_ramp.elements[1].color = (.42, .6, 1, 1); nt.links.new(sx.outputs[2], r.inputs[0]); nt.links.new(r.outputs[0], bg.inputs[0])
        so = bpy.data.lights.new('s', 'SUN'); so.angle = .012; so.color = (1, .9, .77); so.energy = 4; son = bpy.data.objects.new('s', so); S.collection.objects.link(son); ph, th = math.radians(90 - 47), math.radians(-34); import mathutils; ri = mathutils.Vector((math.sin(ph) * math.sin(th), -math.sin(ph) * math.cos(th), math.cos(ph))); son.rotation_euler = ri.to_track_quat('Z', 'Y').to_euler()
        for q in licht:
            for o in leuchten + LA: o.hide_render = q != 'L'
            son.hide_render = q != 'D'; bg.inputs[1].default_value = 1 if q == 'S' else 0; c.samples = PROBEN[q]; t = time.time(); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=4, margin_type='EXTEND', use_clear=True)
            a = np.zeros(G * G * 4, np.float32); bild.pixels.foreach_get(a); a = a.reshape(G, G, 4)[::-1]; np.save(f'{wo}/{zone}_{q}.npy', a.astype(np.float16)); print(zone, q, round(time.time() - t), 's', a[..., :3].mean().round(3), flush=True)
main()
