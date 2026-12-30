#!/usr/bin/env python3
"""Rebuild the generated assets after you add lesson content.

  python3 scripts/build-assets.py --src <folder>

<folder> must hold these open-licensed downloads:
  NotoSansTC.ttf         Noto Sans TC variable (Google Fonts, OFL)
  Iansui.ttf             Iansui (Google Fonts, OFL)
  graphicsZhHant.txt     AnimCJK, Taiwan stroke order (Arphic Public License)
  icons.json             @iconify-json/fluent-emoji-high-contrast (MIT)

Needs: pip install fonttools brotli
New characters still show without this step (the device font is used), but they
will have no stroke-order animation until it is run.
"""
import argparse, glob, json, os, re, subprocess, sys

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
ap = argparse.ArgumentParser(); ap.add_argument("--src", required=True); src = ap.parse_args().src
content = os.path.join(root, "src/content")
text = "".join(open(f, encoding="utf8").read() for f in glob.glob(content + "/*.json") if not f.endswith(("ear-syllables.json", "two-tones.json")))
text += "".join(open(f, encoding="utf8").read() for f in glob.glob(root + "/src/**/*.ts*", recursive=True))
hanzi = set(re.findall(r"[\u3400-\u9fff]", text))
syll = json.load(open(content + "/syllables.json", encoding="utf8"))
hanzi_lessons = hanzi - (set(syll.values()) - set(re.findall(r"[\u3400-\u9fff]", re.sub(r'"[ㄅ-ㄩ]+\d":"."', "", text))))
extra = set("ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙㄧㄨㄩㄚㄛㄜㄝㄞㄟㄠㄡㄢㄣㄤㄥㄦˊˇˋ˙，。、！？：；「」『』（）《》…—～·　亻氵艹宀囗飠辶糸犭灬忄彳丶一")
latin = set(map(chr, range(0x20, 0x7F))) | set("āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü’‘“”–×≥")
os.makedirs(root + "/public/fonts", exist_ok=True)

def subset(inp, out, chars):
    lst = "/tmp/_subset.txt"; open(lst, "w", encoding="utf8").write("".join(sorted(chars)))
    subprocess.check_call([sys.executable, "-m", "fontTools.subset", inp, "--text-file=" + lst, "--flavor=woff2",
                           "--layout-features=*", "--output-file=" + out, "--no-hinting", "--desubroutinize"])
    print(os.path.basename(out), os.path.getsize(out) // 1024, "KB,", len(chars), "characters")

subset(f"{src}/NotoSansTC.ttf", root + "/public/fonts/noto-sans-tc.woff2", hanzi | extra | latin)
subset(f"{src}/Iansui.ttf", root + "/public/fonts/iansui-tc.woff2", hanzi_lessons | extra)
for w in ("Regular", "Medium", "Bold", "ExtraBold"):
    p = f"{src}/AlegreyaSans-{w}.ttf"
    if os.path.exists(p):
        subset(p, root + f"/public/fonts/alegreya-sans-{w.lower()}.woff2", latin | set(map(chr, range(0xA0, 0x100))) | set("…—•→←€"))

strokes = {}
for line in open(f"{src}/graphicsZhHant.txt", encoding="utf8"):
    g = json.loads(line)
    if g["character"] in hanzi_lessons:
        strokes[g["character"]] = {"strokes": g["strokes"], "medians": g["medians"]}
os.makedirs(root + "/public/data", exist_ok=True)
json.dump(strokes, open(root + "/public/data/strokes.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
print("strokes", len(strokes), os.path.getsize(root + "/public/data/strokes.json") // 1024, "KB")

icons = json.load(open(f"{src}/icons.json"))
used = sorted(set(re.findall(r"""["']?(?:icon|pic)["']?\s*[:=]\s*["']([a-z0-9-]+)["']""", text)))
missing = [i for i in used if i not in icons["icons"] and i not in icons.get("aliases", {})]
if missing: print("MISSING ICONS", missing)
out = {}
for i in used:
    k = icons.get("aliases", {}).get(i, {}).get("parent", i)
    if k in icons["icons"]: out[i] = icons["icons"][k]["body"]
json.dump(out, open(content + "/icons.gen.json", "w"), separators=(",", ":"))
print("icons", len(out), os.path.getsize(content + "/icons.gen.json") // 1024, "KB")
