// Grandma's Knitting Corner: paint a sweater, uglify it, ask Grandma, share it, wear it.
import {
  COLS,
  ROWS,
  STITCH_RATIO,
  YARNS,
  blankGrid,
  drawSweater,
  flood,
  grandmasSweater,
  idx,
  knittable,
  line,
  sweaterImage,
  sweaterPixelSize,
  uglify,
  MASK,
  type Grid,
} from './sweater.ts';
import { judge } from './grandma.ts';
import * as sound from './audio.ts';
import { fromHash, linkFor } from './share.ts';
import { setupWear } from './wear.ts';

const $ = <T extends HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`Missing ${sel}`);
  return el;
};

const canvas = $<HTMLCanvasElement>('#sweater');
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
const stage = $<HTMLElement>('.stage');
const yarnBox = $<HTMLElement>('#yarns');
const verdictEl = $<HTMLElement>('#verdict');
const portrait = document.querySelector<SVGSVGElement>('.portrait');
const toastEl = $<HTMLElement>('#toast');

type Tool = 'brush' | 'chunky' | 'fill';

const state = {
  grid: grandmasSweater() as Grid,
  yarn: 0,
  tool: 'brush' as Tool,
  uglifies: 0,
  cursed: false,
  undo: [] as Grid[],
  hover: null as { x: number; y: number } | null,
  dirty: true,
  lastVerdict: "This is the one I made for you. Go on, change it. I won't be offended.",
};

// ---------- toast ----------

let toastTimer = 0;
const toast = (text: string): void => {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2600);
};

// ---------- drawing ----------

let size = 10;
const resize = (): void => {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cssWidth = canvas.clientWidth || stage.clientWidth;
  size = (cssWidth * dpr) / (COLS + 1);
  const px = sweaterPixelSize(size);
  canvas.width = px.width;
  canvas.height = px.height;
  state.dirty = true;
};

const render = (): void => {
  if (state.dirty) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const r = state.tool === 'chunky' ? 1 : 0;
    drawSweater(ctx, state.grid, {
      size,
      shadow: true,
      hover: state.hover && state.tool !== 'fill' ? { ...state.hover, radius: r } : state.hover ? { ...state.hover, radius: 0 } : null,
    });
    state.dirty = false;
  }
  requestAnimationFrame(render);
};

const cellAt = (e: PointerEvent): { x: number; y: number } => {
  const rect = canvas.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * canvas.width - size / 2;
  const py = ((e.clientY - rect.top) / rect.height) * canvas.height - size / 2;
  return { x: Math.floor(px / size), y: Math.floor(py / (size * STITCH_RATIO)) };
};

// ---------- yarn basket ----------

const yarnLabel = document.createElement('p');
yarnLabel.className = 'yarn-name';

const renderYarns = (fresh = false): void => {
  yarnBox.replaceChildren();
  YARNS.forEach((y, i) => {
    if (y.cursed && !state.cursed) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `yarn${fresh && y.cursed ? ' new' : ''}`;
    b.style.setProperty('--c', y.hex);
    b.style.animationDelay = `${(i - 6) * 70}ms`;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(i === state.yarn));
    b.setAttribute('aria-label', y.name);
    b.title = y.name;
    b.addEventListener('click', () => {
      state.yarn = i;
      sound.wake();
      sound.jingle(0.1);
      renderYarns();
    });
    yarnBox.append(b);
  });
  yarnLabel.textContent = `Knitting with ${YARNS[state.yarn]?.name ?? ''}`;
  $<HTMLElement>('#cursed-note').hidden = !state.cursed;
};
yarnBox.after(yarnLabel);

const unlockCursed = (): void => {
  if (state.cursed) return;
  state.cursed = true;
  renderYarns(true);
  toast('New yarn in the basket. Grandma did not buy it.');
};

// ---------- editing ----------

const snapshot = (): void => {
  state.undo.push(state.grid.slice());
  if (state.undo.length > 60) state.undo.shift();
};

let wear: { refresh: () => void } | null = null;
let changeTimer = 0;
const changed = (): void => {
  state.dirty = true;
  clearTimeout(changeTimer);
  changeTimer = window.setTimeout(() => wear?.refresh(), 250);
};

