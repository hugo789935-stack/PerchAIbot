"""Discord server banner (960x540, 16:9) in the Perch pixel style: the P-bird perched on a pixel branch.

    python3 branding/make_discord_banner.py   -> branding/discord-banner-960x540.png (+ a 1920x1080 copy)
The top-left stays quiet: Discord draws the server name over it in the channel list.
"""
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

W, H, CELL = 960, 540, 10          # a 96x54 pixel grid
INK, INK2 = (18, 17, 16), (27, 24, 21)
GREEN, GREEN_HI, GREEN_LO, GREEN_DK = (61, 122, 82), (104, 170, 126), (47, 98, 65), (34, 72, 48)
COPPER, COPPER_HI, COPPER_LO, BARK = (192, 106, 52), (226, 146, 92), (140, 72, 34), (96, 50, 26)

# The logo's P-bird (18x24): # green, o copper (the beak, the little twig and the stem that is the perch).
BIRD = [
    "############......",
    "##############....",
    "###############...",
    "###.........###...",
    "###..........##...",
    "###..........##oo.",
    "###..........##...",
    "###.........###...",
    "##############....",
    "##############....",
    "############......",
    "###...............",
    "###...............",
    "###oo.............",
    "###o..............",
    "oooo..............",
    "ooo...............",
    "ooo...............",
]
BX, BY = 60, 15                       # bird's top-left cell (the scene sits low: the server name goes top-left)
STEM_X = BX + 1                       # middle of the stem
PERCH_Y = BY + len(BIRD)              # the branch row under the stem


def px(d, cx, cy, color):
    d.rectangle([cx * CELL, cy * CELL, cx * CELL + CELL - 1, cy * CELL + CELL - 1], fill=color)


def branch_y(cx):
    """The branch: low at the left edge, rising in a gentle curve to the perch, then a short tip."""
    if cx >= STEM_X:
        return PERCH_Y + (cx - STEM_X) // 9
    t = (STEM_X - cx) / STEM_X
    return PERCH_Y + round(9 * t * t)


