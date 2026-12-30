"""Records the app's clips with BreezyVoice (Taiwanese Mandarin, Apache-2.0) in a synthetic voice.

  python scripts/voice/record.py models            download and prepare the models once
  python scripts/voice/record.py run clips.json out --shard 0 --of 20

Each clip is recorded several times. A take is kept only if a speech recogniser hears the right
syllables and, for single characters, the pitch has the shape of the right tone. A clip with no
good take is left out, and the app falls back to the phone's own voice for it.

Voice: female_zh from gnehs/BreezyVoice-ONNX, designed by a model, not copied from a person.
"""
import argparse, base64, json, math, os, re, subprocess, sys, time
import numpy as np

HOME = os.environ.get('VOICE_MODELS', os.path.expanduser('~/voice-models')) + '/'
REPO = 'https://huggingface.co/gnehs/BreezyVoice-ONNX/resolve/main/'
FILES = ['text_encoder.onnx', 'llm_step.onnx', 'flow_encoder.onnx', 'flow_estimator.onnx', 'hift.onnx', 'sos_task.f32', 'speech_embedding.f16',
         'tokenizer/multilingual.tiktoken', 'tokenizer/special_tokens.json', 'voices/female_zh.feat.f16', 'voices/female_zh.json', 'voices/male_zh.feat.f16', 'voices/male_zh.json']
WHISPER = 'deepdml/faster-whisper-large-v3-turbo-ct2'
D, EOS, SR, LAYERS = 1024, 4096, 22050, 14
# Middle pitch of each voice in Hz, and the range to look for it in
PITCH = {'female_zh': (219, 110, 450), 'male_zh': (142, 65, 300)}


def models():
    import onnx
    from onnx import TensorProto as T, numpy_helper
    for f in FILES:
        if os.path.exists(HOME + f) or os.path.exists(HOME + f.replace('.onnx', '.f32.onnx')): continue
        os.makedirs(os.path.dirname(HOME + f), exist_ok=True)
        subprocess.run(['curl', '-sS', '--fail', '-L', '--retry', '4', '-o', HOME + f, REPO + f], check=True)
    # Ordinary processors have no half-precision arithmetic, so full precision is about five times faster there.
    for f in FILES[:4]:
        to = HOME + f.replace('.onnx', '.f32.onnx')
        if os.path.exists(to): continue
        m = onnx.load(HOME + f)
        def tensor(t):
            if t.data_type == T.FLOAT16: t.CopyFrom(numpy_helper.from_array(numpy_helper.to_array(t).astype(np.float32), t.name))
        def graph(g):
            for t in g.initializer: tensor(t)
            for v in [*g.input, *g.output]:
                if v.type.tensor_type.elem_type == T.FLOAT16: v.type.tensor_type.elem_type = T.FLOAT
            for n in g.node:
                for a in n.attribute:
                    if a.name in ('to', 'dtype') and a.i == T.FLOAT16: a.i = T.FLOAT
                    if a.HasField('t'): tensor(a.t)
                    if a.HasField('g'): graph(a.g)
            del g.value_info[:]
        graph(m.graph); onnx.save(m, to); os.remove(HOME + f)
    from faster_whisper import download_model
    download_model(WHISPER, output_dir=HOME + 'whisper')