const paint = (x: number, y: number): boolean => {
  const r = state.tool === 'chunky' ? 1 : 0;
  let any = false;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (!knittable(x + dx, y + dy)) continue;
      const i = idx(x + dx, y + dy);
      if (state.grid[i] !== state.yarn) {
        state.grid[i] = state.yarn;
        any = true;
      }
    }
  }
  return any;
};

let stroke: { id: number; x: number; y: number } | null = null;
let clicks = 0;

canvas.addEventListener('pointerdown', (e) => {
  sound.wake();
  const c = cellAt(e);
  if (state.tool === 'fill') {
    if (!knittable(c.x, c.y)) return;
    snapshot();
    if (flood(state.grid, c.x, c.y, state.yarn)) {
      sound.jingle(0.14);
      sound.click();
      changed();
    } else state.undo.pop();
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  snapshot();
  stroke = { id: e.pointerId, ...c };
  if (paint(c.x, c.y)) {
    sound.click();
    changed();
  }
});

canvas.addEventListener('pointermove', (e) => {
  const c = cellAt(e);
  const over = knittable(c.x, c.y) ? c : null;
  if (over?.x !== state.hover?.x || over?.y !== state.hover?.y) {
    state.hover = over;
    state.dirty = true;
  }
  if (!stroke || stroke.id !== e.pointerId) return;
  let any = false;
  line(stroke.x, stroke.y, c.x, c.y, (x, y) => {
    if (paint(x, y)) any = true;
  });
  stroke.x = c.x;
  stroke.y = c.y;
  if (any) {
    if (clicks++ % 2 === 0) sound.click();
    changed();
  }
});

const endStroke = (): void => {
  if (stroke) {
    // drop the undo step if nothing changed
    const last = state.undo[state.undo.length - 1];
    if (last && last.every((v, i) => v === state.grid[i])) state.undo.pop();
  }
  stroke = null;
};
canvas.addEventListener('pointerup', endStroke);
canvas.addEventListener('pointercancel', endStroke);
canvas.addEventListener('pointerleave', () => {
  state.hover = null;
  state.dirty = true;
});

const undo = (): void => {
  const prev = state.undo.pop();
  if (!prev) {
    toast('Nothing to unpick.');
    return;
  }
  state.grid = prev;
  changed();
};

const needles = [...document.querySelectorAll<HTMLButtonElement>('.tool')];
const chooseNeedle = (b: HTMLButtonElement, focus = false): void => {
  state.tool = (b.dataset.tool as Tool) ?? 'brush';
  for (const t of needles) {
    t.setAttribute('aria-checked', String(t === b));
    t.tabIndex = t === b ? 0 : -1;
  }
  if (focus) b.focus();
  state.dirty = true;
};
needles.forEach((b, i) => {
  b.addEventListener('click', () => chooseNeedle(b));
  // a radiogroup moves with the arrow keys
  b.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = needles[(i + step + needles.length) % needles.length];
    if (next) chooseNeedle(next, true);
  });
});

$('#undo').addEventListener('click', undo);

$('#reset').addEventListener('click', () => {
  snapshot();
  state.grid = grandmasSweater();
  state.uglifies = 0;
  changed();
  say("There. Back the way I made it. Wasn't that nice?");
});

$('#blank').addEventListener('click', () => {
  snapshot();
  const g = blankGrid(state.yarn);
  state.grid = g;
  changed();
  toast(`A plain ${YARNS[state.yarn]?.name ?? ''} sweater. A fresh start.`);
});

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undo();
  }
});

// ---------- grandma ----------

let typing = 0;
const verdictLive = $<HTMLElement>('#verdict-live');
const say = (text: string, mood = 0.5): void => {
  state.lastVerdict = text;
  clearInterval(typing);
  // screen readers get the whole sentence at once; the typewriter below is only for the eyes
  verdictLive.textContent = text;
  // mood 0 is pleased, 1 is horrified
  const mouth = portrait?.querySelector('#mouth');
  const curve = 7 - mood * 13;
  mouth?.setAttribute('d', `M50 92q10 ${curve.toFixed(1)} 20 0`);
  const lift = mood * 5;
  portrait?.querySelector('#brow-l')?.setAttribute('d', `M38 ${56 - lift}q8 -4 15 ${lift}`);
  portrait?.querySelector('#brow-r')?.setAttribute('d', `M67 ${56}q7 -4 15 ${-lift}`);
  if (sound.prefersReducedMotion()) {
    portrait?.classList.remove('talking');
    verdictEl.textContent = text;
    return;
  }
  verdictEl.textContent = '';
  portrait?.classList.add('talking');
  let i = 0;
  typing = window.setInterval(() => {
    i += 2;
    verdictEl.textContent = text.slice(0, i);
    if (i >= text.length) {
      clearInterval(typing);
      portrait?.classList.remove('talking');
    }
  }, 22);
};

