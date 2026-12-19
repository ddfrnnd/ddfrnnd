#!/usr/bin/env python3
"""Draw Nanda's profile pet: a tiny pixel cat that pops up from the
contribution graph, eats falling commit squares, says hi, then puts on
its glasses. Writes pet-light.svg and pet-dark.svg next to this file.

Pure stdlib. Animation is CSS inside the SVG, so it plays when GitHub
renders the README image. No JavaScript, no external assets.
"""
import random
from xml.sax.saxutils import escape
from pathlib import Path

# ---------------------------------------------------------------- cat art
# 22 x 17 pixel grid. K outline, O orange, D dark-orange stripe,
# W cream, P pink. Eyes are drawn separately so they can blink.
CAT = [
    ".KK................KK.",
    "KOOK..............KOOK",
    "KOPOK............KOPOK",
    "KOPPOOK........KOOPPOK",
    ".KOOOOOOKKKKKKOOOOOOK.",
    "KOOOODDOOOOOOOODDOOOOK",
    "KOOOOOOOOOOOOOOOOOOOOK",
    "KOOOOOOOOOOOOOOOOOOOOK",
    "KOOOOOOOOOOOOOOOOOOOOK",
    "KPPPOOOOOOOOOOOOOOPPPK",
    "KOOOOOOOWWWWWWOOOOOOOK",
    "KOOOOOOWWWPPWWOOOOOOOK",
    "KOOOOOOWWKWWKWWOOOOOOK",
    "KOOOOOOOWWWWWWOOOOOOOK",
    ".KOOOOOOOOOOOOOOOOOOK.",
    ".KOOOOOOWWWWWWOOOOOOK.",
    ".KOWOOOOWWWWWWOOOOWOK.",
    "..KKKKKKKKKKKKKKKKKK..",
]
PALETTE = {
    "K": "#3b2f2f",
    "O": "#f4a259",
    "D": "#dd7e3f",
    "W": "#fff3e0",
    "P": "#f7a8b8",
}
PX = 8                      # pixel size
CAT_X, CAT_Y = 212, 66      # top-left of the cat when popped up
EYES = [(4, 7), (16, 7)]    # grid coords of the 2x2 eyes

THEMES = {
    "light": {
        "bg": "#ffffff", "bubble": "#f6f8fa", "border": "#d0d7de",
        "text": "#1f2328", "muted": "#59636e",
        "graph": ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
    },
    "dark": {
        "bg": "#0d1117", "bubble": "#161b22", "border": "#30363d",
        "text": "#e6edf3", "muted": "#9198a1",
        "graph": ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"],
    },
}

MESSAGES = [
    "hi, i'm nanda",
    "i design apps & websites",
    "now learning to build them too",
]


def cat_rects():
    out = []
    for r, row in enumerate(CAT):
        assert len(row) == 22, (r, len(row), row)
        # merge horizontal runs of the same colour into one rect
        c = 0
        while c < len(row):
            ch = row[c]
            if ch == ".":
                c += 1
                continue
            end = c
            while end + 1 < len(row) and row[end + 1] == ch:
                end += 1
            out.append(
                f'<rect x="{CAT_X + c * PX}" y="{CAT_Y + r * PX}" '
                f'width="{(end - c + 1) * PX}" height="{PX}" fill="{PALETTE[ch]}"/>'
            )
            c = end + 1
    return "\n      ".join(out)


def eyes():
    out = []
    for gx, gy in EYES:
        x, y = CAT_X + gx * PX, CAT_Y + gy * PX
        out.append(
            f'<g class="eye" style="transform-origin:{x + PX}px {y + PX}px">'
            f'<rect x="{x}" y="{y}" width="{2 * PX}" height="{2 * PX}" fill="#3b2f2f"/>'
            f'<rect x="{x + 3}" y="{y + 3}" width="5" height="5" fill="#ffffff"/></g>'
        )
    return "\n      ".join(out)


