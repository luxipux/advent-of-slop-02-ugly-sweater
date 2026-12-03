// The sweater: a grid of stitches inside a sweater-shaped mask, the yarns, the motifs, and the knit renderer.
export const COLS = 48;
export const ROWS = 40;
export const YARNS = [
    { name: 'Cranberry', hex: '#b3202a', cursed: false },
    { name: 'Pine', hex: '#1f6b3a', cursed: false },
    { name: 'Snow', hex: '#f1e8d4', cursed: false },
    { name: 'Midnight', hex: '#1f2b4d', cursed: false },
    { name: 'Gold', hex: '#d6a22c', cursed: false },
    { name: 'Cocoa', hex: '#6b4228', cursed: false },
    { name: 'Flamingo Panic', hex: '#ff3fa4', cursed: true },
    { name: 'Radioactive Lime', hex: '#9dff2e', cursed: true },
    { name: 'Pool Party', hex: '#1fe0ff', cursed: true },
    { name: 'Traffic Cone', hex: '#ff7417', cursed: true },
    { name: 'Grape Soda', hex: '#9b45ff', cursed: true },
    { name: 'Highlighter', hex: '#f2ff26', cursed: true },
];
export const CLASSIC = YARNS.flatMap((y, i) => (y.cursed ? [] : [i]));
export const CURSED = YARNS.flatMap((y, i) => (y.cursed ? [i] : []));
// 0: outside the sweater, 1: plain knit, 2: ribbing (collar, waist, cuffs).
export const MASK = new Uint8Array(COLS * ROWS);
export const idx = (x, y) => y * COLS + x;
for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
        let kind = 0;
        if (x >= 12 && x <= 35) {
            const shoulderDrop = Math.max(0, Math.abs(x - 23.5) - 8) * 0.3;
            if (y >= 2 + shoulderDrop)
                kind = 1;
            const neck = ((x - 23.5) / 6.2) ** 2 + ((y - 0.3) / 4.6) ** 2;
            const collar = ((x - 23.5) / 8.2) ** 2 + ((y - 0.3) / 6.6) ** 2;
            if (neck < 1)
                kind = 0;
            else if (collar < 1 && kind)
                kind = 2;
            if (kind && y >= 36)
                kind = 2;
        }
        else {
            const t = x < 12 ? 11 - x : x - 36;
            const top = 2.6 + t * 0.95;
            const bottom = 15 + t * 1.15;
            if (y >= top && y <= bottom)
                kind = t >= 10 ? 2 : 1;
        }
        MASK[idx(x, y)] = kind;
    }
}
export const knittable = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && MASK[idx(x, y)] !== 0;
export const blankGrid = (color) => new Uint8Array(COLS * ROWS).fill(color);
// ---------- small seeded random ----------
export const rng = (seed) => {
    let s = seed >>> 0 || 1;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};
