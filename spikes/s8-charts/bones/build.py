"""Makes the skeleton of the prototype from the open meshes of BodyParts3D (CC BY 4.0).

usage: python3 build.py <folder with isa_BP3D_4.0_obj_99.zip and isa_element_parts.txt>
needs: numpy scipy fast-simplification
writes ../prototype/src/skeleton/art/bones.bin and bones.json
"""

import json
import sys
import zipfile
from collections import defaultdict
from pathlib import Path

import fast_simplification
import numpy as np
from scipy.spatial import cKDTree

SOURCE = Path(sys.argv[1])
OUT = Path(__file__).parent.parent / 'prototype/src/skeleton/art'
# Triangles for the whole body; each bone gets its part by size, and none less than it needs.
BUDGET = 78_000
LEAST = 300

ORDINALS = 'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth'.split()
FINGERS = ['thumb', 'index finger', 'middle finger', 'ring finger', 'little finger']
TOES = ['big toe', 'second toe', 'third toe', 'fourth toe', 'little toe']


def wanted():
    """Our short name of a bone, and its name in the source."""
    names = {'sacrum': 'sacrum', 'mandible': 'mandible', 'pubic-disc': 'articular disk of symphysis'}
    names |= {'C1': 'atlas', 'C2': 'axis', 'dC2': 'intervertebral disk of axis'}
    for letter, part, count in (('C', 'cervical', 7), ('T', 'thoracic', 12), ('L', 'lumbar', 5)):
        for i in range(count):
            if letter == 'C' and i < 2:
                continue
            names[f'{letter}{i + 1}'] = f'{ORDINALS[i]} {part} vertebra'
            names[f'd{letter}{i + 1}'] = f'intervertebral disk of {ORDINALS[i]} {part} vertebra'
    names |= {w: w for w in ('manubrium', 'body of sternum', 'xiphoid process', 'coccyx')}
    for side in ('right', 'left'):
        s = side[0]
        single = (
            'clavicle scapula humerus radius ulna scaphoid lunate triquetral pisiform trapezium trapezoid '
            'capitate hamate femur patella tibia fibula talus calcaneus'
        ).split()
        names |= {f'{b}-{s}': f'{side} {b}' for b in single}
        names |= {f'hip-{s}': f'{side} hip bone', f'navicular-{s}': f'navicular bone of {side} foot'}
        names[f'cuboid-{s}'] = f'{side} cuboid bone'
        for c in ('medial', 'intermediate', 'lateral'):
            names[f'cuneiform-{c}-{s}'] = f'{side} {c} cuneiform bone'
        names |= {f'rib{i + 1}-{s}': f'{side} {ORDINALS[i]} rib' for i in range(12)}
        names |= {f'cartilage{i + 1}-{s}': f'{side} {ORDINALS[i]} costal cartilage' for i in range(7)}
        for limb, digits, base in (('hand', FINGERS, 'metacarpal'), ('foot', TOES, 'metatarsal')):
            for i, digit in enumerate(digits):
                names[f'{limb}-{i + 1}-mc-{s}'] = f'{side} {ORDINALS[i]} {base} bone'
                for k, p in ((1, 'proximal'), (2, 'middle'), (3, 'distal')):
                    if i > 0 or k != 2:
                        names[f'{limb}-{i + 1}-p{k}-{s}'] = f'{p} phalanx of {side} {digit}'
    return names


# One thing for whoever marks the body.
SKULL = (
    'frontal bone|occipital bone|sphenoid bone|ethmoid|vomer|left parietal bone|right parietal bone|'
    'left temporal bone|right temporal bone|left maxilla|right maxilla|left zygomatic bone|right zygomatic bone|'
    'left nasal bone|right nasal bone|left lacrimal bone|right lacrimal bone|left palatine bone|right palatine bone'
).split('|')


def joints():
    """Where two bones meet: the name of the joint, the bones on its two sides, its reach in millimetres."""
    out = {'pubis': (['hip-r'], ['hip-l'], 20)}
    spine = [f'C{i}' for i in range(1, 8)] + [f'T{i}' for i in range(1, 13)] + [f'L{i}' for i in range(1, 6)]
    for a, b in zip(spine, spine[1:] + ['sacrum']):
        out[f'level-{a}-{"S1" if b == "sacrum" else b}'] = ([a], [b], 13 if a[0] == 'C' else 19 if a[0] == 'T' else 25)
    for s in 'rl':
        b = lambda *names: [f'{n}-{s}' for n in names]
        out |= {
            f'shoulder-{s}': (b('humerus'), b('scapula'), 46),
            f'collar-out-{s}': (b('clavicle'), b('scapula'), 17),
            f'collar-in-{s}': (b('clavicle'), ['manubrium'], 17),
            f'elbow-{s}': (b('humerus'), b('radius', 'ulna'), 40),
            f'wrist-{s}': (b('radius', 'ulna'), b('scaphoid', 'lunate', 'triquetral'), 32),
            f'hip-{s}': (b('femur'), b('hip'), 46),
            f'knee-{s}': (b('femur'), b('tibia'), 56),
            f'ankle-{s}': (b('tibia', 'fibula'), b('talus'), 36),
            f'sacroiliac-{s}': (['sacrum'], b('hip'), 30),
            f'midfoot-{s}': (b('navicular'), b('cuneiform-medial', 'cuneiform-intermediate', 'cuneiform-lateral'), 17),
            f'hand-1-cmc-{s}': (b('trapezium'), b('hand-1-mc'), 11),
        }
        for limb, reach in (('hand', (11, 9, 8)), ('foot', (11, 8, 7))):
            for i in range(1, 6):
                d = lambda part: [f'{limb}-{i}-{part}-{s}']
                big = 5 if limb == 'foot' and i == 1 else 0
                out[f'{limb}-{i}-mcp-{s}'] = (d('mc'), d('p1'), reach[0] + big)
                if i == 1:
                    out[f'{limb}-{i}-ip-{s}'] = (d('p1'), d('p3'), reach[1] + big)
                else:
                    out[f'{limb}-{i}-pip-{s}'] = (d('p1'), d('p2'), reach[1])
                    out[f'{limb}-{i}-dip-{s}'] = (d('p2'), d('p3'), reach[2])
    return out