def glasses():
    # frames over both eyes + bridge + temples, slides down for message 3
    y = CAT_Y + EYES[0][1] * PX - 4
    parts = []
    for gx, _ in EYES:
        x = CAT_X + gx * PX - 5
        parts.append(
            f'<rect x="{x}" y="{y}" width="{2 * PX + 10}" height="{2 * PX + 8}" '
            f'rx="7" fill="none" stroke="#3b2f2f" stroke-width="4"/>'
        )
    x1 = CAT_X + EYES[0][0] * PX + 2 * PX + 5
    x2 = CAT_X + EYES[1][0] * PX - 5
    parts.append(
        f'<line x1="{x1}" y1="{y + 8}" x2="{x2}" y2="{y + 8}" '
        f'stroke="#3b2f2f" stroke-width="4"/>'
    )
    parts.append(
        f'<line x1="{CAT_X + 4 * PX - 5}" y1="{y + 6}" x2="{CAT_X + 6}" y2="{y}" '
        f'stroke="#3b2f2f" stroke-width="4"/>'
        f'<line x1="{CAT_X + 18 * PX + 5}" y1="{y + 6}" x2="{CAT_X + 22 * PX - 6}" '
        f'y2="{y}" stroke="#3b2f2f" stroke-width="4"/>'
    )
    return "\n      ".join(parts)


def paw():
    # little cream paw raised at the cat's right side, waving
    x, y = CAT_X + 22 * PX - 6, CAT_Y + 12 * PX
    return (
        f'<g class="paw" style="transform-origin:{x + 14}px {y + 34}px">'
        f'<rect x="{x}" y="{y}" width="30" height="38" rx="13" '
        f'fill="{PALETTE["W"]}" stroke="{PALETTE["K"]}" stroke-width="4"/>'
        f'<circle cx="{x + 15}" cy="{y + 22}" r="6" fill="{PALETTE["P"]}"/>'
        f'<circle cx="{x + 6}" cy="{y + 11}" r="3.4" fill="{PALETTE["P"]}"/>'
        f'<circle cx="{x + 15}" cy="{y + 8}" r="3.4" fill="{PALETTE["P"]}"/>'
        f'<circle cx="{x + 24}" cy="{y + 11}" r="3.4" fill="{PALETTE["P"]}"/></g>'
    )


def whiskers(theme):
    y = CAT_Y + 11 * PX
    lines = []
    for dy, tilt in ((-8, -4), (2, 0), (12, 4)):
        lines.append(
            f'<line x1="{CAT_X - 26}" y1="{y + dy + tilt}" x2="{CAT_X + 18}" '
            f'y2="{y + dy}" stroke="{theme["muted"]}" stroke-width="2.5" '
            f'stroke-linecap="round"/>'
            f'<line x1="{CAT_X + 22 * PX + 26}" y1="{y + dy + tilt}" '
            f'x2="{CAT_X + 22 * PX - 18}" y2="{y + dy}" '
            f'stroke="{theme["muted"]}" stroke-width="2.5" stroke-linecap="round"/>'
        )
    return "\n      ".join(lines)


def graph(theme):
    rng = random.Random(22)  # fixed pattern, same every render
    out = [f'<rect x="0" y="206" width="830" height="54" fill="{theme["bg"]}"/>']
    for row, y in enumerate((214, 234)):
        x = 14
        while x < 800:
            level = rng.choices(range(5), weights=[34, 22, 20, 14, 10])[0]
            out.append(
                f'<rect x="{x}" y="{y}" width="15" height="15" rx="3" '
                f'fill="{theme["graph"][level]}"/>'
            )
            x += 21
    return "\n      ".join(out)


def falling(theme):
    """Commit squares that drop into the cat's mouth, plus +1 pops."""
    mouth_x, mouth_y = CAT_X + 11 * PX - 8, CAT_Y + 11 * PX
    out = []
    for i in range(5):
        start_x = mouth_x + (i - 2) * 46
        colour = theme["graph"][2 + (i % 3)]
        out.append(
            f'<rect class="drop d{i}" x="0" y="0" width="16" height="16" rx="3" '
            f'fill="{colour}" '
            f'style="--sx:{start_x}px;--mx:{mouth_x}px;--my:{mouth_y}px"/>'
        )
        out.append(
            f'<text class="plus p{i}" x="{mouth_x + 26}" y="{mouth_y - 6}" '
            f'fill="{theme["graph"][3]}">+1</text>'
        )
    return "\n      ".join(out)


