#!/usr/bin/env python3
"""Checks sound, offline use, saving, settings, SRS ratings, skipping and placement in a real browser."""
import json, time
from playwright.sync_api import sync_playwright
URL = "http://127.0.0.1:4173/"
def voice(v): return """(() => { const said = [], dropped = []; window.__said = said; window.__dropped = dropped; const voices = %s; let cancelledAt = -1, tick = 0, free = false; const mc = new MessageChannel(); mc.port1.onmessage = () => { tick++ };
  // Behaves like an iPhone: drops speak() in the same moment as cancel(), and before the first tap.
  const syn = { get speaking(){ return !!this.u }, pending:false, paused:false, getVoices: () => voices, addEventListener(){}, resume(){},
    cancel(){ cancelledAt = tick; mc.port2.postMessage(0); clearTimeout(this.t); if (this.u) { const u = this.u; this.u = null; u.onerror?.({error:'interrupted'}) } },
    speak(u){ if (cancelledAt === tick) { dropped.push('cancel:' + u.text); return } if (!free && !navigator.userActivation.isActive) { dropped.push('gesture:' + u.text); return } free = true; this.u = u; if (u.text.trim()) said.push([u.text, u.voice?.name ?? '', u.lang, u.rate]); setTimeout(() => u.onstart?.(), 5); this.t = setTimeout(() => { this.u = null; u.onend?.() }, 60) } };
  Object.defineProperty(window, 'speechSynthesis', { value: syn, configurable: true }); window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t } }; navigator.audioSession ??= { type: 'auto' } })()""" % json.dumps(v)