class Voice:
    """Port of the example in gnehs/BreezyVoice-ONNX."""
    def __init__(s, name, threads):
        import onnxruntime as ort, tiktoken
        def sess(f):
            o = ort.SessionOptions(); o.intra_op_num_threads = threads; o.log_severity_level = 3
            return ort.InferenceSession(HOME + f, o, providers=['CPUExecutionProvider'])
        ranks = {}
        for l in open(HOME + 'tokenizer/multilingual.tiktoken'):
            if l.strip(): a, b = l.split(); a = a.rstrip('='); ranks[base64.b64decode(a + '=' * (-len(a) % 4))] = int(b)
        sp = json.load(open(HOME + 'tokenizer/special_tokens.json'))
        s.tok = tiktoken.Encoding('m', pat_str=r"'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+", mergeable_ranks=ranks, special_tokens={t: 50257 + i for i, t in enumerate(sp)})
        s.emb = np.fromfile(HOME + 'speech_embedding.f16', np.float16).reshape(-1, D); s.st = np.fromfile(HOME + 'sos_task.f32', np.float32).reshape(2, D)
        s.te, s.llm, s.fe, s.est = (sess(f) for f in ('text_encoder.f32.onnx', 'llm_step.f32.onnx', 'flow_encoder.f32.onnx', 'flow_estimator.f32.onnx')); s.hift = sess('hift.onnx')
        s.past = [n for i in range(LAYERS) for n in (f'past_key_{i}', f'past_value_{i}')]; s.out = ['logp'] + [n.replace('past', 'present') for n in s.past]
        s.use(name)

    def use(s, name):
        s.v = json.load(open(HOME + f'voices/{name}.json')); s.feat = np.fromfile(HOME + f'voices/{name}.feat.f16', np.float16).astype(np.float32).reshape(80, -1)

    def tokens(s, text, rng, k=25):
        tg = s.tok.encode(text, allowed_special='all'); tx = list(s.v['prompt_text']) + tg
        e = s.te.run(None, {'text': np.array([tx], np.int64)})[0].reshape(-1, D)
        x = np.concatenate([s.st[:1], np.array(s.v['llm_spk'], np.float32)[None], e, s.st[1:], s.emb[s.v['prompt_speech_token']]]).astype(np.float32)[None]
        past = [np.zeros((1, 16, 0, 64), np.float32)] * (2 * LAYERS); out = []
        for _ in range(len(tg) * 30):
            r = s.llm.run(s.out, {'xs': x, **dict(zip(s.past, past))}); past = r[1:]; lp = r[0].reshape(-1).astype(np.float64)
            if len(out) < len(tg) * 3: lp[EOS] = -1e9
            top = np.argpartition(-lp, k)[:k]; q = np.exp(lp[top] - lp[top].max()); t = int(rng.choice(top, p=q / q.sum()))
            if t == EOS: break
            out.append(t); x = s.emb[t][None, None].astype(np.float32)
        return out or [0]

    def mel(s, toks, rng, steps=10):
        al = list(s.v['prompt_speech_token']) + toks; P = s.feat.shape[1]; T = P + int(len(toks) / 50 * SR / 256)
        mu, sp = s.fe.run(['mu', 'spks'], {'token': np.array([al], np.int64), 'embedding': np.array(s.v['embedding'], np.float32).reshape(1, 192), 'frame_ref': np.zeros(T, np.float32)})
        z = np.zeros((1, 80, T), np.float32); mu = np.concatenate([mu.reshape(1, 80, T), z]); sp = np.concatenate([sp.reshape(1, 80), np.zeros((1, 80), np.float32)])
        c = np.zeros((2, 80, T), np.float32); c[0, :, :P] = s.feat; x = rng.standard_normal((1, 80, T)).astype(np.float32)
        ts = [1 - math.cos(i / steps * .5 * math.pi) for i in range(steps + 1)]
        for a, b in zip(ts, ts[1:]):
            d = s.est.run(None, {'x': np.concatenate([x, x]), 'mask': np.ones((2, 1, T), np.float32), 'mu': mu, 't': np.array([a, a], np.float32), 'spks': sp, 'cond': c})[0]
            x = x + (b - a) * (1.7 * d[:1] - .7 * d[1:])
        return x[:, :, P:]

    def say(s, texts, rng, cap=700):
        """Several utterances share one pass, so the cost of the voice prompt is paid once."""
        T = [s.tokens(t, rng) for t in texts]; out = []; i = 0
        while i < len(T):
            j = i; n = 0
            while j < len(T) and (n == 0 or n + len(T[j]) <= cap): n += len(T[j]); j += 1
            mel = s.mel([t for k in T[i:j] for t in k], rng); a = q = 0
            for k in range(i, j):
                q += len(T[k]); e = int(q / 50 * SR / 256); m = mel[:, :, a:e]; a = e; f = m.shape[2]
                out.append(s.hift.run(None, {'mel': m.astype(np.float32), 'phase': (rng.random((1, 9, 1)).astype(np.float32) * 2 - 1) * math.pi, 'noise': rng.standard_normal((1, 1, 256 * f)).astype(np.float32)})[0].reshape(-1))
            i = j
        return out


# ---------- cutting and judging ----------

def loud(w, th=.012): return np.where(np.convolve(np.abs(w), np.ones(220) / 220, 'same') > th)[0]
def after_pause(w):
    """The last thing said, once the lead-in phrase and its comma are over."""
    i = loud(w)
    if not len(i): return w[:0]
    g = np.where(np.diff(i) > int(.09 * SR))[0]
    if not len(g): return w[:0]
    return w[max(0, i[g[-1] + 1] - 700):i[-1] + 1800]
def trim(w):
    i = loud(w)
    return w[max(0, i[0] - 900):i[-1] + 2600] if len(i) else w[:0]

def contour(w, voice):
    import parselmouth
    ref, lo, hi = PITCH[voice]
    if len(w) < .09 * SR: return None, 0
    f = parselmouth.Sound(np.asarray(w, float), SR).to_pitch_ac(time_step=.005, pitch_floor=lo, pitch_ceiling=hi, voicing_threshold=.35).selected_array['frequency']; f = f[f > 0]
    if len(f) < 16: return None, 0
    m = np.median(f); f = f[(f > m * .55) & (f < m * 1.8)]
    return [float(np.median(q)) for q in np.array_split(12 * np.log2(f / ref), 5)], len(f) * .005

