#!/usr/bin/env python3
"""The tiny pixel cat at the top of github.com/ddfrnnd.

It reads the public contribution graph, then draws the cat twice, as
pet-light.svg and pet-dark.svg; the README shows the one matching the
visitor's GitHub theme. The cat naps with just its ears showing until a
commit drops in, pops up and gulps the next one, then talks word by word
in a pixel speech bubble: "hi, i'm nanda / i design apps / learning to
build". Its glasses drop on for the last line, it hops, blinks while you
read, and ducks back down for a nap. The status panel shows mood, how
much it ate this week, the streak, and its age.

CSS animation only, no scripts, 12 second loop. Reduced-motion visitors
see the finished picture standing still. Standard library only; run it
again (or from a GitHub Action with GITHUB_TOKEN set) to refresh the
numbers.
"""
import datetime as dt
import json
import os
import re
import urllib.request
from pathlib import Path
from xml.sax.saxutils import escape

USER = "ddfrnnd"
JOINED = dt.date(2023, 8, 29)  # the day the account was made: the cat's birthday
HERE = Path(__file__).parent

# palette: navy sky screen, orange cat, orange commit tiles
PAPER, NAVY, ACCENT = "#F5F8FD", "#0A182F", "#E85D04"
SKY, INK, SHADE = "#12275A", "#0A1B55", "#061238"
DOT, CLOUD = "#2A4A96", "#33549F"
TILE, CREAM = "#F87014", "#FFE8C2"
THEMES = {
    "light": {"card": PAPER, "edge": "#DBE6F5", "accent": ACCENT, "text": NAVY,
              "soft": "#5B6B86", "empty": "#C9D8F2", "bezel": NAVY},
    "dark": {"card": NAVY, "edge": "#1F2E4A", "accent": "#FF8A3D", "text": "#DBE6F5",
             "soft": "#8C9DBA", "empty": "#2C3D5E", "bezel": "#2C3D5E"},
}

# ------------------------------------------------------------------- data
def from_api(token):
    """Inside a GitHub Action: the GraphQL API, which doesn't change shape."""
    query = ("query($login:String!){user(login:$login){contributionsCollection"
             "{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}")
    req = urllib.request.Request(
        "https://api.github.com/graphql",
        data=json.dumps({"query": query, "variables": {"login": USER}}).encode(),
        headers={"Authorization": f"bearer {token}", "User-Agent": "profile-pet/1.0"})
    weeks = json.load(urllib.request.urlopen(req, timeout=30))[
        "data"]["user"]["contributionsCollection"]["contributionCalendar"]["weeks"]
    return {d["date"]: d["contributionCount"]
            for w in weeks for d in w["contributionDays"]}


def from_page():
    """Anywhere else: the public contribution graph on the profile page."""
    req = urllib.request.Request(f"https://github.com/users/{USER}/contributions",
                                 headers={"User-Agent": "profile-pet/1.0"})
    html = urllib.request.urlopen(req, timeout=30).read().decode()
    ids = {i: d for d, i in re.findall(
        r'data-date="(\d{4}-\d\d-\d\d)" id="(contribution-day-component-[\d-]+)"', html)}
    days = {}
    for i, text in re.findall(
            r'<tool-tip[^>]*for="(contribution-day-component-[\d-]+)"[^>]*>([^<]*)</tool-tip>',
            html):
        if i in ids:
            m = re.match(r"\s*(\d[\d,]*)", text)
            days[ids[i]] = int(m.group(1).replace(",", "")) if m else 0
    return days


def calendar():
    token = os.environ.get("GITHUB_TOKEN")
    days = from_api(token) if token else from_page()
    if len(days) < 300:  # shape changed: keep the last pet rather than draw wrong numbers
        raise SystemExit(f"read only {len(days)} days, so the pet stays as it is")
    return sorted(days.items())


def stats(cal):
    today = dt.date.fromisoformat(cal[-1][0])
    streak = 0
    for k, (_, c) in enumerate(reversed(cal)):
        if c:
            streak += 1
        elif k:  # nothing yet today still counts the streak up to yesterday
            break
    return {"week": sum(c for _, c in cal[-7:]), "streak": streak,
            "age": (today - JOINED).days}


