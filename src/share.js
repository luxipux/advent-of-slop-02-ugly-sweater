// The whole sweater fits in the link: the color of each stitch, run-length encoded, in base64url.
import { MASK, YARNS, blankGrid } from './sweater.js';
const VERSION = 1;
export const encode = (g, uglifies) => {
    const bytes = [VERSION, Math.min(255, uglifies)];
    let prev = -1;
    let run = 0;
    const flush = () => {
        if (run)
            bytes.push(prev, run);
    };
    for (let i = 0; i < g.length; i++) {
        if (!MASK[i])
            continue;
        const c = g[i] ?? 0;
        if (c === prev && run < 255)
            run++;
        else {
            flush();
            prev = c;
            run = 1;
        }
    }
    flush();
    let bin = '';
    for (const b of bytes)
        bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const decode = (text) => {
    try {
        const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
        const bytes = Array.from(bin, (ch) => ch.charCodeAt(0));
        if (bytes[0] !== VERSION)
            return null;
        const grid = blankGrid(1);
        let i = 0;
        for (let p = 2; p + 1 < bytes.length; p += 2) {
            const c = bytes[p] ?? 0;
            let run = bytes[p + 1] ?? 0;
            if (c >= YARNS.length)
                return null;
            while (run > 0 && i < grid.length) {
                if (MASK[i]) {
                    grid[i] = c;
                    run--;
                }
                i++;
            }
        }
        return { grid, uglifies: bytes[1] ?? 0 };
    }
    catch {
        return null;
    }
};
export const fromHash = () => {
    const m = /[#&]s=([A-Za-z0-9_-]+)/.exec(location.hash);
    return m?.[1] ? decode(m[1]) : null;
};
export const linkFor = (g, uglifies) => {
    const url = new URL(location.href);
    url.hash = `s=${encode(g, uglifies)}`;
    return url.toString();
};