def render():
    rnd = random.Random(7)
    img = Image.new("RGB", (W, H), INK)
    d = ImageDraw.Draw(img)
    for y in range(H):
        t = (y / H) ** 1.4
        d.line([(0, y), (W, y)], fill=tuple(round(INK[i] + (INK2[i] - INK[i]) * t) for i in range(3)))

    # A soft green glow behind the bird so it still reads at sidebar size.
    glow = Image.new("L", (W, H), 0)
    gd = ImageDraw.Draw(glow)
    cx0, cy0 = (BX + 8) * CELL, (BY + 8) * CELL
    gd.ellipse([cx0 - 230, cy0 - 190, cx0 + 230, cy0 + 190], fill=40)
    glow = glow.filter(ImageFilter.GaussianBlur(70))
    img = Image.composite(Image.new("RGB", (W, H), GREEN), img, glow)
    d = ImageDraw.Draw(img)

    # Pixel dust (like the Perch Terminal welcome screen), never under the server name or the bird.
    for _ in range(95):
        x, y = rnd.randrange(0, W // 5) * 5, rnd.randrange(0, int(H * 0.72) // 5) * 5
        if (x < 430 and y < 130) or (BX * CELL - 30 < x < (BX + 19) * CELL and BY * CELL - 20 < y < PERCH_Y * CELL):
            continue
        tone = rnd.random()
        col = (52, 48, 44) if tone < 0.65 else (78, 71, 63) if tone < 0.9 else (GREEN_LO if tone < 0.96 else COPPER_LO)
        s = 4 if tone > 0.85 else 3
        d.rectangle([x, y, x + s - 1, y + s - 1], fill=col)
    for sx, sy in [(BX * CELL - 90, BY * CELL + 30), ((BX + 21) * CELL, (BY + 1) * CELL), ((BX + 25) * CELL, (BY + 11) * CELL), (470, 150)]:
        for ox, oy, c in [(0, 0, (214, 204, 188)), (5, 0, (120, 110, 98)), (-5, 0, (120, 110, 98)), (0, 5, (120, 110, 98)), (0, -5, (120, 110, 98))]:
            d.rectangle([sx + ox, sy + oy, sx + ox + 4, sy + oy + 4], fill=c)

    # The branch: 3 cells thick at the left, 2 near the perch, a 1-cell tip; lit on top, bark below.
    tip = STEM_X + 16
    for cx in range(-1, tip + 1):
        y = branch_y(cx)
        thick = 3 if cx < STEM_X - 18 else 2 if cx < tip - 4 else 1
        px(d, cx, y, COPPER_HI if cx % 7 else COPPER)
        if thick >= 2: px(d, cx, y + 1, COPPER if (cx * 5) % 11 else COPPER_LO)
        if thick >= 3: px(d, cx, y + 2, BARK)
        # Fill the step when the curve drops a row, so the branch has no gaps.
        if cx > 0 and branch_y(cx - 1) > y:
            px(d, cx, y + thick, COPPER_LO if thick > 1 else BARK)

    # A second branch far behind, low on the right: dim, for depth.
    for cx in range(96, 70, -1):
        y = 47 + (96 - cx) // 6
        px(d, cx, y, (58, 40, 28)); px(d, cx, y + 1, (44, 31, 23))
    for ox, oy, c in [(0, -1, (36, 62, 46)), (1, -1, (44, 76, 55)), (1, -2, (36, 62, 46))]:
        px(d, 80 + ox, 49 + oy, c)

    # Leaves: small clusters on short twigs (a twig cell, then a leaf in three greens).
    def leaf(tx, up=True, flip=False):
        y = branch_y(tx) - 1 if up else branch_y(tx) + (3 if tx < STEM_X - 18 else 2)
        dy = -1 if up else 1
        px(d, tx, y, COPPER_LO)
        sh = [(1, 1 * dy, GREEN), (2, 1 * dy, GREEN_HI), (1, 2 * dy, GREEN_LO), (2, 2 * dy, GREEN), (3, 2 * dy, GREEN_HI), (2, 3 * dy, GREEN_DK), (3, 3 * dy, GREEN)]
        for ox, oy, c in sh:
            px(d, tx + (-ox if flip else ox), y + oy, c)
    leaf(11); leaf(22, up=False, flip=True); leaf(35); leaf(47, up=False); leaf(STEM_X + 9)

    # The bird: solid green like the logo, its top edge lit and the bowl's underside in shade.
    for y, row in enumerate(BIRD):
        for x, ch in enumerate(row):
            if ch == "#":
                top = y == 0 or BIRD[y - 1][x] == "."
                under = y + 1 < len(BIRD) and BIRD[y + 1][x] == "." and y >= 7
                right = x + 1 < len(row) and row[x + 1] == "." and 1 < y < 10 and x > 3
                c = GREEN_HI if top else GREEN_LO if under or right else GREEN
                px(d, BX + x, BY + y, c)
            elif ch == "o":
                c = COPPER_HI if y == 5 or (y >= 15 and x == 0) else COPPER if y < 16 else COPPER_LO
                px(d, BX + x, BY + y, c)
    # The beak's tip is the brightest pixel on the banner.
    px(d, BX + 16, BY + 5, (238, 170, 112))
    return img


if __name__ == "__main__":
    out = Path(__file__).resolve().parent
    img = render()
    img.save(out / "discord-banner-960x540.png", optimize=True)
    img.resize((W * 2, H * 2), Image.NEAREST).save(out / "discord-banner-1920x1080.png", optimize=True)
    # How it looks in Discord's channel list (240 px wide) with the server name on top.
    small = img.resize((240, 135), Image.LANCZOS)
    small.save("/tmp/banner-sidebar-preview.png")
    print("saved", out / "discord-banner-960x540.png")