def plural(n, word):
    return f"{n:,} {word}" + ("" if n == 1 else "s")


# -------------------------------------------------------------------- cat
# 26 x 26 pixel grid, sitting cat with both paws up. K outline, O orange,
# D stripe, W cream, P pink. Eyes and mouth are overlays so they can move.
CAT = [
    "..KK..................KK..",
    ".KOOK................KOOK.",
    ".KOPOK..............KOPOK.",
    ".KOPPOOK..........KOOPPOK.",
    ".KOOOOOOOKKKKKKKKOOOOOOOK.",
    "..KOOOODDOOOOOOOODDOOOOK..",
    "..KOOOOOOOOOOOOOOOOOOOOK..",
    "..KOOOOOOOOOOOOOOOOOOOOK..",
    "..KPPPOOOOOOOOOOOOOOPPPK..",
    ".KKOOOOOOOWWWWWWOOOOOOOKK.",
    "..KOOOOOOWWWPPWWOOOOOOOK..",
    "..KOOOOOOWWKWWKWWOOOOOOK..",
    "..KOOOOOOOWWWWWWOOOOOOOK..",
    "...KOOOOOOOOOOOOOOOOOOK...",
    "..KOOOOOOOOOOOOOOOOOOOOK..",
    "..KOOOOOOOWWWWWWOOOOOOOK..",
    "..KOOOOOOWWWWWWWWOOOOOOK..",
    "..KOOOOOOWWWWWWWWOOOOOOK..",
    "..KOOOOOOWWWWWWWWOOOOOOK..",
    "..KOOOOOOOWWWWWWOOOOOOOK..",
    ".KOOOOOOOOOOOOOOOOOOOOOOK.",
    ".KOOOWWWOOOOOOOOOOOOWWOOOK",
    ".KOWWWWWKOOOOOOOOOOKWWWWOK",
    "..KKKKKKKOOOOOOOOOOKKKKKK.",
    "........KOOOOOOOOOOK......",
    ".........KKKKKKKKKK.......",
]
PALETTE = {"K": "#3B2F2F", "O": "#F4A259", "D": "#DD7E3F",
           "W": "#FFF3E0", "P": "#F7A8B8"}
PX = 7                       # one cat pixel, in display px
EYES = [(6, 7), (18, 7)]     # grid coords of the 2x2 eyes
MOUTH = (13, 11)             # grid coords, centre of the muzzle


def cat_rects(x0, y0):
    out = []
    for r, row in enumerate(CAT):
        assert len(row) == 26, (r, len(row), row)
        c = 0
        while c < len(row):
            ch = row[c]
            if ch == ".":
                c += 1
                continue
            end = c
            while end + 1 < len(row) and row[end + 1] == ch:
                end += 1
            out.append(f'<rect x="{x0 + c * PX}" y="{y0 + r * PX}" '
                       f'width="{(end - c + 1) * PX}" height="{PX}" fill="{PALETTE[ch]}"/>')
            c = end + 1
    return "".join(out)


def face(x0, y0, kind):
    """kind: open / blink / happy eyes, plus the talking mouth."""
    out = []
    for gx, gy in EYES:
        x, y = x0 + gx * PX, y0 + gy * PX
        if kind == "open":
            out.append(f'<rect x="{x}" y="{y}" width="{2 * PX}" height="{2 * PX}" fill="#3B2F2F"/>'
                       f'<rect x="{x + 3}" y="{y + 3}" width="4" height="4" fill="#FFFFFF"/>')
        elif kind == "blink":
            out.append(f'<rect x="{x}" y="{y + PX}" width="{2 * PX}" height="4" fill="#3B2F2F"/>')
        elif kind == "happy":  # ^ ^
            for dx, dy in ((0, 1), (1, 0), (2, 1)):
                out.append(f'<rect x="{x + dx * 5 - 2}" y="{y + dy * 5}" width="6" height="5" fill="#3B2F2F"/>')
    if kind == "talk":
        mx, my = x0 + MOUTH[0] * PX, y0 + MOUTH[1] * PX
        out.append(f'<rect x="{mx - 7}" y="{my - 2}" width="14" height="12" rx="6" fill="#7A3B2E"/>'
                   f'<rect x="{mx - 4}" y="{my + 4}" width="8" height="5" rx="2" fill="#F7A8B8"/>')
    return "".join(out)


