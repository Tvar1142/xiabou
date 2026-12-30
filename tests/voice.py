"""Recorded voice in a real browser. Usage: python3 tests/voice.py [url]. Needs a build that has public/audio."""
import json, sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
import re
src = open(__file__.rsplit('/', 1)[0] + '/features.py').read(); ns = {'json': json}; exec(src[src.index('def voice(v)'):src.index('TW = ')], ns); voice = ns['voice']
TW = {"name": "Meijia", "lang": "zh-TW", "voiceURI": "tw", "default": False}
SPY = """(() => { window.__clips = []; const p = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { const c = { rate: this.playbackRate, keep: this.preservesPitch, active: navigator.userActivation.isActive, state: 'asked' }; __clips.push(c);
  const mine = () => __clips.at(-1) === c; this.addEventListener('playing', () => { if (mine()) { c.state = 'playing'; c.len = this.duration } }); this.addEventListener('ended', () => { if (mine()) c.state = 'ended' }); return p.call(this).catch((e) => { c.state = e.name; throw e }) } })()"""
fails = []
def ok(name, cond, extra=''): print(('ok   ' if cond else 'FAIL ') + name, '' if cond else extra); fails.append(name) if not cond else None
def go(pg, h): pg.evaluate('h => { location.hash = h }', h); pg.wait_for_timeout(400)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=user-gesture-required'])
    def page(v, sw='block', keep=None):
        c = keep or b.new_context(viewport={'width': 390, 'height': 844}, service_workers=sw, reduced_motion='reduce'); pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
        pg.add_init_script(voice(v)); pg.add_init_script(SPY); pg.goto(URL); pg.wait_for_timeout(900); return pg
    index = None
    pg = page([TW]); index = pg.evaluate("fetch('audio/index.json').then((r) => r.json())"); has = lambda t: re.sub('[^\u3400-\u9fff]', '', t) in index['clips']
    clips = lambda: [c for c in pg.evaluate('__clips') if c.get('len', 0) > .1]; said = lambda: [x[0] for x in pg.evaluate('__said')]
    pg.get_by_text('I’m new').click(); pg.wait_for_timeout(500); go(pg, 'prefs')
    ok('settings offer the recorded voice, already chosen', pg.get_by_role('radio', name='Recorded Taiwanese voice').get_attribute('aria-checked') == 'true')
    word = next(w for w in ['車站', '小姐'] if has(w)); go(pg, 'dictionary'); box = pg.get_by_role('searchbox'); box = box if box.count() else pg.locator('main input').first
    box.fill(word); pg.wait_for_timeout(500); n, m = len(clips()), len(said()); pg.get_by_label('Listen').first.click(); pg.wait_for_timeout(1500)
    c = clips()[n:]; ok('a word plays its recording at normal pace, not the phone voice', len(c) == 1 and c[0]['state'] == 'ended' and c[0]['rate'] == 1 and len(said()) == m, (c, said()[m:]))
    # stop and replay: the second tap must win, and never overlap
    n = len(clips()); t = pg.get_by_label('Listen').first; t.click(); pg.wait_for_timeout(120); t.click(); pg.wait_for_timeout(1500)
    c = clips()[n:]; ok('tapping again restarts it', c and c[-1]['state'] == 'ended', c)
    # text with no recording goes to the device
    go(pg, 'mine'); pg.locator('#own-text').fill('明天下午三點在捷運站出口見。'); pg.wait_for_timeout(1500); pg.get_by_role('button', name='Read it with Zhuyin').click(); pg.wait_for_timeout(500)
    m = len(said()); pg.get_by_label('Listen to this sentence').first.click(); pg.wait_for_timeout(500); ok('pasted text uses the device’s voice', said()[m:][:1] == ['明天下午三點在捷運站出口見。'], said()[m:])
    # switching
    go(pg, 'prefs'); n, m = len(clips()), len(said()); pg.get_by_role('radio', name='Best Taiwanese voice on this device').click(); pg.wait_for_timeout(500)
    ok('choosing the device’s voice uses it at once', len(clips()) == n and len(said()) == m + 1 and pg.evaluate("JSON.parse(localStorage.getItem('xiaobu.progress.v1')).settings.recorded") is False, (clips()[n:], said()[m:]))
    pg.get_by_role('radio', name='Recorded Taiwanese voice').click(); pg.wait_for_timeout(500)
    ok('no page errors', not pg.errs, pg.errs); pg.context.close()
    # a phone with no Chinese voice at all still gets listening questions
    pg = page([{'name': 'Samantha', 'lang': 'en-US', 'voiceURI': 'en', 'default': True}]); pg.get_by_text('I’m new').click(); pg.wait_for_timeout(2200); ok('no phone voice needed', pg.get_by_text('No Mandarin voice').count() == 0); go(pg, 'prefs'); ok('and settings say so', pg.get_by_text('Taiwanese voice ready').count() == 1 and pg.get_by_role('radio').count() >= 1)
    go(pg, 'mine'); pg.locator('#own-text').fill('明天下午三點見。'); pg.wait_for_timeout(1500); pg.get_by_role('button', name='Read it with Zhuyin').click(); pg.wait_for_timeout(400); ok('no dead listen button on pasted text', pg.get_by_label('Listen to this sentence').count() == 0); pg.context.close()
    # installed copy: recordings are stored, and work with no connection
    pg = page([TW], sw='allow'); pg.get_by_text('I’m new').click(); pg.wait_for_timeout(9000 + 700 * len(index['packs'])); kept = pg.evaluate("caches.open('voice').then((c) => c.keys()).then((k) => k.length)"); ok('every recording is kept for offline use', kept == len(index['packs']), kept)
    pg.context.set_offline(True); pg.reload(); pg.wait_for_timeout(1500); go(pg, 'dictionary'); box = pg.get_by_role('searchbox'); box = box if box.count() else pg.locator('main input').first; box.fill(word); pg.wait_for_timeout(500)
    n = len(clips()); pg.get_by_label('Listen').first.click(); pg.wait_for_timeout(1500); c = clips()[n:]; ok('offline, a word still plays its recording', len(c) == 1 and c[0]['state'] == 'ended', c); pg.context.close()
print('FAILED: ' + ', '.join(fails) if fails else 'no failures'); sys.exit(bool(fails))