const askGrandma = (): void => {
  const v = judge(state.grid, state.uglifies);
  say(v.text, v.score / 100);
  sound.hmm();
  $<HTMLElement>('#score').hidden = false;
  $<HTMLElement>('#score-num').textContent = `${v.score}%`;
  $<HTMLElement>('#rating').textContent = v.rating;
  requestAnimationFrame(() => {
    $<HTMLElement>('#meter-fill').style.width = `${v.score}%`;
  });
  lastShort = v.short;
};
let lastShort = 'I made it with love.';

$('#ask').addEventListener('click', () => {
  sound.wake();
  askGrandma();
});

$('#uglify').addEventListener('click', () => {
  sound.wake();
  snapshot();
  const what = uglify(state.grid, (Math.random() * 2 ** 32) >>> 0);
  state.uglifies++;
  unlockCursed();
  changed();
  sound.cascade();
  stage.classList.remove('shake');
  void stage.offsetWidth;
  stage.classList.add('shake');
  toast(`Uglified: ${what.join(' · ')}`);
  setTimeout(askGrandma, 450);
});

// ---------- share ----------

$('#share').addEventListener('click', async () => {
  sound.wake();
  const url = linkFor(state.grid, state.uglifies);
  history.replaceState(null, '', url);
  const data = { title: "Grandma's Knitting Corner", text: 'Look what I knitted. Grandma has opinions.', url };
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share(data);
      return;
    }
  } catch {
    return; // closed the share sheet
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copied. Anyone who opens it gets this exact sweater.');
  } catch {
    toast('The link is in the address bar now. Copy it from there.');
  }
  sound.jingle(0.12);
});

// ---------- sound toggle ----------

const muteBtn = $<HTMLButtonElement>('#mute');
const showMute = (): void => {
  muteBtn.textContent = sound.isMuted() ? '🔕' : '🔔';
  muteBtn.setAttribute('aria-pressed', String(sound.isMuted()));
  muteBtn.title = sound.isMuted() ? 'Sound off' : 'Sound on';
};
muteBtn.addEventListener('click', () => {
  sound.setMuted(!sound.isMuted());
  sound.wake();
  showMute();
  sound.jingle(0.14);
});
showMute();

document.addEventListener('pointerdown', () => sound.wake(), { capture: true });

// ---------- wear it ----------

wear = setupWear({
  input: $<HTMLInputElement>('#photo'),
  canvas: $<HTMLCanvasElement>('#wear-canvas'),
  size: $<HTMLInputElement>('#wear-size'),
  tilt: $<HTMLInputElement>('#wear-tilt'),
  download: $<HTMLButtonElement>('#wear-download'),
  empty: $<HTMLElement>('#wear-empty'),
  controls: $<HTMLElement>('#wear-controls'),
  sweater: () => sweaterImage(state.grid, 18),
  caption: () => lastShort,
  notify: toast,
});

// ---------- start ----------

const loadShared = (): boolean => {
  const shared = fromHash();
  if (!shared) return false;
  state.grid = shared.grid;
  state.uglifies = shared.uglifies;
  if (shared.grid.some((c, i) => MASK[i] && YARNS[c]?.cursed)) state.cursed = true;
  return true;
};

const fromLink = loadShared();
renderYarns();
resize();
new ResizeObserver(resize).observe(stage);
render();
if (fromLink) setTimeout(askGrandma, 400);

window.addEventListener('hashchange', () => {
  if (loadShared()) {
    renderYarns();
    changed();
    askGrandma();
  }
});

// for tests and the curious
Object.assign(window, { grandma: { state, ROWS, COLS } });