CSS = """
    text { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .cat { animation: pop 10s ease-in-out infinite; }
    @keyframes pop {
      0%, 6%   { transform: translateY(150px); }
      13%      { transform: translateY(-8px); }
      17%, 84% { transform: translateY(0); }
      90%, 100%{ transform: translateY(150px); }
    }
    .eye { animation: blink 10s infinite; }
    @keyframes blink {
      0%, 24%, 28%, 52%, 56%, 100% { transform: scaleY(1); }
      26%, 54% { transform: scaleY(0.12); }
    }
    .paw { animation: wave 10s ease-in-out infinite; }
    @keyframes wave {
      0%, 15% { transform: rotate(0deg); }
      20% { transform: rotate(-16deg); }
      25% { transform: rotate(10deg); }
      30% { transform: rotate(-16deg); }
      35%, 100% { transform: rotate(0deg); }
    }
    .glasses { animation: glasses 10s ease-in-out infinite; opacity: 0; }
    @keyframes glasses {
      0%, 58% { transform: translateY(-34px); opacity: 0; }
      64%, 84% { transform: translateY(0); opacity: 1; }
      88%, 100% { transform: translateY(-34px); opacity: 0; }
    }
    .bubble { animation: bubble 10s ease-in-out infinite; opacity: 0; }
    @keyframes bubble {
      0%, 11% { opacity: 0; transform: translateY(8px); }
      16%, 84% { opacity: 1; transform: translateY(0); }
      89%, 100% { opacity: 0; }
    }
    .msg { opacity: 0; }
    .m0 { animation: m0 10s infinite; }
    .m1 { animation: m1 10s infinite; }
    .m2 { animation: m2 10s infinite; }
    @keyframes m0 { 0%,13%{opacity:0} 17%,34%{opacity:1} 38%,100%{opacity:0} }
    @keyframes m1 { 0%,38%{opacity:0} 42%,58%{opacity:1} 62%,100%{opacity:0} }
    @keyframes m2 { 0%,62%{opacity:0} 66%,84%{opacity:1} 88%,100%{opacity:0} }
    .drop { opacity: 0; animation: drop 10s ease-in infinite; }
    @keyframes drop {
      0% { transform: translate(var(--sx), -30px) rotate(0deg); opacity: 0; }
      3% { opacity: 1; }
      11% { transform: translate(var(--mx), var(--my)) rotate(70deg) scale(0.55); opacity: 1; }
      12.5%, 100% { transform: translate(var(--mx), var(--my)) scale(0.2); opacity: 0; }
    }
    .plus { opacity: 0; font-size: 17px; font-weight: 700;
            animation: plus 10s ease-out infinite; }
    @keyframes plus {
      0%, 11% { opacity: 0; transform: translateY(0); }
      13% { opacity: 1; }
      19%, 100% { opacity: 0; transform: translateY(-26px); }
    }
    .d0,.p0 { animation-delay: 1.2s; }
    .d1,.p1 { animation-delay: 3.0s; }
    .d2,.p2 { animation-delay: 4.8s; }
    .d3,.p3 { animation-delay: 6.4s; }
    .d4,.p4 { animation-delay: 7.6s; }
"""


def render(theme_name):
    t = THEMES[theme_name]
    msgs = "\n        ".join(
        f'<text class="msg m{i}" x="462" y="112" font-size="21" '
        f'font-weight="700" fill="{t["text"]}">{escape(m)}</text>'
        for i, m in enumerate(MESSAGES)
    )
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="830" height="260" viewBox="0 0 830 260" role="img" aria-label="a tiny pixel cat that eats my commits. it pops up from the contribution graph, says hi, i'm nanda, then puts on its glasses: i design apps and websites, now learning to build them too">
  <title>a tiny pixel cat that eats my commits</title>
  <style>{CSS}  </style>
  <g class="cat">
      {whiskers(t)}
      {cat_rects()}
      {eyes()}
      {paw()}
    <g class="glasses">
      {glasses()}
    </g>
  </g>
  {falling(t)}
  <g class="bubble">
    <rect x="436" y="66" width="372" height="72" rx="16" fill="{t["bubble"]}" stroke="{t["border"]}" stroke-width="1.5"/>
    <path d="M436 104 L410 116 L438 124 Z" fill="{t["bubble"]}" stroke="{t["border"]}" stroke-width="1.5"/>
    <rect x="434" y="100" width="8" height="28" fill="{t["bubble"]}"/>
        {msgs}
  </g>
  {graph(t)}
</svg>
'''


if __name__ == "__main__":
    here = Path(__file__).parent
    for name in THEMES:
        path = here / f"pet-{name}.svg"
        path.write_text(render(name), encoding="utf-8")
        print(f"wrote {path} ({path.stat().st_size} bytes)")