export const pick = (r, list) => list[Math.floor(r() * list.length)];
export const hashGrid = (g) => {
    let h = 2166136261;
    for (let i = 0; i < g.length; i++) {
        if (!MASK[i])
            continue;
        h ^= g[i] ?? 0;
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
};
export const MOTIFS = [
    {
        name: 'reindeer',
        rows: [
            'a..a.........',
            '.aa..........',
            '..a.a........',
            '...aa........',
            '..aaa........',
            '.baaa........',
            '....aaaaaaaa.',
            '....aaaaaaaaa',
            '....aaaaaaaa.',
            '....a.a..a.a.',
            '....a.a..a.a.',
            '...a..a.a..a.',
        ],
    },
    {
        name: 'snowflake',
        rows: [
            '....a....',
            '.a..a..a.',
            '..a.a.a..',
            '...aaa...',
            'aaaabaaaa',
            '...aaa...',
            '..a.a.a..',
            '.a..a..a.',
            '....a....',
        ],
    },
    {
        name: 'tree',
        rows: [
            '....b....',
            '...bbb...',
            '....a....',
            '...aaa...',
            '..aacaa..',
            '...aaa...',
            '..aaaaa..',
            '.acaaaca.',
            'aaaaaaaaa',
            '....d....',
            '....d....',
        ],
    },
    {
        name: 'heart',
        rows: ['.aa.aa.', 'aaaaaaa', 'aaaaaaa', '.aaaaa.', '..aaa..', '...a...'],
    },
    {
        name: 'star',
        rows: ['...a...', '...a...', 'aaaaaaa', '.aaaaa.', '..aaa..', '.aa.aa.', 'a.....a'],
    },
    {
        name: 'gingerbread',
        rows: ['..aaa..', '..bab..', '..aaa..', 'aaaaaaa', 'a.aba.a', '..aaa..', '..aba..', '.aa.aa.', '.a...a.'],
    },
    {
        name: 'candy cane',
        rows: ['.aba.', 'b...b', 'a...a', '....b', '....a', '....b', '....a', '....b', '....a'],
    },
    {
        name: 'present',
        rows: ['..b.b..', '...b...', 'aaabaaa', 'aaabaaa', 'bbbbbbb', 'aaabaaa', 'aaabaaa'],
    },
    {
        name: 'cat',
        rows: ['a.......a', 'aa.....aa', 'aaaaaaaaa', 'aabaaabaa', 'aaaaaaaaa', 'aaaacaaaa', 'a.aaaaa.a', '..aaaaa..'],
    },
];
export const motif = (name) => MOTIFS.find((m) => m.name === name) ?? MOTIFS[0];
export const stamp = (g, m, x0, y0, colors, scale = 1, flip = false) => {
    const w = m.rows[0]?.length ?? 0;
    m.rows.forEach((row, ry) => {
        for (let rx = 0; rx < row.length; rx++) {
            const ch = row[flip ? w - 1 - rx : rx];
            if (ch === undefined || ch === '.')
                continue;
            const color = colors['abcd'.indexOf(ch)] ?? colors[0];
            if (color === undefined)
                continue;
            for (let sy = 0; sy < scale; sy++) {
                for (let sx = 0; sx < scale; sx++) {
                    const x = x0 + rx * scale + sx;
                    const y = y0 + ry * scale + sy;
                    if (knittable(x, y) && MASK[idx(x, y)] === 1)
                        g[idx(x, y)] = color;
                }
            }
        }
    });
};
export const motifSize = (m) => ({ w: m.rows[0]?.length ?? 0, h: m.rows.length });
export const BANDS = ['zigzag', 'dots', 'checker', 'diamonds', 'stripes'];
export const band = (g, kind, y0, a, b) => {
    const height = { zigzag: 4, dots: 3, checker: 2, diamonds: 5, stripes: 4 }[kind];
    for (let dy = 0; dy < height; dy++) {
        for (let x = 0; x < COLS; x++) {
            const y = y0 + dy;
            if (!knittable(x, y) || MASK[idx(x, y)] !== 1)
                continue;
            let color = null;
            if (kind === 'zigzag')
                color = Math.abs((x % 6) - 3) === dy || Math.abs((x % 6) - 3) === dy - 1 ? a : b;
            else if (kind === 'dots')
                color = dy === 1 && x % 3 === 1 ? a : b;
            else if (kind === 'checker')
                color = (x + dy) % 2 ? a : b;
            else if (kind === 'diamonds')
                color = Math.abs((x % 6) - 3) + Math.abs(dy - 2) <= 1 ? a : b;
            else
                color = dy % 2 ? a : b;
            g[idx(x, y)] = color;
        }
    }
    return height;
};
// Grandma's own sweater, the one the page opens with. Already a little ugly.
export const grandmasSweater = () => {
    const g = blankGrid(1);
    for (let i = 0; i < g.length; i++)
        if (MASK[i] === 2)
            g[i] = 0;
    band(g, 'zigzag', 7, 0, 2);
    stamp(g, motif('star'), 21, 12, [4]);
    stamp(g, motif('reindeer'), 18, 19, [5, 0]);
    stamp(g, motif('snowflake'), 13, 12, [2, 4]);
    stamp(g, motif('snowflake'), 26, 12, [2, 4]);
    stamp(g, motif('heart'), 3, 15, [0]);
    stamp(g, motif('heart'), 38, 15, [0]);
    band(g, 'dots', 32, 4, 1);
    return g;
};
// ---------- uglify ----------
export const uglify = (g, seed) => {
    const r = rng(seed);
    const done = [];
    const anyColor = () => (r() < 0.65 ? pick(r, CURSED) : pick(r, CLASSIC));
    const actions = [
        () => {
            const m = pick(r, MOTIFS);
            const n = 2 + Math.floor(r() * 4);
            const colors = [anyColor(), anyColor(), anyColor(), anyColor()];
            for (let i = 0; i < n; i++) {
                stamp(g, m, Math.floor(r() * (COLS - 6)), 3 + Math.floor(r() * 30), colors, 1, r() < 0.5);
            }
            done.push(`${n} extra ${m.name}s`);
        },
        () => {
            const kind = pick(r, BANDS);
            band(g, kind, 4 + Math.floor(r() * 28), anyColor(), anyColor());
            done.push(`a ${kind} band`);
        },
        () => {
            const counts = new Map();
            for (let i = 0; i < g.length; i++)
                if (MASK[i])
                    counts.set(g[i] ?? 0, (counts.get(g[i] ?? 0) ?? 0) + 1);
            const from = pick(r, [...counts.keys()]);
            const to = pick(r, CURSED);
            for (let i = 0; i < g.length; i++)
                if (MASK[i] && g[i] === from)
                    g[i] = to;
            done.push(`all the ${YARNS[from]?.name} turned ${YARNS[to]?.name}`);
        },
        () => {
            const c = pick(r, CURSED);
            for (let i = 0; i < g.length; i++)
                if (MASK[i] === 1 && r() < 0.06)
                    g[i] = c;
            done.push('a rash of polka dots');
        },
        () => {
            const m = pick(r, MOTIFS.filter((mm) => (mm.rows[0]?.length ?? 99) <= 9));
            const { w, h } = motifSize(m);
            stamp(g, m, 24 - w + Math.floor(r() * 3) - 1, 18 - h + Math.floor(r() * 6), [anyColor(), anyColor(), anyColor(), anyColor()], 2);
            done.push(`one enormous ${m.name}`);
        },
        () => {
            const left = r() < 0.5;
            const a = anyColor();
            const b = anyColor();
            for (let y = 0; y < ROWS; y++) {
                for (let x = left ? 0 : 36; x < (left ? 12 : COLS); x++) {
                    if (MASK[idx(x, y)] === 1)
                        g[idx(x, y)] = (x + y) % 4 < 2 ? a : b;
                }
            }
            done.push(`a ${left ? 'left' : 'right'} sleeve with its own opinions`);
        },
    ];
    const n = 2 + Math.floor(r() * 2);
    const order = actions.map((a) => ({ a, k: r() })).sort((p, q) => p.k - q.k);
    for (let i = 0; i < n; i++)
        order[i]?.a();
    return done;
};
// ---------- flood fill and lines ----------
export const flood = (g, x, y, color) => {
    if (!knittable(x, y))
        return false;
    const from = g[idx(x, y)];
    if (from === color)
        return false;
    const stack = [[x, y]];
    while (stack.length) {
        const [cx, cy] = stack.pop();
        if (!knittable(cx, cy) || g[idx(cx, cy)] !== from)
            continue;
        g[idx(cx, cy)] = color;
        stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
    return true;
};
export const line = (x0, y0, x1, y1, each) => {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
        each(x0, y0);
        if (x0 === x1 && y0 === y1)
            break;
        const e2 = 2 * err;
        if (e2 >= dy) {
            err += dy;
            x0 += sx;
        }
        if (e2 <= dx) {
            err += dx;
            y0 += sy;
        }
    }
};
// ---------- the knit renderer ----------
const rgb = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (hex, toward, amount) => {
    const [r, g, b] = rgb(hex);
    const m = (c) => Math.round(c + (toward - c) * amount);
    return `rgb(${m(r)},${m(g)},${m(b)})`;
};
export const STITCH_RATIO = 0.82;
const sprites = new Map();
// One stitch: two slanted yarn loops making a V, with a shadowy gap, ply twists and a little fuzz.
const stitchSprite = (color, rib, size, variant) => {
    const key = `${color}:${rib ? 1 : 0}:${size}:${variant}`;
    const cached = sprites.get(key);
    if (cached)
        return cached;
    const hex = YARNS[color]?.hex ?? '#888888';
    const w = size;
    const h = size * STITCH_RATIO;
    const pad = Math.ceil(size * 0.3);
    const c = document.createElement('canvas');
    c.width = Math.ceil(w + pad * 2);
    c.height = Math.ceil(h + pad * 2);
    const ctx = c.getContext('2d');
    const r = rng(color * 977 + variant * 131 + (rib ? 7 : 0) + size);
    ctx.translate(pad, pad);
    for (const side of [-1, 1]) {
        const cx = w / 2 + side * w * (rib ? 0.2 : 0.23);
        const cy = h * 0.52;
        const rx = w * (rib ? 0.19 : 0.25);
        const ry = h * 0.66;
        const rot = side * (rib ? 0.32 : 0.5);
        const grad = ctx.createRadialGradient(cx - side * rx * 0.2, cy - ry * 0.35, rx * 0.1, cx, cy, ry * 1.05);
        grad.addColorStop(0, mix(hex, 255, 0.28));
        grad.addColorStop(0.45, hex);
        grad.addColorStop(1, mix(hex, 0, 0.5));
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.clip();
        // ply twists
        ctx.strokeStyle = mix(hex, 0, 0.35);
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = Math.max(0.6, size * 0.035);
        for (let k = -2; k <= 2; k++) {
            const oy = cy + k * ry * 0.38 + (r() - 0.5) * ry * 0.1;
            ctx.beginPath();
            ctx.moveTo(cx - rx * 1.2, oy - side * rx * 0.5);
            ctx.lineTo(cx + rx * 1.2, oy + side * rx * 0.5 - ry * 0.25);
            ctx.stroke();
        }
        ctx.restore();
    }
    // fuzz
    ctx.strokeStyle = mix(hex, 255, 0.35);
    ctx.lineWidth = Math.max(0.5, size * 0.02);
    for (let k = 0; k < 4; k++) {
        const x = r() * w;
        const y = r() * h;
        const a = r() * Math.PI * 2;
        const l = size * (0.12 + r() * 0.15);
        ctx.globalAlpha = 0.25 + r() * 0.3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.6 + l * 0.2, y + Math.sin(a) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l);
        ctx.stroke();
    }
    sprites.set(key, c);
    return c;
};
export const sweaterPixelSize = (size) => ({
    width: Math.ceil(COLS * size + size),
    height: Math.ceil(ROWS * size * STITCH_RATIO + size),
});
export const drawSweater = (ctx, g, opt) => {
    const s = opt.size;
    const h = s * STITCH_RATIO;
    const off = s / 2;
    const path = new Path2D();
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            if (MASK[idx(x, y)])
                path.rect(off + x * s - 0.5, off + y * h - 0.5, s + 1, h + 1);
        }
    }
    ctx.save();
    if (opt.shadow) {
        ctx.shadowColor = 'rgba(20, 8, 4, 0.45)';
        ctx.shadowBlur = s * 1.6;
        ctx.shadowOffsetY = s * 0.6;
    }
    ctx.fillStyle = '#2a1a12';
    ctx.fill(path);
    ctx.restore();
    // dark backing per stitch, so the gaps between loops read as depth
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            const i = idx(x, y);
            if (!MASK[i])
                continue;
            ctx.fillStyle = mix(YARNS[g[i] ?? 0]?.hex ?? '#888888', 0, 0.62);
            ctx.fillRect(off + x * s - 0.5, off + y * h - 0.5, s + 1, h + 1);
        }
    }
    const pad = Math.ceil(s * 0.3);
    const rounded = Math.max(4, Math.round(s));
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            const i = idx(x, y);
            const kind = MASK[i];
            if (!kind)
                continue;
            const sprite = stitchSprite(g[i] ?? 0, kind === 2, rounded, (x * 7 + y * 13) % 3);
            ctx.drawImage(sprite, off + x * s - pad, off + y * h - pad, sprite.width * (s / rounded), sprite.height * (s / rounded));
        }
    }
    if (opt.hover) {
        const { x, y, radius } = opt.hover;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 250, 235, 0.9)';
        ctx.setLineDash([s * 0.25, s * 0.2]);
        ctx.lineWidth = Math.max(1, s * 0.08);
        ctx.strokeRect(off + (x - radius) * s, off + (y - radius) * h, s * (radius * 2 + 1), h * (radius * 2 + 1));
        ctx.restore();
    }
};
export const sweaterImage = (g, size) => {
    const c = document.createElement('canvas');
    const { width, height } = sweaterPixelSize(size);
    c.width = width;
    c.height = height;
    drawSweater(c.getContext('2d'), g, { size });
    return c;
};