def tone_score(p, tone):
    """Positive when the pitch has the shape of the tone, higher when clearer. In semitones from the voice's middle."""
    if p is None: return -9
    a, z, mid, lo, hi = p[0], p[-1], float(np.mean(p[1:4])), min(p), max(p)
    if tone == 1: return min(np.mean(p) - .8, 3.2 - (hi - lo), 2.5)
    if tone == 2: return min(z - lo - 2.8, z - .2, 1.5 - a, 3)
    if tone == 3: return min(-1.7 - mid, 2 - a, 4 - (z - lo), 3)
    if tone == 4: return min(max(p[:3]) - 1.8, max(p[:3]) - z - 4, 3)
    return 1.0  # a light tone has no shape of its own

def readings_of(text):
    """Every possible toneless reading of each character the recogniser wrote."""
    from pypinyin import pinyin, Style
    han = re.sub(r'[^\u3400-\u9fff]', '', text)
    return [{re.sub(r'[ˊˇˋ˙]', '', x) for x in r} for r in pinyin(list(han), style=Style.BOPOMOFO, heteronym=True)] if han else []
# Pairs a recogniser, and many people in Taiwan, treat as one
SAME = [('ㄧㄥ', 'ㄧㄣ'), ('ㄥ', 'ㄣ'), ('ㄓ', 'ㄗ'), ('ㄔ', 'ㄘ'), ('ㄕ', 'ㄙ')]
def fold(z):
    for a, b in SAME: z = z.replace(a, b)
    return z
# Characters whose Taiwanese reading the pinyin library may not list
EXTRA = {'垃': 'ㄌㄜ', '圾': 'ㄙㄜ', '和': 'ㄏㄢ', '喔': 'ㄛ', '欸': 'ㄟ', '嬤': 'ㄇㄚ', '蚵': 'ㄜ'}
def heard(text, zy, soft=False):
    got = readings_of(text); han = re.sub(r'[^\u3400-\u9fff]', '', text); want = [z[:-1] for z in zy]
    if len(got) != len(want): return False
    f = fold if soft else (lambda x: x)
    return all(any(f(g) == f(w) for g in r | ({EXTRA[c]} if c in EXTRA else set())) for r, w, c in zip(got, want, han))

class Ear:
    def __init__(s, threads):
        from faster_whisper import WhisperModel
        from faster_whisper.tokenizer import Tokenizer
        s.m = WhisperModel(HOME + 'whisper', device='cpu', compute_type='int8', cpu_threads=threads); s.t = Tokenizer(s.m.hf_tokenizer, True, task='transcribe', language='zh')
    def wave(s, w):
        n = int(len(w) * 16000 / SR); x = np.interp(np.arange(n) * SR / 16000, np.arange(len(w)), w).astype(np.float32)
        return np.concatenate([np.zeros(4800, np.float32), x, np.zeros(8000, np.float32)])
    def guesses(s, w, n=8):
        """A lone syllable has nothing around it to go by, so ask for the few likeliest characters instead of one."""
        from faster_whisper.audio import pad_or_trim
        e = s.m.encode(pad_or_trim(s.m.feature_extractor(s.wave(w))))
        r = s.m.model.generate(e, [[*s.t.sot_sequence, s.t.no_timestamps]], beam_size=n + 4, num_hypotheses=n, max_length=12)[0]
        return [s.t.decode([t for t in q if t < s.t.eot]) for q in r.sequences_ids]
    def __call__(s, w):
        g, _ = s.m.transcribe(s.wave(w), language='zh', beam_size=5, initial_prompt='以下是台灣的繁體中文。', condition_on_previous_text=False, without_timestamps=True)
        return ''.join(q.text for q in g)

def mp3(w, path):
    v = np.abs(w) > .02; w = np.clip(w / max(1e-6, math.sqrt(float((w[v] ** 2).mean())) if v.any() else 1) * .11, -.97, .97); w = w.copy()
    w[:180] *= np.linspace(0, 1, 180); w[-400:] *= np.linspace(1, 0, 400)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', path], input=w.astype(np.float32).tobytes(), check=True)


# A sound with no character of its own needs one to carry it
SPELL = {'ㄝ': '欸', 'ㄟ': '欸', 'ㄥ': '鞥'}
def prompts(c, turn, other):
    """What to ask the model for. A lead-in keeps short words steady, and spelled readings settle characters with two."""
    t, z = c['text'], c['zy']
    if c['kind'] == 'char':
        ch = [k for k in c['keys'] if re.match('[\u3400-\u9fff]$', k)][:3] or [SPELL.get(t, t)]; ch = ch[turn % len(ch)]; tag = f'{ch}[:{z[0]}]'
        return ['這個字唸，' + tag + '。', '第一個，' + tag + '。', '我說，' + tag + '！', '請跟我唸，' + tag + '。'][turn % 4], True
    if turn % 3 == 1 or (turn % 3 == 0 and any(x in other for x in t)):  # spell out only what could be misread
        out, i = '', 0
        for x in t:
            out += x
            if '\u3400' <= x <= '\u9fff':
                if x in other and i < len(z): out += f'[:{z[i]}]'
                i += 1
        t = out
    if c['kind'] == 'word' and turn % 2: return f'這個詞是，{t}。', True
    return (t if t[-1] in '。？！' else t + '。'), False


