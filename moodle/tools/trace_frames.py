"""Trace the 15 hand-drawn course frames from the desktop catalogue mockups.

Each frame is cut from the mockup, its ink traced to vector paths (potrace,
at 4x for smooth curves), and the opening inside it found by flooding out
from the middle. Two transparent SVGs per frame:

  frameNN.svg          the drawn frame, in the portfolio's ink colour
  frameNN-opening.svg  the window the project's picture shows through
                       (used as a CSS mask on the picture)

Frame 5 holds a photo in the light mockup, so it is read from the dark
(overlay) mockup instead, with the overlay undone.

The sort box (catalogue) and the Next pill (course page) are traced the same
way, minus their lettering, which the page sets in type:

  python3 -I moodle/tools/trace_frames.py LIGHT.png DARK.png COURSE.png OUTDIR
"""
import sys
import numpy as np
import potrace
from PIL import Image
from scipy import ndimage

# boxes of the frames in the 1366px-wide mockups, left to right, top to bottom
BOXES = [(327, 221, 525, 366), (559, 236, 808, 350), (837, 222, 1044, 368),
         (347, 502, 507, 639), (577, 501, 788, 648), (875, 508, 1007, 639),
         (301, 802, 549, 913), (598, 787, 767, 925), (815, 794, 1061, 921),
         (316, 1067, 513, 1201), (579, 1062, 793, 1205), (863, 1067, 1011, 1201),
         (344, 1356, 506, 1490), (592, 1347, 780, 1486), (856, 1338, 1024, 1492)]
# hand-drawn controls: (name, mockup, box, fill of the inside or None); the lettering is dropped
UI = [('box', 'light', (295, 150, 480, 206), '#fbfaf6'),
      ('pill', 'course', (1144, 686, 1284, 744), '#e9e6dc')]
FROM_DARK = {4}            # zero-based: frame 5
DARK = (0.1955, 1.17)      # dark mockup = light * a + b (fitted on frame 4)
PAD, UP, INK = 4, 4, 150   # crop margin, trace scale, ink threshold (0-255)


def path_d(bitmap, scale):
    """potrace a boolean bitmap; returns SVG path data in crop pixels."""
    # potracer traces the False pixels, so hand it the complement
    curves = potrace.Bitmap(~bitmap).trace(turdsize=8, alphamax=1.0, opticurve=True, opttolerance=0.2)
    f = lambda p: f'{p.x / scale:.1f} {p.y / scale:.1f}'
    out = []
    for c in curves:
        out.append(f'M{f(c.start_point)}')
        for s in c.segments:
            out.append(f'C{f(s.c1)} {f(s.c2)} {f(s.end_point)}' if not s.is_corner else f'L{f(s.c)} {f(s.end_point)}')
        out.append('Z')
    return ''.join(out)


def trace_ui(img, box, fill, outfile):
    g = img.crop((box[0] - PAD, box[1] - PAD, box[2] + PAD + 1, box[3] + PAD + 1))
    w, h = g.size
    big = np.asarray(g.resize((w * UP, h * UP), Image.BICUBIC), float)
    ink = big < INK
    lab, n = ndimage.label(ink)
    # the outline spans the box; letters are small islands inside it
    keep = [j + 1 for j, s in enumerate(ndimage.find_objects(lab)) if s[1].stop - s[1].start > w * UP / 2]
    assert keep, f'{outfile}: no outline found'
    ink = np.isin(lab, keep)
    free = ~ndimage.binary_dilation(ink, iterations=UP)
    flab, _ = ndimage.label(free)
    mid = flab[h * UP // 2, w * UP // 2]
    assert mid, f'{outfile}: the middle is on a line'
    inside = ndimage.binary_dilation(flab == mid, iterations=UP)
    assert inside.mean() < 0.9, f'{outfile}: the inside leaks out'
    head = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" preserveAspectRatio="none">'
    body = f'<path fill="{fill}" d="{path_d(inside, UP)}"/>' if fill else ''
    open(outfile, 'w').write(f'{head}{body}<path fill="#1f1e1c" d="{path_d(ink, UP)}"/></svg>\n')
    print(f'{outfile} {w}x{h}')


def main(light, dark, course, outdir):
    L = Image.open(light).convert('L')
    D = Image.open(dark).convert('L')
    imgs = {'light': L, 'course': Image.open(course).convert('L')}
    for name, src, box, fill in UI:
        trace_ui(imgs[src], box, fill, f'{outdir}/{name}.svg')
    for i, (x0, y0, x1, y1) in enumerate(BOXES):
        box = (x0 - PAD, y0 - PAD, x1 + PAD + 1, y1 + PAD + 1)
        if i in FROM_DARK:
            g = (np.asarray(D.crop(box), float) - DARK[1]) / DARK[0]
            g = Image.fromarray(np.clip(g, 0, 255).astype(np.uint8))
        else:
            g = L.crop(box)
        w, h = g.size
        big = np.asarray(g.resize((w * UP, h * UP), Image.BICUBIC), float)
        ink = big < INK
        # the opening: everything not ink that the middle can reach without crossing a line
        free = ~ndimage.binary_dilation(ink, iterations=UP)
        lab, _ = ndimage.label(free)
        mid = lab[h * UP // 2, w * UP // 2]
        assert mid, f'frame {i + 1}: the middle is on a line'
        opening = ndimage.binary_dilation(lab == mid, iterations=UP // 2)
        assert opening.mean() < 0.9, f'frame {i + 1}: the opening leaks out'
        head = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
        open(f'{outdir}/frame{i + 1:02d}.svg', 'w').write(f'{head}<path fill="#1f1e1c" d="{path_d(ink, UP)}"/></svg>\n')
        open(f'{outdir}/frame{i + 1:02d}-opening.svg', 'w').write(f'{head}<path d="{path_d(opening, UP)}"/></svg>\n')
        print(f'frame{i + 1:02d}.svg {w}x{h} opening {opening.mean():.0%} of the box')


if __name__ == '__main__':
    main(*sys.argv[1:5])