TW = {"name": "Meijia", "lang": "zh-TW", "voiceURI": "tw", "default": False}
MIX = [{"name": "Tingting", "lang": "zh-CN", "voiceURI": "cn", "default": True}, {"name": "Sinji", "lang": "zh-HK", "voiceURI": "hk", "default": False}, {"name": "Samantha", "lang": "en-US", "voiceURI": "en", "default": False}]
def store(pg): return pg.evaluate("JSON.parse(localStorage.getItem('xiaobu.progress.v1'))")
def go(pg, h): pg.evaluate("h => { location.hash = h }", h); pg.wait_for_timeout(350)
def ok(name, cond, extra=""): print(("ok   " if cond else "FAIL ") + name, extra if not cond else ""); fails.append(name) if not cond else None
fails = []
with sync_playwright() as p:
    b = p.chromium.launch()
    def page(v=None, sw="block", **k):
        c = b.new_context(viewport={"width": 390, "height": 844}, service_workers=sw, reduced_motion="reduce", **k); pg = c.new_page()
        pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e)))
        c.route('**/audio/index.json', lambda r: r.fulfill(status=404)) # these checks are about the device's own voice
        if v is not None: pg.add_init_script(voice(v))
        pg.goto(URL); pg.wait_for_timeout(700); return pg
    # --- voices
    pg = page(MIX + [TW]); pg.get_by_label("Listen", exact=True).first.click(); pg.wait_for_timeout(100)
    ok("Taiwanese voice preferred over the default one", pg.evaluate("__said.at(-1)")[1:3] == ["Meijia", "zh-TW"], pg.evaluate("__said"))
    ok("no voice warning with a Taiwanese voice", pg.get_by_text("isn’t Taiwanese").count() == 0)
    pg.get_by_text("I’m new").click(); pg.wait_for_timeout(600)
    ok("symbol is spoken when it appears", pg.evaluate("__said.at(-1)[0]") == "玻", pg.evaluate("__said"))
    go(pg, "lesson-d-intro"); n = pg.evaluate("__said.length"); pg.get_by_role("button", name="Play all").click(); pg.wait_for_timeout(3600)
    said = [x[0] for x in pg.evaluate("__said")[n:]]; ok("whole conversation plays in order", len(said) == 8 and said[0].startswith("你好！我叫小美") and said[-1].startswith("沒有啦"), said)
    go(pg, "lesson-c1"); 
    for _ in range(40):
        if pg.get_by_text("What did you hear?").count(): break
        o = pg.locator("[data-opt]")
        if o.count(): o.first.click(); pg.get_by_role("button", name="Check").click()
        elif pg.get_by_text("Match the pairs.").count(): pg.evaluate("""async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));for(let k=0;k<200&&!document.querySelector('[role=status][aria-live]');k++){const a=[...document.querySelectorAll('main .grid button')],L=a.filter((b,i)=>i%2==0&&!b.disabled),R=a.filter((b,i)=>i%2==1&&!b.disabled);if(!L.length){await w(60);continue}const r=R[k%R.length];L[0].click();await w(15);r.click();await w(620)}}""")
        c = pg.get_by_role("button", name="Continue"); c.click() if c.count() else None; pg.wait_for_timeout(120)
    pg.wait_for_timeout(400); ok("listening question plays its sound", pg.get_by_text("What did you hear?").count() == 1 and pg.evaluate("__said.at(-1)[0].length") == 1)
    pg.get_by_role("button", name="Can’t listen now").click(); pg.wait_for_timeout(200); ok("can’t listen: switches to reading", pg.get_by_text("Which one is said this way?").count() == 1)
    go(pg, "prefs"); pg.wait_for_timeout(300); n = pg.evaluate("__said.length"); t = pg.get_by_role("button", name="Test the voice"); t.click(); t.click(); t.click(); pg.wait_for_timeout(500)
    ok("tapping again and again still speaks, and nothing is ever dropped", pg.evaluate("__said.length") > n and pg.evaluate("__dropped") == [], pg.evaluate("__dropped"))
    pg.get_by_role("radio", name="Tingting").click(); pg.wait_for_timeout(400); ok("picking a voice plays it at once and warns if it isn’t Taiwanese", pg.evaluate("__said.at(-1)[1]") == "Tingting" and pg.get_by_text("isn’t Taiwanese").count() == 1)
    ok("Cantonese is never offered", pg.get_by_role("radio", name="Sinji").count() == 0)
    pg.get_by_role("radio", name="Let my device choose").click(); pg.wait_for_timeout(400); ok("device’s choice names only the language", pg.evaluate("__said.at(-1).slice(1, 3)") == ["", "zh-TW"], pg.evaluate("__said.at(-1)"))
    pg.get_by_role("radio", name="Best Taiwanese voice on this device").click(); pg.wait_for_timeout(400); ok("back to the best Taiwanese voice", pg.evaluate("__said.at(-1)[1]") == "Meijia")
    t.click(); pg.wait_for_timeout(20); ok("asks to be heard in silent mode", pg.evaluate("navigator.audioSession.type") == "playback"); pg.wait_for_timeout(200)
    pg.get_by_role("button", name="Can’t hear it?").click(); pg.wait_for_timeout(200); ok("sound check names the voice and what happened", pg.get_by_text("Meijia (Taiwan)").count() == 1 and pg.get_by_text("says it played").count() == 1)
    pg.evaluate("speechSynthesis.speak = () => {}"); pg.get_by_role("button", name="Play a test sentence").click(); pg.wait_for_timeout(2600); ok("sound check admits when the phone refuses", pg.get_by_text("refused to play").count() == 1)
    ok("no page errors (sound)", not pg.errs, pg.errs); pg.context.close()
    pg = page(MIX); ok("only a Mainland voice: says so, and skips Cantonese", pg.get_by_text("isn’t Taiwanese").count() == 1 and pg.get_by_text("Tingting").count() == 1); pg.context.close()
    pg = page([MIX[1], MIX[2]]); pg.wait_for_timeout(200); ok("no Mandarin voice: clear message", pg.get_by_text("No Mandarin voice on this device").count() == 1)
    pg.get_by_text("I speak some Mandarin").click(); pg.wait_for_timeout(300); pg.get_by_role("button", name="Start the test").click(); pg.wait_for_timeout(300)
    ok("no voice: placement test becomes reading", pg.get_by_text("Which symbol makes this sound?").count() == 1 and pg.get_by_label("Play the sound again").count() == 0); pg.context.close()
    # --- picking up where you stopped, building without sound, ear trainer, keyboard
    pg = page([TW]); pg.get_by_text("I’m new").click(); pg.wait_for_timeout(300); go(pg, "lesson-z7"); pg.get_by_role("button", name="Continue").click(); pg.wait_for_timeout(500)
    ok("building plays the syllable and offers a silent way", len(pg.evaluate("__said.at(-1)[0]")) == 1 and pg.get_by_role("button", name="Can’t listen now").count() == 1 and pg.get_by_role("button", name="Can’t hear it?").count() == 1)
    ok("the first tones are filled in", pg.get_by_text("The tone is filled in").count() == 1 and pg.get_by_role("radio").count() == 0)
    pg.get_by_role("button", name="Can’t listen now").click(); pg.wait_for_timeout(200); shown = pg.locator("main span.zh.text-\\[1\\.9rem\\]").count(); pg.wait_for_timeout(2900)
    ok("silent building shows the spelling, then hides it", shown == 1 and pg.get_by_role("button", name="Look again").count() == 1)
    tile = pg.locator("[data-tile]").first; tile.click(); pg.get_by_role("button", name="Check").click(); pg.wait_for_timeout(200); pg.get_by_role("status").get_by_role("button", name="Continue").click(); pg.wait_for_timeout(300)
    pg.get_by_role("button", name="Leave Joining sounds").click(); pg.get_by_role("button", name="Leave", exact=True).click(); pg.wait_for_timeout(200); pg.reload(); pg.wait_for_timeout(600); go(pg, "lesson-z7")
    ok("a lesson can be picked up where it stopped", pg.get_by_text("You stopped at step 3").count() == 1, pg.locator("main").inner_text()[:200]); pg.get_by_role("button", name="Continue where you stopped").click(); pg.wait_for_timeout(300)
    ok("it opens on the same question", pg.get_by_role("progressbar").get_attribute("aria-valuenow") == "2")
    go(pg, "ear-bp"); pg.get_by_role("button", name="Start ten questions").click()
    for k in range(10):
        pg.wait_for_timeout(420); n = pg.evaluate("__said.length"); ok("ear trainer speaks", n > 0) if k == 0 else None
        pg.locator("[data-opt]").first.click(); pg.get_by_role("button", name="Check").click(); pg.wait_for_timeout(80)
        if k == 0: ok("both sounds can be compared after answering", pg.get_by_text("the other one").count() == 1 and pg.get_by_text("what you heard").count() == 1)
        pg.get_by_role("status").get_by_role("button", name="Continue").click()
    pg.wait_for_timeout(300); e = store(pg)["ear"]["bp"]; ok("ear trainer keeps a score for the pair", e["n"] == 10 and pg.get_by_text(f"{e['right']} of 10 right").count() == 1, e)
    go(pg, "drill-type-mine"); pg.get_by_label("Zhuyin keyboard").get_by_role("button", name="ㄅ", exact=True).click(); pg.get_by_role("button", name="Second tone").click(); pg.get_by_role("button", name="Delete").click(); pg.get_by_role("button", name="Space").click()
    pg.keyboard.press("Backspace"); pg.keyboard.press("q"); pg.keyboard.press("6"); ok("a computer keyboard types Zhuyin", pg.get_by_role("button", name="Remove ㄆ").count() == 1 or pg.get_by_role("button", name="Remove ㄅ").count() == 1)
    ok("keyboard keys, tones and delete work", pg.get_by_role("button", name="Check").is_enabled() and pg.locator("[aria-label^=Remove]").count() >= 1)
    ok("Zhuyin can be read by a screen reader", (go(pg, "chart") or pg.locator(".zy[role=img]").first.get_attribute("aria-label")) is not None)
    go(pg, "prefs"); pg.get_by_role("switch", name="Show English").click(); go(pg, "lesson-p-greetings"); pg.wait_for_timeout(200)
    ok("with English off, translations wait for a tap", pg.get_by_role("button", name="Show English").count() == 1); pg.get_by_role("button", name="Show English").click(); ok("and then appear", pg.get_by_role("button", name="Show English").count() == 0)
    ok("no page errors (new parts)", not pg.errs, pg.errs); pg.context.close()
    c = b.new_context(viewport={"width": 390, "height": 664}); pg = c.new_page(); pg.goto(URL); pg.wait_for_timeout(600); ok("both start buttons are visible on a small iPhone", all(pg.get_by_text(t).bounding_box()["y"] < 640 for t in ("I’m new", "I speak some Mandarin"))); c.close()
    # --- saving, skipping, settings
    pg = page([TW]); pg.get_by_role("radio", name="15 min").click(); pg.get_by_text("I’m new").click(); pg.wait_for_timeout(300); go(pg, "learn")
    pg.get_by_role("button", name="ㄍ ㄎ ㄏ").click(); pg.wait_for_timeout(200); ok("locked lesson explains itself", pg.get_by_text("This opens once you pass").count() == 1)
    pg.get_by_role("button", name="Skip ahead to this lesson").click(); pg.wait_for_timeout(500); s = store(pg)
    ok("skip marks earlier lessons as skipped, not passed", s["lessons"] and all(l["how"] == "skipped" for l in s["lessons"].values()) and len(s["lessons"]) == 2, s["lessons"])
    ok("goal saved", s["settings"]["goal"] == 15)
    go(pg, "prefs")
    for l in ["Show Zhuyin", "Show Pinyin"]: pg.get_by_role("switch", name=l).click()
    pg.get_by_role("radio", name="Dark").click(); pg.get_by_role("radio", name="Extra").click(); pg.get_by_role("radio", name="Textbook").click(); pg.wait_for_timeout(250)
    ok("pinyin on, zhuyin off", pg.locator("[aria-label=Preview] .zy").count() == 0 and pg.locator("[aria-label=Preview] .zt-p").count() == 5)
    ok("dark mode and textbook style apply", pg.evaluate("document.documentElement.className") in ("dark kai", "kai dark"))
    pg.reload(); pg.wait_for_timeout(700); s = store(pg)["settings"]
    ok("settings survive a reload", (s["zhuyin"], s["pinyin"], s["theme"], s["size"], s["face"]) == (False, True, "dark", 1.38, "kai"), s)
    ok("no sideways scroll at the largest size", pg.evaluate("document.documentElement.scrollWidth <= innerWidth"))
    with pg.expect_download() as d: pg.get_by_role("button", name="Export").click()
    path = d.value.path(); raw = open(path).read(); ok("export writes a readable file", json.loads(raw)["v"] == 1)
    # --- flashcards
    go(pg, "cards-chars"); pg.get_by_role("button", name="Show answer").last.click(); pg.wait_for_timeout(150)
    labels = [pg.get_by_role("button", name=x).inner_text() for x in ("Again", "Hard", "Good", "Easy")]; ok("ratings show their intervals", labels == ["Again\n1 min", "Hard\n6 min", "Good\n10 min", "Easy\n4 days"], labels)
    pg.get_by_role("button", name="Easy").click(); pg.wait_for_timeout(100); pg.keyboard.press("Space"); pg.wait_for_timeout(100); pg.keyboard.press("1"); pg.wait_for_timeout(300); cs = store(pg)["cards"]
    ok("Easy waits 4 days, Again comes back in a minute", sorted(c["state"] for c in cs.values()) == ["learning", "review"] and [c["ivl"] for c in cs.values() if c["state"] == "review"] == [4], cs)
    # --- reset and import
    go(pg, "prefs"); pg.get_by_role("button", name="Reset").click(); pg.get_by_role("button", name="Erase everything").click(); pg.wait_for_timeout(400); s = store(pg)
    ok("reset clears progress and returns to the welcome screen", not s["lessons"] and not s["cards"] and pg.get_by_text("step by step").count() == 1)
    pg.get_by_text("I’m new").click(); go(pg, "prefs"); pg.set_input_files("#import-file", path); pg.wait_for_timeout(400); ok("import restores lessons", len(store(pg)["lessons"]) == 2)
    pg.set_input_files("#import-file", {"name": "x.json", "mimeType": "application/json", "buffer": b"{\"a\":1}"}); pg.wait_for_timeout(300); ok("a wrong file is refused", pg.get_by_text("Nothing was changed").count() == 1 and len(store(pg)["lessons"]) == 2)
    # --- dictionary
    go(pg, "dictionary")
    for q, want in [("water", "水"), ("水", "水"), ("ㄕㄨㄟˇ", "水"), ("shui", "水"), ("shuǐ", "水"), ("shui3", "水"), ("bubble tea", "珍珠奶茶"), ("jieyun", "捷運"), ("ㄐㄧㄝˊㄩㄣˋ", "捷運"), ("thank you", "謝謝"), ("nǚ’ér", "女兒"), ("to eat", "吃"), ("lèsè", "垃圾"), ("bathroom", "廁所"), ("platform", "月台")]:
        pg.fill("#dict-search", q); pg.wait_for_timeout(180); got = pg.evaluate("document.querySelector('ul li .zt-row')?.textContent ?? ''"); ok(f"search {q}", got == want, got)
    pg.fill("#dict-search", "xyzzy"); pg.wait_for_timeout(150); ok("no result says so", pg.get_by_text("No match for").count() == 1)
    pg.fill("#dict-search", "landlord"); pg.wait_for_timeout(900); ok("the big dictionary answers beyond the course", pg.get_by_text("Beyond the course").count() == 1 and pg.get_by_text("房東").count() >= 1)
    pg.get_by_text("房東").first.click(); pg.wait_for_timeout(200); pg.get_by_role("button", name="Add to my reviews").click(); pg.wait_for_timeout(300); pg.reload(); pg.wait_for_timeout(600); ok("a saved word is still there after a reload", store(pg)["mine"].get("房東", {}).get("py") == "fang2 dong1")
    go(pg, "cards-due"); ok("and it can be reviewed", pg.locator(".cell-box").count() == 2)
    go(pg, "read"); pg.get_by_role("button", name="Read your own text").click(); pg.wait_for_timeout(400); pg.get_by_role("button", name="Try an example").click(); pg.get_by_role("button", name="Read it with Zhuyin").click(); pg.wait_for_timeout(300)
    ok("own text gets Zhuyin on every character", pg.evaluate("[...document.querySelectorAll('main .hz')].every(h => h.querySelector('.zy'))") and pg.locator("main .hz").count() > 40)
    pg.get_by_text("悠遊卡").count() or None; pg.locator("main button.zt-w", has_text="悠").first.click(); pg.wait_for_timeout(200); ok("tapping a word shows its meaning", pg.get_by_text("EasyCard").count() == 1); pg.keyboard.press("Escape")
    pg.reload(); pg.wait_for_timeout(600); ok("the pasted text is kept on the device only", "悠遊卡" in pg.locator("#own-text").input_value() and "悠遊卡" not in json.dumps(store(pg), ensure_ascii=False))
    # --- today, the story, a note
    go(pg, "home"); ok("home gives one thing to do next", pg.locator("section[aria-label=Today] [data-primary]").count() == 1 and pg.get_by_role("button", name="Another one").count() == 1)
    now = store(pg); now["lessons"].update({k: {"best": 1, "times": 1, "at": 1, "how": "passed"} for k in ("z1", "c22")}); go(pg, "prefs"); pg.set_input_files("#import-file", {"name": "p.json", "mimeType": "application/json", "buffer": json.dumps(now).encode()}); pg.wait_for_timeout(400)
    go(pg, "tales"); ok("the first episode is open and later ones say when they open", pg.get_by_role("button", name="1. The cat at the door").is_enabled() and pg.get_by_text("Opens after the lesson").count() == 11)
    pg.get_by_role("button", name="1. The cat at the door").click(); pg.wait_for_timeout(300); ok("an episode starts without Zhuyin", pg.locator("main .zy").count() == 0); pg.get_by_role("button", name="Continue").click(); pg.wait_for_timeout(200)
    ok("the text can be shown again during its question", pg.get_by_role("button", name="Show the text").count() == 1); pg.locator("[data-opt]", has_text="cold, rainy").click(); pg.get_by_role("button", name="Check").click(); pg.wait_for_timeout(150); pg.get_by_role("status").get_by_role("button", name="Continue").click(); pg.wait_for_timeout(300)
    ok("finishing an episode is remembered", pg.get_by_text("You read episode 1").count() == 1 and "1" in store(pg)["tales"])
    go(pg, "write"); pg.fill("#note-from", "小明"); pg.fill("#note-text", "記得還我錢！\n這條路很長。"); pg.get_by_role("button", name="Check the Zhuyin").click(); pg.wait_for_timeout(300)
    pg.locator("main button.zt-w", has_text="長").click(); pg.wait_for_timeout(200); ok("a wrong reading can be corrected", pg.get_by_role("radio").count() == 2); pg.get_by_role("radio").nth(1).click(); pg.wait_for_timeout(200)
    pg.get_by_role("button", name="It looks right").click(); pg.wait_for_timeout(300); link = pg.locator("textarea").input_value(); ok("the note becomes a link", "#note/" in link, link)
    c2 = b.new_context(viewport={"width": 390, "height": 844}); p2 = c2.new_page(); p2.goto(link.replace(link.split("#")[0], URL)); p2.wait_for_timeout(1500); t2 = p2.locator("main").inner_text()
    ok("someone who never opened the app can read it", p2.get_by_text("A note from 小明").count() == 1 and p2.locator("main .zy").count() >= 9, t2); ok("with the corrected reading", "ㄓㄤˇ" in p2.evaluate("[...document.querySelectorAll('main .zy')].map(z => z.getAttribute('aria-label')).join(' ')")); c2.close()
    go(pg, "mine"); pg.fill("#own-text", "小步:" + link.split("#note/")[1]); pg.wait_for_timeout(900); ok("a pasted note code opens too", pg.get_by_text("A note from 小明").count() == 1)
    go(pg, "note/1garbage"); pg.wait_for_timeout(500); ok("a broken note says so", pg.get_by_text("This note can’t be opened").count() == 1)
    go(pg, "nonsense"); ok("unknown address has a way home", pg.get_by_text("Go home").count() == 1)
    ok("no page errors (features)", not pg.errs, pg.errs); pg.context.close()
    # --- timed challenge
    pg = page([]); pg.get_by_text("I’m new").click(); go(pg, "drill-timed-chars"); t = time.time()
    while time.time() - t < 66 and not pg.get_by_text("right in 60 seconds").count():
        o = pg.locator("[data-opt]:not(:disabled)"); 
        try: o.first.click(timeout=300)
        except Exception: pg.wait_for_timeout(80)
    ok("timed challenge ends and records a score", pg.get_by_text("right in 60 seconds").count() == 1 and store(pg)["best"]["timed"] >= 0); ok("no page errors (timed)", not pg.errs, pg.errs); pg.context.close()
    # --- offline
    pg = page(None, sw="allow"); pg.evaluate("navigator.serviceWorker.ready.then(() => 1)"); pg.wait_for_timeout(2500); pg.context.set_offline(True); pg.reload(); pg.wait_for_timeout(900)
    ok("opens offline", pg.get_by_text("I’m new").count() == 1); pg.get_by_text("I’m new").click(); go(pg, "trace"); pg.wait_for_timeout(700); ok("stroke order works offline", pg.locator("svg path[clip-path], svg clipPath").count() > 0)
    ok("fonts work offline", pg.evaluate("Promise.all(['XB Sans TC','XB Kai TC','XB Text'].map(f => document.fonts.load(`20px \"${f}\"`, f === 'XB Text' ? 'a' : '我'))).then(r => r.every(x => x.length > 0), () => false)"))
    m = json.loads(pg.evaluate("caches.keys().then(async ks => { for (const k of ks) { const c = await caches.open(k); const r = (await c.keys()).find(r => r.url.includes('manifest.webmanifest')); if (r) return (await c.match(r)).text() } return '{}' })") or "{}"); ok("manifest is installable", m.get("display") == "standalone" and any(i["sizes"] == "512x512" for i in m.get("icons", [])), m)
    b.close()
print("\nfailures:", fails); raise SystemExit(bool(fails))