def record(mine, name, v, ear, rng, other, a, until):
    """The best good take of each clip: {position: (score, sound, what was heard)}."""
    v.use(name); best, log, todo = {}, [], list(range(len(mine)))
    char = lambda i: mine[i]['kind'] == 'char'
    for turn in range(a.turns):
        ask = [(i, *prompts(mine[i], turn * 3 + k if char(i) else turn, other)) for i in todo for k in range(3 if char(i) else 1)]
        for at in range(0, len(ask), 12):
            if time.time() > until: break
            part = ask[at:at + 12]
            for (i, _, lead), w in zip(part, v.say([p[1] for p in part], rng)):
                c = mine[i]; w = after_pause(w) if lead else trim(w); sec = len(w) / SR; n = 1 if char(i) else len(c['zy'])
                if not (.16 if n == 1 else .13 * n) < sec < (.95 if n == 1 else .6 + .55 * n): log.append((c['text'], f'{sec:.2f} s')); continue
                score = 1.0
                if char(i):
                    p, voiced = contour(w, name); score = tone_score(p, int(c['zy'][0][-1])) + min(0, voiced - .16) * 10
                    if score <= 0: log.append((c['text'] + c['zy'][0], 'tone ' + ' '.join(f'{x:.1f}' for x in p or []))); continue
                if score <= best.get(i, (0,))[0]: continue
                if char(i): some = ear.guesses(w); text = next((x for x in some if heard(x, c['zy'], soft=True)), ''); ok = bool(text)
                else: text = some = ear(w); ok = heard(text, c['zy'])
                if not ok: log.append((c['text'], some)); continue
                best[i] = (score, w, text)
        # One good take is enough for a word or sentence. A single character is asked for again until its tone is clear.
        todo = [i for i in todo if i not in best or (char(i) and best[i][0] < .8 and turn < 3)]
        print(f'{name} turn {turn + 1}: {len(best)} of {len(mine)} good, {len(todo)} to go, {round((time.time() - a.start) / 60, 1)} min', flush=True)
        if not todo or time.time() > until: break
    print('rejected, for example:', log[:30], flush=True)
    return best


def run(a):
    a.start = time.time(); clips = json.load(open(a.clips))[a.shard::a.of]; clips = clips[:a.most or None]; os.makedirs(a.out, exist_ok=True)
    here = os.path.dirname(os.path.abspath(__file__)); other = {c for w in json.load(open(here + '/../../src/content/other-readings.json')) for c in w} | set('垃圾和')
    v, ear, rng = Voice(a.voice, a.threads), Ear(a.threads), np.random.default_rng(1000 + a.shard); index, missing = [], []
    for name in dict.fromkeys(c.get('voice', a.voice) for c in clips):
        mine = [c for c in clips if c.get('voice', a.voice) == name]; best = record(mine, name, v, ear, rng, other, a, a.start + a.minutes * 60)
        for i, c in enumerate(mine):
            if i not in best: missing.append(c['text'] + ' ' + ' '.join(c['zy'])); continue
            score, w, text = best[i]; f = f'{a.shard:02d}-{name[0]}{i:04d}.mp3'; mp3(w, f'{a.out}/{f}')
            index.append({'keys': c['keys'], 'kind': c['kind'], 'text': c['text'], 'file': f, 'score': round(float(score), 2), 'heard': text})
    json.dump({'clips': index, 'missing': missing}, open(f'{a.out}/{a.shard:02d}.json', 'w'), ensure_ascii=False); print('missing:', missing)


if __name__ == '__main__':
    p = argparse.ArgumentParser(); s = p.add_subparsers(dest='do', required=True); s.add_parser('models')
    r = s.add_parser('run'); r.add_argument('clips'); r.add_argument('out'); r.add_argument('--shard', type=int, default=0); r.add_argument('--of', type=int, default=1)
    r.add_argument('--voice', default='female_zh', choices=list(PITCH)); r.add_argument('--threads', type=int, default=os.cpu_count()); r.add_argument('--turns', type=int, default=7); r.add_argument('--minutes', type=float, default=300); r.add_argument('--most', type=int, default=0)
    a = p.parse_args(); models() if a.do == 'models' else run(a)
