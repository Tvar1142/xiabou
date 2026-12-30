"""Puts recorded clips into a few files the app can fetch quickly.

  python scripts/voice/merge.py clips.json recorded/ public/audio

recorded/ holds the folders written by record.py. Clips already in public/audio stay unless a new take replaces
them, and clips the app no longer says are dropped. Pack names carry a hash, so a phone never plays an old file.
"""
import glob, hashlib, json, os, sys

SIZE = 1_200_000
want, took, out = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3]
have, notes = {}, {}
if os.path.exists(out + '/index.json'):
    old = json.load(open(out + '/index.json')); packs = [open(f'{out}/{p}', 'rb').read() for p in old['packs']]
    have = {k: packs[p][a:a + n] for k, (p, a, n) in old['clips'].items()}
new = 0
for f in sorted(glob.glob(took + '/**/[0-9]*.json', recursive=True)):
    for c in json.load(open(f))['clips']:
        b = open(os.path.join(os.path.dirname(f), c['file']), 'rb').read(); new += 1
        if len(b) < 700 or b[0] != 0xFF: sys.exit(f"{c['file']} is not a usable MP3")
        for k in c['keys']: have[k] = b
        notes[c['keys'][0]] = {'text': c['text'], 'heard': c['heard'], 'score': c['score']}

index, packs, cur, missing = {}, [], b'', []
for c in want:  # lesson by lesson, so a new learner needs only the first pack or two
    b = next((have[k] for k in c['keys'] if k in have), None)
    if b is None: missing.append(c['text'] + ' ' + ' '.join(c['zy']) + (' (man)' if c.get('voice') else '')); continue
    if len(cur) + len(b) > SIZE and cur: packs.append(cur); cur = b''
    for k in c['keys']: index[k] = [len(packs), len(cur), len(b)]
    cur += b
if cur: packs.append(cur)
os.makedirs(out, exist_ok=True)
for f in glob.glob(out + '/voice-*.mp3'): os.remove(f)
names = [f'voice-{i:02d}-{hashlib.sha256(p).hexdigest()[:8]}.mp3' for i, p in enumerate(packs)]
for n, p in zip(names, packs): open(f'{out}/{n}', 'wb').write(p)
json.dump({'v': hashlib.sha256(''.join(names).encode()).hexdigest()[:8], 'packs': names, 'clips': index}, open(out + '/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
here = os.path.dirname(os.path.abspath(__file__)); r = here + '/report.json'
if os.path.exists(r): notes = {**json.load(open(r))['clips'], **notes}
json.dump({'missing': missing, 'clips': {k: v for k, v in notes.items() if k in index}}, open(r, 'w'), ensure_ascii=False, indent=0)
print(f'{len(want) - len(missing)} of {len(want)} clips ready, {new} new, {len(packs)} packs, {sum(map(len, packs)) / 1e6:.1f} MB'); print('Without a recording:', '、'.join(missing) or 'none')