def glasses(x0, y0):
    y = y0 + EYES[0][1] * PX - 4
    parts = []
    for gx, _ in EYES:
        x = x0 + gx * PX - 5
        parts.append(f'<rect x="{x}" y="{y}" width="{2 * PX + 10}" height="{2 * PX + 8}" rx="7" '
                     f'fill="none" stroke="#3B2F2F" stroke-width="4"/>')
    x1 = x0 + EYES[0][0] * PX + 2 * PX + 5
    x2 = x0 + EYES[1][0] * PX - 5
    parts.append(f'<line x1="{x1}" y1="{y + 8}" x2="{x2}" y2="{y + 8}" stroke="#3B2F2F" stroke-width="4"/>'
                 f'<line x1="{x0 + 6 * PX - 5}" y1="{y + 6}" x2="{x0 + 2 * PX}" y2="{y}" stroke="#3B2F2F" stroke-width="4"/>'
                 f'<line x1="{x0 + 20 * PX + 5}" y1="{y + 6}" x2="{x0 + 24 * PX}" y2="{y}" stroke="#3B2F2F" stroke-width="4"/>')
    return "".join(parts)


def paws(x0, y0):
    """Both front paws raised beside its cheeks."""
    out = []
    for x, ang in ((x0 - 8, -14), (x0 + 26 * PX - 22, 14)):
        y = y0 + 6 * PX
        out.append(
            f'<g transform="rotate({ang} {x + 15} {y + 40})">'
            f'<rect x="{x}" y="{y}" width="30" height="42" rx="14" '
            f'fill="{PALETTE["W"]}" stroke="{PALETTE["K"]}" stroke-width="4"/>'
            f'<circle cx="{x + 15}" cy="{y + 25}" r="6" fill="{PALETTE["P"]}"/>'
            f'<circle cx="{x + 6}" cy="{y + 13}" r="3.4" fill="{PALETTE["P"]}"/>'
            f'<circle cx="{x + 15}" cy="{y + 10}" r="3.4" fill="{PALETTE["P"]}"/>'
            f'<circle cx="{x + 24}" cy="{y + 13}" r="3.4" fill="{PALETTE["P"]}"/></g>')
    return "".join(out)


# ------------------------------------------------------------- pixel font
# tiny 9-row font for the bubble: 2 ascender, 5 x-height, 2 descender
GLYPHS = {
    "a": ["....", "....", ".##.", "...#", ".###", "#..#", ".###", "....", "...."],
    "b": ["#...", "#...", "###.", "#..#", "#..#", "#..#", "###.", "....", "...."],
    "d": ["...#", "...#", ".###", "#..#", "#..#", "#..#", ".###", "....", "...."],
    "e": ["....", "....", ".##.", "#..#", "####", "#...", ".###", "....", "...."],
    "g": ["....", "....", ".###", "#..#", "#..#", "#..#", ".###", "...#", ".##."],
    "h": ["#...", "#...", "###.", "#..#", "#..#", "#..#", "#..#", "....", "...."],
    "i": ["#", ".", "#", "#", "#", "#", "#", ".", "."],
    "m": [".....", ".....", "##.#.", "#.#.#", "#.#.#", "#.#.#", "#.#.#", ".....", "....."],
    "l": ["#", "#", "#", "#", "#", "#", "##", ".", "."],
    "n": ["....", "....", "###.", "#..#", "#..#", "#..#", "#..#", "....", "...."],
    "o": ["....", "....", ".##.", "#..#", "#..#", "#..#", ".##.", "....", "...."],
    "p": ["....", "....", "###.", "#..#", "#..#", "#..#", "###.", "#...", "#..."],
    "r": ["....", "....", "#.##", "##..", "#...", "#...", "#...", "....", "...."],
    "s": ["....", "....", ".###", "#...", ".##.", "...#", "###.", "....", "...."],
    "t": ["...", ".#.", "###", ".#.", ".#.", ".#.", ".##", "...", "..."],
    "u": ["....", "....", "#..#", "#..#", "#..#", "#..#", ".###", "....", "...."],
    "z": ["....", "....", "####", "...#", "..#.", ".#..", "####", "....", "...."],
    "+": [".....", ".....", "..#..", "..#..", "#####", "..#..", "..#..", ".....", "....."],
    "1": [".#.", "##.", ".#.", ".#.", ".#.", ".#.", "###", "...", "..."],
    ",": [".", ".", ".", ".", ".", ".", "#", "#", "."],
    "'": ["#", "#", ".", ".", ".", ".", ".", ".", "."],
}
U, SPACE, PITCH = 3, 3, 11  # bubble pixel, columns between words, rows between lines
CLOUDS = ["...##...", ".#####..", "########"]


