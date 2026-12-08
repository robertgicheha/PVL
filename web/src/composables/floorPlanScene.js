// The floor plan in 3D. Draws, on a <canvas>, the drawing as glowing blueprint lines, then tilts it into an isometric
// view, raises the walls (found from the dark lines of the plan), lays the rendered plan on the floor, labels the rooms
// and slowly turns around it. The website plays it live; the dashboard records it to a WebM video.
// Everything is 2D canvas, so it runs on any phone; no 3D library or outside service is used.

import { mix } from './useBrand.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const phase = (t, start, length) => ease(clamp((t - start) / length));
const lerp = (a, b, t) => a + (b - a) * t;

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

function canvasOf(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Erodes then dilates a 0/1 mask (a morphological "opening"): removes lines thinner than about 2r pixels. */
function opening(mask, w, h, r) {
  if (r < 1) return mask;
  const pass = (src, horizontal, keep) => { // keep = 'min' (erode) or 'max' (dilate), separable box
    const out = new Uint8Array(src.length);
    const [outer, inner] = horizontal ? [h, w] : [w, h];
    for (let o = 0; o < outer; o += 1) {
      let count = 0; // number of 1s in the window
      const at = (i) => (horizontal ? o * w + i : i * w + o);
      for (let i = -r; i <= r; i += 1) if (i >= 0 && i < inner && src[at(i)]) count += 1;
      for (let i = 0; i < inner; i += 1) {
        const size = Math.min(inner - 1, i + r) - Math.max(0, i - r) + 1;
        out[at(i)] = keep === 'min' ? (count === size ? 1 : 0) : (count > 0 ? 1 : 0);
        const leave = i - r; const enter = i + r + 1;
        if (leave >= 0 && src[at(leave)]) count -= 1;
        if (enter < inner && src[at(enter)]) count += 1;
      }
    }
    return out;
  };
  const eroded = pass(pass(mask, true, 'min'), false, 'min');
  return pass(pass(eroded, true, 'max'), false, 'max');
}

/**
 * Builds the pictures the scene needs from the plan images. Slow-ish (a few hundred ms), so it runs once.
 * options: { render, drawing (Image elements, either may be missing), threshold (0-255, darker counts as wall),
 *            wall (thinnest wall in pixels at 1600 wide), maxSize }
 */
export function prepare({ render, drawing, threshold = 150, wall = 4, maxSize = 1600 }) {
  const base = render || drawing;
  if (!base) throw new Error('Add a floor plan picture first');
  const scale = Math.min(1, maxSize / Math.max(base.naturalWidth, base.naturalHeight));
  const w = Math.round(base.naturalWidth * scale);
  const h = Math.round(base.naturalHeight * scale);

  const floor = canvasOf(w, h);
  floor.getContext('2d').drawImage(base, 0, 0, w, h);

  // Walls: dark pixels of the plan, without thin lines (text, dimensions, furniture outlines).
  const source = floor.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  let mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) {
    const lum = 0.2126 * source[i * 4] + 0.7152 * source[i * 4 + 1] + 0.0722 * source[i * 4 + 2];
    mask[i] = lum < threshold && source[i * 4 + 3] > 128 ? 1 : 0;
  }
  mask = opening(mask, w, h, Math.round(wall / 2));
  const paint = (rgba, onlyEdges = false) => {
    const c = canvasOf(w, h);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i += 1) {
      if (!mask[i]) continue;
      if (onlyEdges) {
        const x = i % w; const y = (i / w) | 0;
        const inside = x > 0 && y > 0 && x < w - 1 && y < h - 1 && mask[i - 1] && mask[i + 1] && mask[i - w] && mask[i + w];
        if (inside) continue;
      }
      img.data.set(rgba, i * 4);
    }
    ctx.putImageData(img, 0, 0);
    return c;
  };
  const wallSide = paint([168, 178, 186, 255]);
  const wallTop = paint([248, 250, 252, 255]);
  const wallEdge = paint([255, 255, 255, 255], true);
  const wallCount = mask.reduce((n, v) => n + v, 0);

  // Blueprint lines: every dark line of the drawing (or the plan) as light lines with a soft glow.
  const lineSource = drawing || render;
  const lines = canvasOf(w, h);
  {
    const tmp = canvasOf(w, h);
    const t = tmp.getContext('2d', { willReadFrequently: true });
    t.drawImage(lineSource, 0, 0, w, h);
    const d = t.getImageData(0, 0, w, h);
    for (let i = 0; i < d.data.length; i += 4) {
      const lum = 0.2126 * d.data[i] + 0.7152 * d.data[i + 1] + 0.0722 * d.data[i + 2];
      const a = clamp((200 - lum) / 140) * 255;
      d.data[i] = 214; d.data[i + 1] = 240; d.data[i + 2] = 255; d.data[i + 3] = a;
    }
    lines.getContext('2d').putImageData(d, 0, 0);
  }
  const glow = canvasOf(w, h);
  {
    const g = glow.getContext('2d');
    g.filter = 'blur(6px)';
    g.drawImage(lines, 0, 0);
    g.filter = 'none';
  }
  return { w, h, floor, wallSide, wallTop, wallEdge, lines, glow, wallShare: wallCount / (w * h), mask };
}

