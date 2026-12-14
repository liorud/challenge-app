import { isReducedMotion } from './motionPref';

// Wasserspritzer über dem ganzen Bildschirm (wie Konfetti, nur aus Tropfen).
// Eine Leinwand wird nur für die Dauer des Spritzers eingeblendet.

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
}

const GRAVITY = 0.3;

let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let parts: Particle[] = [];
let raf = 0;
let last = 0;
let rgb: [number, number, number] = [60, 200, 222];

function ensureCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'splash-layer';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
  }
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/** Lässt Tropfen aus der Oberkante eines Bereichs herausspritzen. */
export function splash(origin: { left: number; top: number; width: number }, color: [number, number, number], count: number) {
  if (isReducedMotion()) return;
  rgb = color;
  ensureCanvas();
  const cx = origin.left + origin.width / 2;
  const half = origin.width / 2;
  for (let i = 0; i < count; i++) {
    const x = origin.left + 8 + Math.random() * (origin.width - 16);
    const side = (x - cx) / half; // -1 links … 1 rechts
    const tiny = Math.random() < 0.35;
    parts.push({
      x,
      y: origin.top + Math.random() * 6,
      vx: side * (1.2 + Math.random() * 2.6) + (Math.random() - 0.5) * 1.6,
      vy: -(3.8 + Math.random() * 7) * (tiny ? 1.15 : 1),
      r: tiny ? 0.9 + Math.random() * 1.2 : 2 + Math.random() * 3,
      age: 0,
      life: 80 + Math.random() * 50
    });
  }
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
}

function frame(now: number) {
  raf = 0;
  const dt = Math.min(2.5, (now - last) / 16.667);
  last = now;
  if (!canvas || !ctx) return;

  const H = window.innerHeight;
  parts = parts.filter((p) => {
    p.vy += GRAVITY * dt;
    p.vx *= 1 - 0.004 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.age += dt;
    return p.age < p.life && p.y < H + 20;
  });

  ctx.clearRect(0, 0, window.innerWidth, H);
  const [r, g, b] = rgb;
  for (const p of parts) {
    const alpha = Math.min(1, (p.life - p.age) / 25) * 0.95;
    const speed = Math.hypot(p.vx, p.vy);
    const stretch = 1 + Math.min(1.3, speed * 0.09);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx));
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r * stretch, p.r * 0.85, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    ctx.fill();
    if (p.r > 1.6) {
      ctx.beginPath();
      ctx.arc(p.r * 0.3 * stretch, -p.r * 0.3, p.r * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.55})`;
      ctx.fill();
    }
    ctx.restore();
  }

  if (parts.length) {
    raf = requestAnimationFrame(frame);
  } else {
    canvas.remove();
    canvas = null;
    ctx = null;
  }
}