def meeting(a, b):
    """The middle of the closest pairs of points of two bones."""
    gap, at = cKDTree(b).query(a)
    near = np.argsort(gap)[: max(6, len(a) // 50)]
    return (a[near].mean(0) + b[at[near]].mean(0)) / 2


def main():
    lines = (SOURCE / 'isa_element_parts.txt').read_text().splitlines()[1:]
    parts = defaultdict(set)
    for line in lines:
        _, name, element = line.split('\t')
        parts[name].add(element)
    pack = zipfile.ZipFile(SOURCE / 'isa_BP3D_4.0_obj_99.zip')
    files = {Path(n).stem: n for n in pack.namelist() if n.endswith('.obj')}

    def mesh(name):
        vertices, faces = [], []
        for element in sorted(parts[name]):
            base = len(vertices)
            for line in pack.read(files[element]).decode().splitlines():
                if line.startswith('v '):
                    vertices.append([float(x) for x in line.split()[1:4]])
                elif line.startswith('f '):
                    at = [int(x.split('/')[0]) - 1 + base for x in line.split()[1:]]
                    faces += [[at[0], at[i], at[i + 1]] for i in range(1, len(at) - 1)]
        v = np.array(vertices, dtype=np.float32)
        # The same point is written once for each face around it.
        spot, back = np.unique(np.round(v, 3), axis=0, return_inverse=True)
        f = back.reshape(-1)[np.array(faces)]
        f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
        return spot.astype(np.float32), f.astype(np.int32)

    bones = {}
    missing = []
    for key, name in wanted().items():
        if name in parts:
            bones[key] = mesh(name)
        else:
            missing.append(name)
    print('not in the source:', missing)
    skull = [mesh(n) for n in SKULL]
    teeth = [n for n in parts if n.endswith('tooth') and n.startswith(('left upper', 'right upper'))]
    lower = [n for n in parts if n.endswith('tooth') and n.startswith(('left lower', 'right lower'))]
    join = lambda all_: (
        np.vstack([v for v, _ in all_]),
        np.vstack([f + sum(len(x[0]) for x in all_[:i]) for i, (_, f) in enumerate(all_)]),
    )
    bones['skull'] = join(skull + [mesh(n) for n in teeth])
    bones['mandible'] = join([bones['mandible']] + [mesh(n) for n in lower])

    area = {}
    for key, (v, f) in bones.items():
        area[key] = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1).sum() / 2
    total = sum(a**0.62 for a in area.values())
    everything = np.vstack([v for v, _ in bones.values()])
    low, high = everything.min(0), everything.max(0)
    middle, half = (low + high) / 2, float((high - low).max() / 2)
    print('box', low, high)

    index, blob, triangles = [], bytearray(), 0
    for key, (v, f) in bones.items():
        goal = max(LEAST, int(BUDGET * area[key] ** 0.62 / total))
        if key == 'skull':
            goal = 9000
        if len(f) > goal:
            v, f = fast_simplification.simplify(v, f, target_count=goal, agg=5)
        # x to the patient's left, y up, z to the front, as the mouth has it; in 32767ths of the half height.
        p = (v - middle) / half
        p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], axis=1)
        q = np.round(p * 32767).astype('<i2')
        assert len(q) < 65536
        index.append([key, len(q), len(f)])
        blob += q.tobytes() + f.astype('<u2').tobytes()
        triangles += len(f)
    def place(p, reach):
        q = (p - middle) / half
        return [round(float(x), 4) for x in (q[0], q[2], -q[1], reach / half)]

    spots = {}
    for name, (a, b, reach) in joints().items():
        spots[name] = place(meeting(*(np.vstack([bones[k][0] for k in side]) for side in (a, b))), reach)
    for s, sign in (('r', -1), ('l', 1)):
        femur, hip, tibia = (bones[f'{k}-{s}'][0] for k in ('femur', 'hip', 'tibia'))
        top = femur[femur[:, 2] > np.quantile(femur[:, 2], 0.75)]
        jaw = bones['mandible'][0]
        jaw = jaw[(sign * jaw[:, 0] > 20) & (jaw[:, 2] > np.quantile(jaw[:, 2], 0.6))]
        # The head of the jaw is the higher and the further back of its two tips.
        spots[f'jaw-joint-{s}'] = place(jaw[np.argsort(-jaw[:, 2] - jaw[:, 1])[:12]].mean(0), 15)
        spots[f'trochanter-{s}'] = place(top[np.argsort(-sign * top[:, 0])[:20]].mean(0), 26)
        spots[f'ischium-{s}'] = place(hip[np.argsort(hip[:, 2])[: len(hip) // 14]].mean(0), 24)
        spots[f'plateau-{s}'] = place(tibia[np.argsort(-tibia[:, 2])[: len(tibia) // 9]].mean(0), 34)
    sacrum = bones['sacrum'][0]
    spots['coccyx'] = place(sacrum[np.argsort(sacrum[:, 2])[: len(sacrum) // 12]].mean(0), 16)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'bones.bin').write_bytes(blob)
    (OUT / 'bones.json').write_text(json.dumps({'half': round(half, 3), 'bones': index, 'spots': spots}, separators=(',', ':')) + '\n')
    print(len(index), 'bones', triangles, 'triangles', len(blob) // 1024, 'KB')


main()