/** The wall mask as a picture, for the dashboard's preview of the wall settings. */
export function maskPreview(prepared) {
  const c = canvasOf(prepared.w, prepared.h);
  const ctx = c.getContext('2d');
  ctx.globalAlpha = 0.35;
  ctx.drawImage(prepared.floor, 0, 0);
  ctx.globalAlpha = 1;
  const tinted = canvasOf(prepared.w, prepared.h);
  const t = tinted.getContext('2d');
  t.drawImage(prepared.wallTop, 0, 0);
  t.globalCompositeOperation = 'source-in';
  t.fillStyle = '#05a7e8';
  t.fillRect(0, 0, prepared.w, prepared.h);
  ctx.drawImage(tinted, 0, 0);
  return c;
}

export const TIMELINE = { draw: [0.2, 2.8], tilt: [3, 2.6], labels: 5.4, orbitStart: 5.6, live: 12 };

/**
 * Draws one frame.
 * state: { t (seconds), prepared, width, height, ratio (device pixels), height3d (wall height, px at 1600 wide),
 *          rooms [{label, note, x%, y%}], colours {bg1, bg2, accent}, angle (extra turn from dragging, radians),
 *          captions {eyebrow, title, subtitle} (drawn on the video only), photos [Image], logo (Image), site,
 *          facts [{label, value}], light (lighter scene for small screens) }
 */
