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
  notify: (message: string) => void;
}

const FILE_NAME = 'my-ugly-sweater.png';

// Phone photos carry their rotation in EXIF; from-image applies it. Older browsers fall back to an <img>,
// which applies it by itself in current browsers.
const loadPhoto = async (file: File): Promise<CanvasImageSource & { width: number; height: number }> => {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return Object.assign(img, { width: img.naturalWidth, height: img.naturalHeight });
    } finally {
      URL.revokeObjectURL(url);
    }
  }
};

// The canvas as a PNG Blob, made without waiting, so sharing still counts as part of the tap.
const pngBlob = (canvas: HTMLCanvasElement): Blob => {
  const bin = atob(canvas.toDataURL('image/png').split(',')[1] ?? '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: 'image/png' });
};

const canShareFiles = (): boolean => {
  try {
    const probe = new File([new Uint8Array(1)], FILE_NAME, { type: 'image/png' });
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
};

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

  o.input.addEventListener('change', async () => {
    const file = o.input.files?.[0];
    if (!file) return;
    let img: CanvasImageSource & { width: number; height: number };
    try {
      img = await loadPhoto(file);
    } catch {
      o.notify("Grandma couldn't open that picture. Try another one.");
      return;
    }
    const k = Math.min(1, MAX / Math.max(img.width, img.height));
    photo = document.createElement('canvas');
    photo.width = Math.round(img.width * k);
    photo.height = Math.round(img.height * k);
    (photo.getContext('2d') as CanvasRenderingContext2D).drawImage(img, 0, 0, photo.width, photo.height);
    if ('close' in img && typeof img.close === 'function') img.close();
    cx = 0.5;
    cy = 0.62;
    o.empty.hidden = true;
    o.canvas.hidden = false;
    o.controls.hidden = false;
    draw();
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
    const blob = pngBlob(out);
    if (canShareFiles()) {
      const file = new File([blob], FILE_NAME, { type: 'image/png' });
      navigator
        .share({ files: [file], title: 'My ugly sweater' })
        .then(() => o.notify('Shared. Grandma would like a copy for the fridge.'))
        .catch((e: unknown) => {
          if (!(e instanceof DOMException && e.name === 'AbortError')) o.notify("That didn't work. Try once more.");
        });
      return;
    }
    const url = URL.createObjectURL(blob);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    const tab = window.open(url, '_blank');
    if (tab) {
      o.notify('The picture opened in a new tab. Save it from there.');
      return;
    }
    // pop-ups blocked: fall back to a plain download
    const a = document.createElement('a');
    a.href = url;
    a.download = FILE_NAME;
    a.click();
    o.notify(`Downloading ${FILE_NAME}.`);
  });

  return {
    refresh: () => {
      sweater = o.sweater();
      draw();
    },
  };
};
