// Grandma looks at the sweater and says what she thinks. Templates only: no API, so no key in the page.
import { COLS, ROWS, MASK, YARNS, idx, rng, pick, hashGrid } from './sweater.js';
const measure = (g) => {
    const counts = new Map();
    let total = 0;
    let neon = 0;
    let edges = 0;
    let diff = 0;
    let mirrorPairs = 0;
    let mirrorSame = 0;
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            const i = idx(x, y);
            if (!MASK[i])
                continue;
            const c = g[i] ?? 0;
            total++;
            counts.set(c, (counts.get(c) ?? 0) + 1);
            if (YARNS[c]?.cursed)
                neon++;
            if (x + 1 < COLS && MASK[idx(x + 1, y)]) {
                edges++;
                if (g[idx(x + 1, y)] !== c)
                    diff++;
            }
            if (y + 1 < ROWS && MASK[idx(x, y + 1)]) {
                edges++;
                if (g[idx(x, y + 1)] !== c)
                    diff++;
            }
            const mx = COLS - 1 - x;
            if (x < mx && MASK[idx(mx, y)]) {
                mirrorPairs++;
                if (g[idx(mx, y)] === c)
                    mirrorSame++;
            }
        }
    }
    let dominant = 0;
    let best = -1;
    let loudest = null;
    let loudestN = 0;
    for (const [c, n] of counts) {
        if (n > best) {
            best = n;
            dominant = c;
        }
        if (YARNS[c]?.cursed && n > loudestN) {
            loudestN = n;
            loudest = c;
        }
    }
    return {
        colorsUsed: counts.size,
        neonShare: total ? neon / total : 0,
        busy: edges ? diff / edges : 0,
        symmetry: mirrorPairs ? mirrorSame / mirrorPairs : 1,
        dominant: YARNS[dominant]?.name ?? 'that color',
        dominantShare: total ? best / total : 0,
        loudestNeon: loudest === null ? null : (YARNS[loudest]?.name ?? null),
    };
};
const OPENINGS = [
    [
        12,
        [
            "Oh. It's very... plain, dear. Like a waiting room. I'm sure it's warm, at least.",
            'One color. Very brave. Your grandfather had one like this and nobody noticed he came to his own party.',
            "Is it finished? No, no, I'm only asking.",
        ],
    ],
    [
        35,
        [
            "Well, it's tasteful. I suppose that's what people want now. Tasteful.",
            'This is nice, dear. Nice is a perfectly good word. I use it for the weather.',
            "It's very sensible. You were always the sensible one. Mostly.",
        ],
    ],
    [
        60,
        [
            'Now THIS is a sweater. Mostly. Some parts are a sweater.',
            'I can see you put a lot of yourself into this. Maybe a little too much of yourself.',
            "Oh, it's... festive. It's certainly festive. Nobody could say it isn't festive.",
        ],
    ],
    [
        82,
        [
            'Oh my. I had to put my glasses on, and then take them off again.',
            "Forty years I've been knitting and I've never seen yarn do that. I'm not saying it's wrong. I've just never seen it.",
            "Goodness. I'll need to sit down. No, it's my hip. Probably my hip.",
        ],
    ],
    [
        101,
        [
            'The cat left the room when I held it up. The cat, dear.',
            "I'll wear it to church. In the back row. During the power cut.",
            'I prayed over it. I want you to know that I prayed over it.',
        ],
    ],
];
const CLOSINGS = [
    'Anyway, I love you. Wear a vest underneath.',
    "I'll put it in the drawer with the ones from your cousin. Lovely. Very lovely.",
    "Don't tell your mother I said anything.",
    'Now come and eat something, you look thin.',
    "I'd keep the receipt. Oh, you made it? Never mind then.",
    "It's the thought that counts. I'm thinking about it a lot.",
];
const RATINGS = [
    [12, 'Sensible'],
    [35, '"Nice"'],
    [60, '"Interesting"'],
    [82, '"Very bold, dear"'],
    [101, 'A crime against wool'],
];
const bracket = (table, score) => {
    for (const [limit, value] of table)
        if (score < limit)
            return value;
    return table[table.length - 1][1];
};
export const judge = (g, uglifies) => {
    const s = measure(g);
    const raw = 22 * Math.min(1, (s.colorsUsed - 1) / 8) +
        28 * Math.min(1, s.neonShare * 2.5) +
        28 * Math.min(1, s.busy / 0.42) +
        14 * (1 - s.symmetry) +
        8 * Math.min(1, uglifies / 4);
    const score = Math.max(1, Math.min(100, Math.round(raw)));
    const r = rng(hashGrid(g) ^ (uglifies * 9973));
    const remarks = [];
    if (s.loudestNeon && s.neonShare > 0.2) {
        remarks.push(pick(r, [
            `And where did you even find yarn in ${s.loudestNeon}? Not in my basket, I can tell you that.`,
            `${s.loudestNeon}? That's not a color, dear, that's a warning sign.`,
            `The ${s.loudestNeon} is... loud. The neighbours will think we've opened a petrol station.`,
        ]));
    }
    if (s.dominantShare > 0.5) {
        remarks.push(`So much ${s.dominant}. You must really like ${s.dominant}. Nobody else does, but you do, and that's what counts.`);
    }
    if (s.symmetry < 0.62) {
        remarks.push(pick(r, ["The two sides don't match, but I'm sure that's on purpose. Things are on purpose now.", 'One sleeve is having a very different Christmas from the other.']));
    }
    else if (s.busy > 0.25) {
        remarks.push('At least it matches on both sides. Even mistakes look planned when they match.');
    }
    if (s.busy > 0.33) {
        remarks.push("There's so much going on. It's like Christmas dinner when your uncle starts on politics.");
    }
    if (s.colorsUsed >= 8) {
        remarks.push(`${s.colorsUsed} colors. I've had four colors of yarn since 1974 and they've done me fine.`);
    }
    else if (s.colorsUsed <= 2) {
        remarks.push(`Only ${s.colorsUsed === 1 ? 'one color' : 'two colors'}? We weren't rationing, dear.`);
    }
    if (uglifies >= 3)
        remarks.push(pick(r, ['Did you press that button again? I heard it. I hear everything.', "Stop pressing the button. I know about the button."]));
    const chosen = remarks.sort(() => r() - 0.5).slice(0, 2);
    const opening = pick(r, bracket(OPENINGS, score));
    const closing = pick(r, CLOSINGS);
    return {
        score,
        rating: bracket(RATINGS, score),
        text: [opening, ...chosen, closing].join(' '),
        short: opening,
    };
};
