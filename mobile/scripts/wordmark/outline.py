"""Turns shaped glyph ids of a TrueType font into one SVG path (no third-party libraries)."""
import json, struct, sys

def tables(data):
    num = struct.unpack('>H', data[4:6])[0]
    out = {}
    for i in range(num):
        tag, _, off, ln = struct.unpack('>4sIII', data[12 + 16 * i: 28 + 16 * i])
        out[tag.decode()] = (off, ln)
    return out

def main():
    font_file, shaped_json, size, cx, baseline = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
    data = open(font_file, 'rb').read()
    t = tables(data)
    head = t['head'][0]
    upem = struct.unpack('>H', data[head + 18: head + 20])[0]
    loc_format = struct.unpack('>h', data[head + 50: head + 52])[0]
    maxp = t['maxp'][0]
    num_glyphs = struct.unpack('>H', data[maxp + 4: maxp + 6])[0]
    loca = t['loca'][0]
    if loc_format == 0:
        offsets = [struct.unpack('>H', data[loca + 2 * i: loca + 2 * i + 2])[0] * 2 for i in range(num_glyphs + 1)]
    else:
        offsets = [struct.unpack('>I', data[loca + 4 * i: loca + 4 * i + 4])[0] for i in range(num_glyphs + 1)]
    glyf = t['glyf'][0]

    def contours(gid):
        start, end = offsets[gid], offsets[gid + 1]
        if start == end:
            return []
        p = glyf + start
        n = struct.unpack('>h', data[p: p + 2])[0]
        p += 10
        if n >= 0:
            ends = list(struct.unpack('>%dH' % n, data[p: p + 2 * n])); p += 2 * n
            ilen = struct.unpack('>H', data[p: p + 2])[0]; p += 2 + ilen
            count = ends[-1] + 1 if ends else 0
            flags = []
            while len(flags) < count:
                f = data[p]; p += 1
                flags.append(f)
                if f & 8:
                    r = data[p]; p += 1
                    flags.extend([f] * r)
            xs, ys = [], []
            v = 0
            for f in flags:
                if f & 2:
                    d = data[p]; p += 1
                    v += d if f & 16 else -d
                elif not f & 16:
                    v += struct.unpack('>h', data[p: p + 2])[0]; p += 2
                xs.append(v)
            v = 0
            for f in flags:
                if f & 4:
                    d = data[p]; p += 1
                    v += d if f & 32 else -d
                elif not f & 32:
                    v += struct.unpack('>h', data[p: p + 2])[0]; p += 2
                ys.append(v)
            result, s = [], 0
            for e in ends:
                result.append([(xs[i], ys[i], bool(flags[i] & 1)) for i in range(s, e + 1)])
                s = e + 1
            return result
        # composite
        result = []
        more = True
        while more:
            flags, comp = struct.unpack('>HH', data[p: p + 4]); p += 4
            if flags & 1:
                a, b = struct.unpack('>hh', data[p: p + 4]); p += 4
            else:
                a, b = struct.unpack('>bb', data[p: p + 2]); p += 2
            if not flags & 2:
                raise SystemExit('point-matched composite not supported')
            sxx, syy, sxy, syx = 1.0, 1.0, 0.0, 0.0
            if flags & 8:
                sxx = syy = struct.unpack('>h', data[p: p + 2])[0] / 16384; p += 2
            elif flags & 0x40:
                sxx, syy = [v / 16384 for v in struct.unpack('>hh', data[p: p + 4])]; p += 4
            elif flags & 0x80:
                sxx, sxy, syx, syy = [v / 16384 for v in struct.unpack('>hhhh', data[p: p + 8])]; p += 8
            for c in contours(comp):
                result.append([(x * sxx + y * syx + a, x * sxy + y * syy + b, on) for x, y, on in c])
            more = bool(flags & 0x20)
        return result

    shaped = json.load(open(shaped_json, encoding='utf-8'))
    scale = size / upem
    x0 = cx - shaped['width'] / 2
    parts = []
    fmt = lambda v: ('%.2f' % v).rstrip('0').rstrip('.')
    for g in shaped['glyphs']:
        ox = x0 + g['x']
        for c in contours(g['g']):
            pts = [(ox + x * scale, baseline - y * scale, on) for x, y, on in c]
            # Start on an on-curve point (or the midpoint of two off-curve points).
            if not pts[0][2]:
                if pts[-1][2]:
                    pts = [pts[-1]] + pts[:-1]
                else:
                    m = ((pts[0][0] + pts[-1][0]) / 2, (pts[0][1] + pts[-1][1]) / 2, True)
                    pts = [m] + pts
            d = ['M%s %s' % (fmt(pts[0][0]), fmt(pts[0][1]))]
            i, n = 1, len(pts)
            seq = pts[1:] + [pts[0]]
            prev_off = None
            for x, y, on in seq:
                if on:
                    if prev_off:
                        d.append('Q%s %s %s %s' % (fmt(prev_off[0]), fmt(prev_off[1]), fmt(x), fmt(y)))
                        prev_off = None
                    else:
                        d.append('L%s %s' % (fmt(x), fmt(y)))
                else:
                    if prev_off:
                        mx, my = (prev_off[0] + x) / 2, (prev_off[1] + y) / 2
                        d.append('Q%s %s %s %s' % (fmt(prev_off[0]), fmt(prev_off[1]), fmt(mx), fmt(my)))
                    prev_off = (x, y)
            if prev_off:
                d.append('Q%s %s %s %s' % (fmt(prev_off[0]), fmt(prev_off[1]), fmt(pts[0][0]), fmt(pts[0][1])))
            d.append('Z')
            parts.append(''.join(d))
    print(''.join(parts))

main()