def wordw(w):
    return sum(len(GLYPHS[c][0]) for c in w) + len(w) - 1


def pixword(w, x0, y0, u=U):
    out, col = [], 0
    for ch in w:
        gl, gw = GLYPHS[ch], len(GLYPHS[ch][0])
        for r, row in enumerate(gl):
            c = 0
            while c < gw:
                if row[c] != "#":
                    c += 1
                    continue
                s = c
                while c < gw and row[c] == "#":
                    c += 1
                out.append(f'<rect x="{x0 + (col + s) * u}" y="{y0 + r * u}" '
                           f'width="{(c - s) * u}" height="{u}"/>')
        col += gw + 1
    return "".join(out)


def bubble_cells(fw, fh, tail=4):
    """Pixel speech bubble: stepped corners, stepped tail on the left."""
    L = tail + 1
    fill = {(c, r) for r in range(1, fh + 1) for c in range(L, L + fw)}
    fill -= {(L, 1), (L + fw - 1, 1), (L, fh), (L + fw - 1, fh)}
    rt = fh - 5
    for i in range(tail):
        fill |= {(c, rt + i) for c in range(L - 1 - i, L)}
    edge = {(c + dc, r + dr) for (c, r) in fill
            for dc, dr in ((1, 0), (-1, 0), (0, 1), (0, -1))} - fill
    return fill, edge, L, rt + tail - 1


def cell_rects(cells, x0, y0, col=None, u=U):
    rows = {}
    for (c, r) in cells:
        rows.setdefault(r, []).append(c)
    fill = f' fill="{col}"' if col else ""
    out = []
    for r, cs in sorted(rows.items()):
        cs.sort()
        s = prev = cs[0]
        for c in cs[1:] + [None]:
            if c is not None and c == prev + 1:
                prev = c
                continue
            out.append(f'<rect x="{x0 + s * u}" y="{y0 + r * u}" '
                       f'width="{(prev - s + 1) * u}" height="{u}"{fill}/>')
            if c is not None:
                s = prev = c
    return "".join(out)


CYCLE = 12.0
POP = "animation-timing-function:cubic-bezier(.3,1.5,.5,1)"
SPRING = "animation-timing-function:cubic-bezier(.3,1.6,.5,1)"
BOUNCE = "animation-timing-function:cubic-bezier(.3,0,.4,1)"
SWAY = "animation-timing-function:cubic-bezier(.45,0,.55,1)"
FALL = "animation-timing-function:cubic-bezier(.5,0,.9,.6)"
DUCK = "animation-timing-function:cubic-bezier(.5,0,.85,.4)"
OUT = "animation-timing-function:ease-out"
AWAY = "animation-timing-function:cubic-bezier(.55,0,1,.45)"

