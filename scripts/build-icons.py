#!/usr/bin/env python3
"""Draws the app icon (步 climbing past a terracotta sun) and exports PNG sizes with Chromium via Playwright."""
import sys, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
f = TTFont(sys.argv[1]); gs = f.getGlyphSet(); g = gs[f.getBestCmap()[ord("步")]]
p = SVGPathPen(gs); g.draw(p); b = BoundsPen(gs); g.draw(b); x0, y0, x1, y1 = b.bounds
def svg(scale, radius):
    k = 512 * scale / max(x1 - x0, y1 - y0); tx = 256 - k * (x0 + x1) / 2; ty = 262 + k * (y0 + y1) / 2
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><clipPath id="c"><rect width="512" height="512" rx="{radius}"/></clipPath></defs><g clip-path="url(#c)"><path fill="#2c7560" d="M0 0h512v512H0Z"/><circle cx="400" cy="112" r="50" fill="#d9774c"/><path fill="#246552" d="M0 356c90-60 170-66 262-24s170 30 250-18v198H0Z"/><path fill="#1c5344" d="M0 436c120-46 210-30 300-8s150 14 212-10v94H0Z"/><path fill="#fffcf3" transform="translate({tx:.1f} {ty:.1f}) scale({k:.4f} {-k:.4f})" d="{p.getCommands()}"/></g></svg>'''
open(root + "/public/icon.svg", "w").write(svg(.62, 112))
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    br = pw.chromium.launch(); pg = br.new_page()
    for name, size, sc, rad in [("icon-192.png", 192, .62, 112), ("icon-512.png", 512, .62, 112), ("icon-maskable-512.png", 512, .5, 0), ("apple-touch-icon.png", 180, .62, 0)]:
        pg.set_viewport_size({"width": size, "height": size}); pg.set_content(f'<style>body{{margin:0}}svg{{display:block;width:{size}px;height:{size}px}}</style>' + svg(sc, rad))
        pg.screenshot(path=f"{root}/public/{name}", omit_background=True)
    br.close()
print("icons written")
