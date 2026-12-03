// "Wear it": put the sweater on a photo, move it into place, and save a PNG. The photo never leaves the device.

export interface WearOptions {
  input: HTMLInputElement;
  canvas: HTMLCanvasElement;
  size: HTMLInputElement;
  tilt: HTMLInputElement;
  download: HTMLButtonElement;
  empty: HTMLElement;
  controls: HTMLElement;
  sweater: () => HTMLCanvasElement;
  caption: () => string;
  onSaved: () => void;
}

const MAX = 1600;

export const setupWear = (o: WearOptions): { refresh: () => void } => {
  let photo: HTMLCanvasElement | null = null;
  let sweater = o.sweater();
  // Sweater center as a fraction of the photo, and width as a fraction of the photo's width.
  let cx = 0.5;
  let cy = 0.62;

  const width = (): number => Number(o.size.value) / 100;
  const angle = (): number => (Number(o.tilt.value) * Math.PI) / 180;

  const compose = (ctx: CanvasRenderingContext2D, w: number, h: number): void => {
    if (!photo) return;
    ctx.drawImage(photo, 0, 0, w, h);
    const sw = width() * w;
    const sh = (sweater.height / sweater.width) * sw;
    ctx.save();
    ctx.translate(cx * w, cy * h);
    ctx.rotate(angle());
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = sw * 0.03;
    ctx.shadowOffsetY = sw * 0.01;
    ctx.drawImage(sweater, -sw / 2, -sh / 2, sw, sh);
    ctx.restore();
  };

  const draw = (): void => {
    if (!photo) return;
    const ctx = o.canvas.getContext('2d') as CanvasRenderingContext2D;
    o.canvas.width = photo.width;
    o.canvas.height = photo.height;
    compose(ctx, photo.width, photo.height);
  };

  o.input.addEventListener('change', () => {
    const file = o.input.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
      photo = document.createElement('canvas');
      photo.width = Math.round(img.naturalWidth * k);
      photo.height = Math.round(img.naturalHeight * k);
      (photo.getContext('2d') as CanvasRenderingContext2D).drawImage(img, 0, 0, photo.width, photo.height);
      URL.revokeObjectURL(url);
      cx = 0.5;
      cy = 0.62;
      o.empty.hidden = true;
      o.canvas.hidden = false;
      o.controls.hidden = false;
      draw();
    };
    img.src = url;
  });

  let dragging: { id: number; x: number; y: number } | null = null;
  o.canvas.addEventListener('pointerdown', (e) => {
    if (!photo) return;
    o.canvas.setPointerCapture(e.pointerId);
    dragging = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  o.canvas.addEventListener('pointermove', (e) => {
    if (!dragging || dragging.id !== e.pointerId) return;
    const rect = o.canvas.getBoundingClientRect();
    cx = Math.min(1, Math.max(0, cx + (e.clientX - dragging.x) / rect.width));
    cy = Math.min(1.2, Math.max(-0.2, cy + (e.clientY - dragging.y) / rect.height));
    dragging.x = e.clientX;
    dragging.y = e.clientY;
    draw();
  });
  const stop = (): void => {
    dragging = null;
  };
  o.canvas.addEventListener('pointerup', stop);
  o.canvas.addEventListener('pointercancel', stop);
  o.size.addEventListener('input', draw);
  o.tilt.addEventListener('input', draw);

  o.download.addEventListener('click', () => {
    if (!photo) return;
    const w = photo.width;
    const h = photo.height;
    const bar = Math.round(Math.max(110, w * 0.17));
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h + bar;
    const ctx = out.getContext('2d') as CanvasRenderingContext2D;
    compose(ctx, w, h);
    ctx.fillStyle = '#f6ecd6';
    ctx.fillRect(0, h, w, bar);
    ctx.fillStyle = '#b3202a';
    for (let x = 0; x < w; x += bar * 0.2) ctx.fillRect(x, h, bar * 0.1, bar * 0.06);
    ctx.fillStyle = '#3a2418';
    const pad = bar * 0.18;
    const quote = `Grandma says: “${o.caption()}”`;
    // fit the quote on at most two lines
    let fontSize = bar * 0.22;
    let lines: string[] = [];
    for (; fontSize > 10; fontSize -= 1) {
      ctx.font = `italic ${fontSize}px Georgia, serif`;
      lines = [];
      let cur = '';
      for (const word of quote.split(' ')) {
        const next = cur ? `${cur} ${word}` : word;
        if (ctx.measureText(next).width > w - pad * 2 && cur) {
          lines.push(cur);
          cur = word;
        } else cur = next;
      }
      lines.push(cur);
      if (lines.length <= 2) break;
    }
    ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, pad, h + bar * (lines.length === 1 ? 0.42 : 0.3 + i * 0.27)));
    ctx.font = `bold ${bar * 0.14}px Georgia, serif`;
    ctx.fillStyle = '#8a6a4a';
    ctx.fillText("Grandma's Knitting Corner · Advent of AI Slop, Day 2", pad, h + bar * 0.84);
    out.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'my-ugly-sweater.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      o.onSaved();
    }, 'image/png');
  });

  return {
    refresh: () => {
      sweater = o.sweater();
      draw();
    },
  };
};