CSS = """
.lbl{font:600 11px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.14em;fill:@ACCENT}
.k{font:500 10.5px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.1em;fill:@ACCENT}
.v{font:400 13px ui-monospace,Menlo,Consolas,monospace;fill:@TEXT}
.cap{font:400 14px system-ui,-apple-system,sans-serif;fill:@SOFT}
@keyframes breathe{0%,100%{transform:translateY(0)}50%{transform:translateY(-@PIXpx)}}
.br{animation:breathe 1.4s steps(1,end) infinite}
.z{opacity:0;animation:z 1.5s ease-out infinite}
@keyframes z{0%{opacity:0;transform:translate(0,0)}25%{opacity:1}100%{opacity:0;transform:translate(12px,-30px)}}
@keyframes drift{from{transform:translateX(-12px)}to{transform:translateX(12px)}}
.cl{animation:drift 6s ease-in-out infinite alternate}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
"""


def draw(theme, st):
    W, H = 830, 330
    sx, sy, sw, sh = 28, 54, 470, 250
    ground = sy + sh
    cat_h = len(CAT) * PX
    hx, hy = sx + 16, ground - cat_h + 1
    mouth = (hx + MOUTH[0] * PX, hy + MOUTH[1] * PX)
    crown = hx + 13 * PX
    pivot = f"transform-origin:{crown}px {ground}px"
    DOWN = cat_h - 4 * PX  # napping: just ears and the top of its head show

    # the story, in seconds: nap, commit drops, pop up, gulp, talk, glasses, hop, nap
    T_WAKE, T_BUB, T_GLASS, T_HOP, T_OUT, T_SLEEP = 1.4, 2.35, 5.55, 7.3, 10.9, 11.3
    T_DOWN = T_SLEEP + .45
    FALLS = [(0.85, -36), (1.55, 44)]
    LINES = [[("hi,", 2.55, 1), ("i'm", 2.9, 1), ("nanda", 3.25, 2)],
             [("i", 4.15, 1), ("design", 4.45, 2), ("apps", 4.95, 1)],
             [("learning", 6.05, 2), ("to", 6.5, 1), ("build", 6.8, 1)]]
    asleep, awake = [(0, T_WAKE), (T_SLEEP, CYCLE)], [(T_WAKE, T_SLEEP)]
    chatter = [(1.8, 2.04)] + [(t + .04 + j * .12, t + .04 + j * .12 + .085)
                               for line in LINES for _, t, n in line for j in range(n)]
    blinks = [(0, 1.62), (4.0, 4.12), (8.6, 8.72), (9.9, 10.02), (11.2, CYCLE)]
    happy = [(2.06, 2.5), (3.25, 3.75), (T_HOP, T_HOP + .7)]

    kf = {}

    def track(*stops):
        body = "".join(f"{t / CYCLE * 100:.3f}%{{{css}}}" for t, css in stops)
        return f"animation:{kf.setdefault(body, f'k{len(kf)}')} {CYCLE:g}s linear infinite"

    def shown(*spans):
        cuts = {0: 0}
        for a, b_ in spans:
            cuts[a] = 1
            if b_ < CYCLE:
                cuts[b_] = 0
        pts = sorted(cuts.items())
        pts.append((CYCLE, pts[-1][1]))
        return track(*[(t, f"opacity:{v};animation-timing-function:step-end")
                       for t, v in pts])

    def between(spans):
        out, t = [], 0
        for a, b_ in sorted(spans):
            if a > t:
                out.append((t, a))
            t = max(t, b_)
        return out + ([(t, CYCLE)] if t < CYCLE else [])

    def ty(px, ease=""):
        return f"transform:translateY({px}px)" + (f";{ease}" if ease else "")

    def rot(deg, ease=""):
        return f"transform:rotate({deg}deg)" + (f";{ease}" if ease else "")

    css = CSS
    for k in ("accent", "text", "soft"):
        css = css.replace("@" + k.upper(), theme[k])
    css = css.replace("@PIX", str(PX)).replace("\n", "")

    # the screen: stepped pixel corners, navy dotted sky, drifting clouds
    notch = 6
    frame = (f'M{sx + notch} {sy}H{sx + sw - notch}V{sy + notch}H{sx + sw}V{sy + sh - notch}'
             f'H{sx + sw - notch}V{sy + sh}H{sx + notch}V{sy + sh - notch}H{sx}V{sy + notch}'
             f'H{sx + notch}Z')
    b = [f'<rect x=".5" y=".5" width="{W - 1}" height="{H - 1}" rx="16" '
         f'fill="{theme["card"]}" stroke="{theme["edge"]}"/>',
         '<text class="lbl" x="28" y="38">TINY CAT</text>',
         f'<defs><pattern id="sd" width="16" height="16" patternUnits="userSpaceOnUse" '
         f'x="{sx + 7}" y="{sy + 7}"><rect width="2" height="2" fill="{DOT}"/></pattern>'
         f'<clipPath id="scr"><path d="{frame}"/></clipPath></defs>',
         f'<path d="{frame}" fill="{SKY}"/>',
         f'<g clip-path="url(#scr)"><rect x="{sx}" y="{sy}" width="{sw}" height="{sh}" fill="url(#sd)"/>']
    cloud = {(i, j) for j, row in enumerate(CLOUDS) for i, ch in enumerate(row) if ch == "#"}
    for cx, cy, dl in [(sx + 22, sy + 14, 0), (sx + 330, sy + 10, -3)]:
        b.append(f'<g class="cl" style="animation-delay:{dl}s" shape-rendering="crispEdges">'
                 f'{cell_rects(cloud, cx, cy, CLOUD, 6)}</g>')

    def commit(t, dx, x, y):
        fall = track((0, f"opacity:0;transform:translate({dx}px,-150px)"),
                     (t, f"opacity:0;transform:translate({dx}px,-150px);{FALL}"),
                     (t + .033, f"opacity:1;{FALL}"),
                     (t + .4675, f"opacity:1;transform:translate(0,0);{FALL}"),
                     (t + .55, "opacity:0;transform:translate(0,4px)"),
                     (CYCLE, "opacity:0;transform:translate(0,4px)"))
        return (f'<g style="opacity:0;{fall}" shape-rendering="crispEdges">'
                f'<rect x="{round(x - 7)}" y="{round(y - 14)}" width="14" height="14" fill="{TILE}"/>'
                f'<rect x="{round(x - 3)}" y="{round(y - 8)}" width="6" height="2" fill="{CREAM}"/></g>')

    def plus(t, x, y):
        s = t + .47
        rise = track((0, "opacity:0;transform:translateY(4px)"),
                     (s, f"opacity:0;transform:translateY(4px);{OUT}"),
                     (s + .18, f"opacity:1;{OUT}"),
                     (s + .9, "opacity:0;transform:translateY(-22px)"),
                     (CYCLE, "opacity:0;transform:translateY(-22px)"))
        return (f'<g fill="{TILE}" shape-rendering="crispEdges" style="opacity:0;{rise}">'
                f'{pixword("+1", round(x), round(y) - 14, 2)}</g>')

    # asleep: pixel z's float up off its ears
    zx, zy = round(crown + 30), ground - 34
    zs = "".join(f'<g class="z" style="animation-delay:{k * 0.5:.1f}s" fill="#FFFFFF" '
                 f'shape-rendering="crispEdges">{pixword("z", zx + k * 3, zy - k * 4, 2)}</g>'
                 for k in range(3))
    b.append(f'<g style="opacity:0;{shown((0, T_WAKE - .3), (T_DOWN, CYCLE))}">{zs}</g>')

    # the cat: movement, sway, breathing in layers; face states and glasses ride along
    def bumps(*ts):
        return [s for t in ts for s in ((t, ty(0, BOUNCE)), (t + .1, ty(-PX, BOUNCE)),
                                        (t + .22, ty(0)))]

    moves = track((0, ty(DOWN)), (T_WAKE, ty(DOWN, POP)), (T_WAKE + .5, ty(0)),
                  (2.02, ty(0, BOUNCE)), (2.14, ty(-2 * PX, BOUNCE)), (2.32, ty(0)),
                  *bumps(2.55, 2.9, 3.25, 4.45, 4.95),
                  (T_GLASS + .42, ty(0, BOUNCE)), (T_GLASS + .52, ty(PX, BOUNCE)),
                  (T_GLASS + .72, ty(0)),
                  *bumps(6.05, 6.5, 6.8),
                  (T_HOP, ty(0, BOUNCE)), (T_HOP + .24, ty(-5 * PX, BOUNCE)),
                  (T_HOP + .6, ty(0, BOUNCE)), (T_HOP + .74, ty(-2 * PX, BOUNCE)),
                  (T_HOP + .95, ty(0)),
                  (T_SLEEP, ty(0, DUCK)), (T_DOWN, ty(DOWN)), (CYCLE, ty(DOWN)))
    sway = track((0, rot(0)), (2.45, rot(0, SWAY)), (2.74, rot(-3, SWAY)),
                 (3.03, rot(3, SWAY)), (3.32, rot(-3, SWAY)), (3.61, rot(3, SWAY)),
                 (3.9, rot(0)),
                 (8.4, rot(0, SWAY)), (9.1, rot(-2, SWAY)), (9.8, rot(2, SWAY)),
                 (10.5, rot(0)), (CYCLE, rot(0)))
    drop = track((0, "opacity:0;" + ty(-80)), (T_GLASS, "opacity:0;" + ty(-80)),
                 (T_GLASS + .001, "opacity:1;" + ty(-80, POP)),
                 (T_GLASS + .45, "opacity:1;" + ty(0)),
                 (T_DOWN, "opacity:1;" + ty(0)),
                 (T_DOWN + .001, "opacity:0;" + ty(-80)), (CYCLE, "opacity:0;" + ty(-80)))
    b.append(f'<g style="{moves}"><g style="{pivot};{sway}"><g class="br">'
             f'<g shape-rendering="crispEdges">{cat_rects(hx, hy)}</g>{paws(hx, hy)}'
             f'<g style="opacity:0;{shown(*chatter)}">{face(hx, hy, "talk")}</g>'
             f'<g style="{shown(*between(blinks + happy))}">{face(hx, hy, "open")}</g>'
             f'<g style="opacity:0;{shown(*happy)}">{face(hx, hy, "happy")}</g>'
             f'<g style="opacity:0;{shown(*blinks)}">{face(hx, hy, "blink")}</g>'
             f'<g style="{drop}">{glasses(hx, hy)}</g>'
             "</g></g></g>")

    # first commit lands beside it and wakes it; second lands in its open mouth
    (t1, dx1), (t2, dx2) = FALLS
    b.append(commit(t1, dx1, crown + 122, ground - 1))
    b.append(commit(t2, dx2, mouth[0], mouth[1] + 4))
    b.append(plus(t1, crown + 132, ground - 22))
    b.append(plus(t2, mouth[0] + 34, mouth[1] - 12))
    b.append("</g>")

    # pixel speech bubble, one word at a time, hard pixel shadow
    widths = [sum(wordw(w) for w, _, _ in line) + SPACE * (len(line) - 1) for line in LINES]
    padx, padt, padb = 4, 4, 2
    fw, fh = max(widths) + 2 * padx, padt + PITCH * (len(LINES) - 1) + 9 + padb
    fill, edge, L, tip_row = bubble_cells(fw, fh)
    bw = (L + fw + 1) * U
    bx, by = sx + sw - 8 - bw, sy + 34
    wx, wy = bx + (L + padx) * U, by + (1 + padt) * U
    words = []
    for k, line in enumerate(LINES):
        col = 0
        for w, t, _ in line:
            pop = track((0, "opacity:0;transform:translateY(6px)"),
                        (t, f"opacity:0;transform:translateY(6px);{SPRING}"),
                        (t + .24, "opacity:1;transform:translateY(0)"),
                        (CYCLE, "opacity:1;transform:translateY(0)"))
            words.append(f'<g fill="{ACCENT if w == "nanda" else INK}" style="{pop}">'
                         f'{pixword(w, wx + col * U, wy + k * PITCH * U)}</g>')
            col += wordw(w) + SPACE
    bub = track((0, "opacity:0;transform:scale(.25)"),
                (T_BUB, f"opacity:0;transform:scale(.25);{POP}"),
                (T_BUB + .36, "opacity:1;transform:scale(1)"),
                (T_OUT, f"opacity:1;transform:scale(1);{AWAY}"),
                (T_OUT + .22, "opacity:0;transform:scale(.25)"),
                (CYCLE, "opacity:0;transform:scale(.25)"))
    b.append(f'<g style="transform-origin:{bx + 2 * U}px {by + tip_row * U}px;{bub}" '
             f'shape-rendering="crispEdges">'
             f'<g fill="{SHADE}" fill-opacity=".45">{cell_rects(fill | edge, bx, by + U)}</g>'
             f'{cell_rects(fill, bx, by, "#FFFFFF")}{cell_rects(edge, bx, by, INK)}'
             f'{"".join(words)}</g>')
    b.append(f'<path d="{frame}" fill="none" stroke="{theme["bezel"]}" stroke-width="3" '
             f'shape-rendering="crispEdges"/>')

    # status panel
    rx, vx = sx + sw + 34, sx + sw + 34 + 112
    rows = [("MOOD", None), ("FED THIS WEEK", plural(st["week"], "contribution")),
            ("STREAK", plural(st["streak"], "day")), ("AGE", plural(st["age"], "day"))]
    for j, (k, v) in enumerate(rows):
        y = 92 + j * 28
        b.append(f'<text class="k" x="{rx}" y="{y}">{k}</text>')
        if v:
            b.append(f'<text class="v" x="{vx}" y="{y}">{escape(v)}</text>')
    b.append(f'<text class="v" x="{vx}" y="92" style="opacity:0;{shown(*asleep)}">sleepy</text>')
    b.append(f'<text class="v" x="{vx}" y="92" style="{shown(*awake)}">happy</text>')
    ly = 92 + 4 * 28
    b.append(f'<text class="k" x="{rx}" y="{ly}">LOVE</text>')
    fills = {7: FALLS[0][0] + 0.47, 8: FALLS[1][0] + 0.47, 9: T_HOP + 0.25}
    for s in range(10):
        x = vx + s * 16
        b.append(f'<rect x="{x + .5}" y="{ly - 9.5}" width="11" height="11" fill="none" '
                 f'stroke="{theme["empty"]}"/>')
        anim = f' style="{shown((fills[s], T_SLEEP))}"' if s in fills else ""
        b.append(f'<rect{anim} x="{x}" y="{ly - 10}" width="12" height="12" '
                 f'fill="{theme["accent"]}"/>')
    b.append(f'<text class="cap" x="{rx}" y="{sy + sh - 34}">it eats my commits</text>')
    b.append(f'<text class="cap" x="{rx}" y="{sy + sh - 12}">no commits, it naps</text>')

    title = (f"a tiny pixel cat pops up when a commit drops in, paws up, says hi, i'm nanda, "
             f"i design apps, then puts on its glasses: learning to build. it ate "
             f"{plural(st['week'], 'contribution')} this week and is on a "
             f"{st['streak']} day streak")
    keyframes = "".join(f"@keyframes {name}{{{body}}}" for body, name in kf.items())
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
            f'viewBox="0 0 {W} {H}" role="img" aria-label="{escape(title)}">'
            f'<title>{escape(title)}</title>'
            f'<style>{css}{keyframes}</style>{"".join(b)}</svg>')


if __name__ == "__main__":
    st = stats(calendar())
    for name, theme in THEMES.items():
        path = HERE / f"pet-{name}.svg"
        path.write_text(draw(theme, st), encoding="utf-8")
        print(f"wrote {path} ({path.stat().st_size} bytes)")
    print(f"this week {st['week']}, streak {st['streak']}, age {st['age']} days")