export function drawFrame(ctx, state) {
  const { t, prepared: p, width: W, height: H, colours } = state;
  const ratio = state.ratio || 1;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  // Background: the brand's dark colour, a soft light in the middle and a faint blueprint grid.
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
  bg.addColorStop(0, colours.bg2);
  bg.addColorStop(1, colours.bg1);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.strokeStyle = colours.accent;
  ctx.lineWidth = 1;
  const step = Math.max(24, Math.round(W / 40));
  ctx.beginPath();
  for (let x = (W / 2) % step; x < W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = (H / 2) % step; y < H; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();
  ctx.restore();

  const photosAt = state.photosAt ?? Infinity;
  if (t >= photosAt) return drawPhotos(ctx, state, t - photosAt);

  // Camera: top-down while the lines draw, then tilted and turning slowly.
  const tilt = phase(t, ...TIMELINE.tilt);
  // Narrow screens (state.turn, state.orbit) turn the plan less, so a wide plan still fills a phone screen.
  const orbit = t > TIMELINE.orbitStart ? Math.sin((t - TIMELINE.orbitStart) * 0.16) * (state.orbit ?? 0.42) : 0;
  const theta = lerp(0, state.turn ?? -0.62, tilt) + orbit * tilt + (state.angle || 0);
  const k = lerp(1, 0.56, tilt); // vertical squash: 1 is seen from above
  const lift = Math.sqrt(1 - k * k);
  const room = state.captions ? 0.8 : 0.9;
  // Fit the turned plan into the frame.
  const corners = [[-p.w / 2, -p.h / 2], [p.w / 2, -p.h / 2], [p.w / 2, p.h / 2], [-p.w / 2, p.h / 2]]
    .map(([x, y]) => [x * Math.cos(theta) - y * Math.sin(theta), k * (x * Math.sin(theta) + y * Math.cos(theta))]);
  const spanX = Math.max(...corners.map((c) => c[0])) - Math.min(...corners.map((c) => c[0]));
  const spanY = Math.max(...corners.map((c) => c[1])) - Math.min(...corners.map((c) => c[1]));
  const heightPx = (state.height3d || 36) * (p.w / 1600);
  const S = Math.min((W * room) / spanX, (H * room) / (spanY + heightPx * lift)) * lerp(1, 1.04, phase(t, 6, 8));
  const cx = W / 2;
  const cy = H / 2 + (heightPx * lift * S) / 2 + (state.captions ? H * 0.04 : 0);
  const at = (z) => {
    const a = S * Math.cos(theta); const c = -S * Math.sin(theta);
    const b = S * k * Math.sin(theta); const d = S * k * Math.cos(theta);
    const e = cx - (a * p.w) / 2 - (c * p.h) / 2;
    const f = cy - (b * p.w) / 2 - (d * p.h) / 2 - z * S * lift;
    ctx.setTransform(a * ratio, b * ratio, c * ratio, d * ratio, e * ratio, f * ratio);
  };
  const project = (x, y, z) => {
    const px = x - p.w / 2; const py = y - p.h / 2;
    return [cx + S * (px * Math.cos(theta) - py * Math.sin(theta)), cy + S * k * (px * Math.sin(theta) + py * Math.cos(theta)) - z * S * lift];
  };

  // Shadow under the plan.
  ctx.save();
  at(0);
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = 40 * ratio;
  ctx.shadowOffsetY = 18 * ratio;
  ctx.fillStyle = colours.bg1;
  ctx.globalAlpha = tilt;
  ctx.fillRect(0, 0, p.w, p.h);
  ctx.restore();

  // The floor: the rendered plan fades in as the camera tilts.
  const floorIn = phase(t, 3.2, 2);
  if (floorIn > 0) {
    ctx.save();
    at(0);
    ctx.globalAlpha = floorIn;
    ctx.drawImage(p.floor, 0, 0);
    ctx.restore();
  }

  // Blueprint lines drawing themselves from left to right, with a bright scan line.
  const reveal = phase(t, ...TIMELINE.draw);
  const lineAlpha = 1 - 0.85 * floorIn;
  if (lineAlpha > 0.02) {
    ctx.save();
    at(0);
    ctx.beginPath();
    ctx.rect(0, 0, p.w * reveal, p.h);
    ctx.clip();
    ctx.globalAlpha = lineAlpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(p.glow, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(p.lines, 0, 0);
    ctx.restore();
    if (reveal > 0 && reveal < 1) {
      ctx.save();
      at(0);
      const x = p.w * reveal;
      const g = ctx.createLinearGradient(x - 40, 0, x + 4, 0);
      g.addColorStop(0, 'rgba(5,167,232,0)');
      g.addColorStop(1, 'rgba(160,225,255,.9)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 40, 0, 44, p.h);
      ctx.restore();
    }
  }

  // Walls rise: the side colour stacked upwards, then a white top and a glowing edge.
  const rise = phase(t, 3.6, 2.2) * heightPx;
  if (rise > 0.5 && p.wallShare > 0) {
    const layers = Math.max(2, Math.round(rise / (state.light ? 3 : 1.5)));
    ctx.save();
    for (let i = 0; i < layers; i += 1) {
      at((rise * i) / layers);
      ctx.globalAlpha = 0.55 + 0.45 * (i / layers);
      ctx.drawImage(p.wallSide, 0, 0);
    }
    at(rise);
    ctx.globalAlpha = 1;
    ctx.drawImage(p.wallTop, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5;
    ctx.drawImage(p.wallEdge, 0, 0);
    ctx.restore();
  }

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  // Room labels: a dot on the floor, a thin line up and a frosted label.
  const rooms = state.rooms || [];
  const placed = []; // label boxes already drawn, so the next one can move clear of them
  rooms.forEach((r, i) => {
    const show = phase(t, TIMELINE.labels + i * 0.28, 0.5);
    if (show <= 0) return;
    const [fx, fy] = project((r.x / 100) * p.w, (r.y / 100) * p.h, 0);
    let up = (heightPx * S * lift + 16) * show;
    ctx.save();
    ctx.globalAlpha = show;
    ctx.fillStyle = colours.accent;
    ctx.beginPath(); ctx.arc(fx, fy, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.7)';
    const size = state.light ? Math.max(8, Math.min(11, W / 44)) : Math.max(10, Math.min(15, W / 70));
    ctx.font = `600 ${size}px Poppins, system-ui, sans-serif`;
    const label = r.label.toUpperCase();
    const note = r.note || '';
    const tw = Math.max(ctx.measureText(label).width, note ? (ctx.font = `400 ${size * 0.85}px Poppins, system-ui, sans-serif`, ctx.measureText(note).width) : 0);
    const bw = tw + size * 1.4; const bh = note ? size * 2.9 : size * 1.9;
    const bx = fx - bw / 2;
    const hits = (y) => placed.some((q) => bx < q.x + q.w + 3 && bx + bw + 3 > q.x && y < q.y + q.h + 3 && y + bh + 3 > q.y);
    for (let n = 0; n < 6 && hits(fy - up - bh); n += 1) up += bh * 0.6;
    const by = fy - up - bh;
    placed.push({ x: bx, y: by, w: bw, h: bh });
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - up); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(24,26,28,.72)';
    ctx.strokeStyle = colours.accent;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${size}px Poppins, system-ui, sans-serif`;
    ctx.fillText(label, fx, by + size * 0.95);
    if (note) {
      ctx.font = `400 ${size * 0.85}px Poppins, system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      ctx.fillText(note, fx, by + size * 2.05);
    }
    ctx.restore();
  });

  if (state.captions) drawCaptions(ctx, state, t);
}

function drawCaptions(ctx, state, t) {
  const { width: W, height: H, captions: c, colours } = state;
  const show = phase(t, 0.4, 0.8);
  const pad = W * 0.045;
  ctx.save();
  ctx.globalAlpha = show;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = colours.accent;
  ctx.font = `700 ${W * 0.0125}px Poppins, system-ui, sans-serif`;
  ctx.fillText((c.eyebrow || 'PROJECT PLAN').toUpperCase(), pad, pad + W * 0.012);
  ctx.fillStyle = '#fff';
  ctx.font = `700 ${W * 0.03}px Poppins, system-ui, sans-serif`;
  ctx.fillText(c.title || '', pad, pad + W * 0.05, W * 0.6);
  ctx.fillStyle = 'rgba(255,255,255,.78)';
  ctx.font = `400 ${W * 0.015}px Poppins, system-ui, sans-serif`;
  ctx.fillText(c.subtitle || '', pad, pad + W * 0.078, W * 0.6);
  // Facts panel, top right.
  const facts = (state.facts || []).slice(0, 4);
  const f = phase(t, 6.2, 0.8);
  if (facts.length && f > 0) {
    const bw = W * 0.2; const row = W * 0.036;
    const boxH = row * facts.length + W * 0.02;
    const bx = W - pad - bw + (1 - f) * 40; const by = H - pad - boxH;
    ctx.globalAlpha = f;
    ctx.fillStyle = 'rgba(24,26,28,.6)';
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, boxH, 10); ctx.fill(); ctx.stroke();
    facts.forEach((item, i) => {
      const y = by + W * 0.01 + row * i + row * 0.62;
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.font = `400 ${W * 0.0115}px Poppins, system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(item.label, bx + W * 0.014, y);
      ctx.fillStyle = '#fff';
      ctx.font = `600 ${W * 0.0135}px Poppins, system-ui, sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillText(item.value, bx + bw - W * 0.014, y);
    });
  }
  ctx.restore();
}

const PHOTO_TIME = 2.2;
/** Seconds the photo part and the closing card take, for the video length. */
export const photoSeconds = (count) => count * PHOTO_TIME + 3;

function drawPhotos(ctx, state, t) {
  const { width: W, height: H, photos = [], colours } = state;
  const index = Math.floor(t / PHOTO_TIME);
  if (index < photos.length) {
    const img = photos[index];
    const local = (t - index * PHOTO_TIME) / PHOTO_TIME;
    const zoom = 1.04 + local * 0.08;
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom;
    const dw = img.naturalWidth * s; const dh = img.naturalHeight * s;
    const pan = (index % 2 ? -1 : 1) * local * W * 0.03;
    ctx.globalAlpha = clamp(local * 5) * clamp((1 - local) * 6 + 0.2);
    ctx.drawImage(img, (W - dw) / 2 + pan, (H - dh) / 2, dw, dh);
    ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(0, H * 0.6, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.6)');
    ctx.fillStyle = g;
    ctx.fillRect(0, H * 0.6, W, H * 0.4);
    ctx.fillStyle = '#fff';
    ctx.font = `600 ${W * 0.022}px Poppins, system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(state.captions?.title || '', W * 0.045, H - W * 0.045, W * 0.9);
    return;
  }
  // Closing card: logo, project name and website.
  const local = t - photos.length * PHOTO_TIME;
  const show = phase(local, 0, 0.7);
  ctx.save();
  ctx.globalAlpha = show;
  ctx.textAlign = 'center';
  if (state.logo) {
    const lh = H * 0.16; const lw = (state.logo.naturalWidth / state.logo.naturalHeight) * lh;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.roundRect(W / 2 - lw / 2 - 18, H * 0.26 - 14, lw + 36, lh + 28, 12); ctx.fill();
    ctx.drawImage(state.logo, W / 2 - lw / 2, H * 0.26, lw, lh);
  }
  ctx.fillStyle = '#fff';
  ctx.font = `700 ${W * 0.03}px Poppins, system-ui, sans-serif`;
  ctx.fillText(state.captions?.title || '', W / 2, H * 0.58, W * 0.9);
  ctx.fillStyle = colours.accent;
  ctx.font = `600 ${W * 0.017}px Poppins, system-ui, sans-serif`;
  ctx.fillText(state.site || 'pawilventures.com', W / 2, H * 0.66);
  ctx.restore();
}

/** Colours of the scene, from the website's brand colours. */
export function sceneColours() {
  const css = getComputedStyle(document.documentElement);
  const v = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
  const accent = v('--color-brand-500', '#05a7e8');
  // The brand's dark grey with a little brand blue: a blueprint feel.
  return { bg1: mix(v('--color-navy-950', '#373738'), accent, 0.1), bg2: mix(v('--color-navy-800', '#5c5d5e'), accent, 0.16), accent };
}
