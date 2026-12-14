import { useEffect, useLayoutEffect, useRef } from 'react';
import { isReducedMotion } from '../../lib/motionPref';
import { splash } from '../../lib/splash';

/*
  Die Wasser-Kachel als kleiner Kanister:
  - Oberfläche aus Federn, die sich gegenseitig anstoßen (Wellen laufen durch)
  - beim Hinzufügen fallen Tropfen hinein und schlagen Wellen
  - Antippen oder Wischen über die Kachel bewegt das Wasser
  - ist das Ziel erreicht, schwappt es oben einmal über (Spritzer über den Bildschirm)
*/

const COLS = 36;
const TOP_PAD = 4;
const K = 0.025; // Federhärte der Oberfläche
const DAMP = 0.028; // Dämpfung
const SPREAD = 0.18; // wie stark Nachbarn mitgezogen werden
const GRAVITY = 0.32;

type RGB = [number, number, number];

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: 'pour' | 'spray';
}

interface Bubble {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
}

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const rand = (a: number, b: number) => a + Math.random() * (b - a);

function toRgb(hex: string): RGB {
  let h = hex.trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return Number.isNaN(n) ? [60, 200, 222] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const mix = (c: RGB, to: RGB, t: number): RGB => [c[0] + (to[0] - c[0]) * t, c[1] + (to[1] - c[1]) * t, c[2] + (to[2] - c[2]) * t].map(Math.round) as RGB;
const rgba = (c: RGB, a: number) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

class WaterSim {
  private ctx: CanvasRenderingContext2D;
  private host: HTMLElement;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private d = new Float32Array(COLS); // Auslenkung je Spalte (px, + = nach unten)
  private v = new Float32Array(COLS);
  private ld = new Float32Array(COLS);
  private rd = new Float32Array(COLS);
  private base: number; // aktueller Füllstand 0…1
  private baseV = 0;
  private target: number;
  private drops: Drop[] = [];
  private pending: { at: number; x: number }[] = [];
  private bubbles: Bubble[] = [];
  private burst: 'big' | 'small' | null = null;
  private burstAt = 0;
  private t = 0;
  private last = 0;
  private raf = 0;
  private visible = true;
  /** Wird jedes Mal neu gelesen, damit die Einstellung in der App sofort greift */
  private get reduced() {
    return isReducedMotion();
  }
  private color: RGB = [60, 200, 222];
  private light = false;
  private goalMl = 2500;
  private lastX = 0;
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  private mo: MutationObserver;

  constructor(
    private canvas: HTMLCanvasElement,
    frac: number,
    goalMl: number
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.host = canvas.parentElement!;
    this.base = this.target = clamp(frac, 0, 1);
    this.goalMl = goalMl;
    this.readColor();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      this.kick();
    });
    this.io.observe(canvas);
    this.mo = new MutationObserver(() => {
      this.readColor();
      this.kick();
    });
    this.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    document.addEventListener('visibilitychange', this.kick);
    this.host.addEventListener('pointerdown', this.onDown);
    this.host.addEventListener('pointermove', this.onMove);
    this.resize();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.ro.disconnect();
    this.io.disconnect();
    this.mo.disconnect();
    document.removeEventListener('visibilitychange', this.kick);
    this.host.removeEventListener('pointerdown', this.onDown);
    this.host.removeEventListener('pointermove', this.onMove);
  }

  /** Neuer Füllstand. delta > 0: Tropfen fallen hinein. */
  setLevel(frac: number, prevFrac: number, delta: number, goalMl: number) {
    this.goalMl = goalMl;
    const next = clamp(frac, 0, 1);
    if (this.reduced) {
      this.base = this.target = next;
      this.draw();
      return;
    }
    if (delta > 0) {
      const x0 = this.w * 0.72;
      for (let j = 0; j < 7; j++) this.pending.push({ at: this.t + j * 2.6, x: x0 + rand(-3, 3) });
      if (prevFrac < 1 && frac >= 1) this.burst = 'big';
      else if (prevFrac >= 1) {
        this.burst = 'small';
        this.burstAt = this.t + 26;
      }
    } else if (delta < 0) {
      // Wasser wird weniger: einmal hin und her schwappen
      this.v[0] -= 2.6;
      this.v[1] -= 1.3;
      this.v[COLS - 1] += 2.6;
      this.v[COLS - 2] += 1.3;
    }
    this.target = next;
    this.kick();
  }

  private readColor() {
    this.color = toRgb(getComputedStyle(this.canvas).getPropertyValue('--water') || '#3cc8de');
    this.light = document.documentElement.dataset.theme === 'light';
  }

  private resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.w = r.width;
    this.h = r.height;
    this.canvas.width = Math.max(1, Math.round(r.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * this.dpr));
    this.draw();
    this.kick();
  }

  private kick = () => {
    if (this.reduced) {
      this.draw();
      return;
    }
    if (!this.raf && this.visible && document.visibilityState === 'visible') {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
  };

  private frame = (now: number) => {
    this.raf = 0;
    const dt = Math.min(3, (now - this.last) / 16.667);
    this.last = now;
    const steps = Math.max(1, Math.ceil(dt));
    for (let i = 0; i < steps; i++) this.step(dt / steps);
    this.draw();
    if (this.visible && document.visibilityState === 'visible') this.raf = requestAnimationFrame(this.frame);
  };

  private col(x: number) {
    return clamp(Math.round((x / Math.max(1, this.w)) * (COLS - 1)), 0, COLS - 1);
  }

  private surfaceY(frac: number) {
    return this.h - frac * (this.h - TOP_PAD);
  }

  private surfaceAt(x: number) {
    return this.surfaceY(this.base) + this.d[this.col(x)];
  }

  private impulse(x: number, strength: number) {
    const c = this.col(x);
    this.v[c] += strength;
    if (c > 0) this.v[c - 1] += strength * 0.5;
    if (c < COLS - 1) this.v[c + 1] += strength * 0.5;
  }

  private onDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const r = this.canvas.getBoundingClientRect();
    this.lastX = e.clientX - r.left;
    this.impulse(this.lastX, 3.2);
    this.kick();
  };

  private onMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.buttons === 0) return;
    const r = this.canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const dx = x - this.lastX;
    this.lastX = x;
    this.impulse(x, clamp(Math.abs(dx) * 0.25, 0, 2.5));
  };

  private fireBurst(kind: 'big' | 'small') {
    // Oberfläche nach oben werfen …
    for (let i = 0; i < COLS; i++) {
      const bell = Math.sin((i / (COLS - 1)) * Math.PI);
      this.v[i] -= (kind === 'big' ? 5.5 : 2.5) * (0.4 + bell * 0.6);
    }
    // … und oben aus der Kachel herausspritzen lassen
    const r = this.canvas.getBoundingClientRect();
    splash({ left: r.left, top: r.top + TOP_PAD, width: r.width }, mix(this.color, [255, 255, 255], 0.12), kind === 'big' ? 70 : 18);
  }

  private step(dt: number) {
    this.t += dt;

    // Füllstand folgt dem Ziel mit etwas Nachschwingen
    const acc = (this.target - this.base) * 0.012 - this.baseV * 0.12;
    this.baseV += acc * dt;
    this.base += this.baseV * dt;

    // Federn der Oberfläche
    const { d, v, ld, rd } = this;
    for (let i = 0; i < COLS; i++) {
      v[i] += (-K * d[i] - DAMP * v[i]) * dt;
      d[i] += v[i] * dt;
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < COLS; i++) {
        if (i > 0) {
          ld[i] = SPREAD * (d[i] - d[i - 1]);
          v[i - 1] += ld[i] * dt;
        }
        if (i < COLS - 1) {
          rd[i] = SPREAD * (d[i] - d[i + 1]);
          v[i + 1] += rd[i] * dt;
        }
      }
      for (let i = 0; i < COLS; i++) {
        if (i > 0) d[i - 1] += ld[i] * dt;
        if (i < COLS - 1) d[i + 1] += rd[i] * dt;
      }
    }

    // geplante Tropfen starten
    if (this.pending.length) {
      this.pending = this.pending.filter((p) => {
        if (p.at > this.t) return true;
        this.drops.push({ x: p.x, y: -6, vx: rand(-0.15, 0.15), vy: rand(1.2, 2.2), r: rand(2.2, 3.2), kind: 'pour' });
        return false;
      });
    }

    // Tropfen bewegen; beim Auftreffen Welle + kleine Spritzer
    const spawned: Drop[] = [];
    this.drops = this.drops.filter((p) => {
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < 2 || p.x > this.w - 2) {
        p.x = clamp(p.x, 2, this.w - 2);
        p.vx *= -0.5;
      }
      const surface = Math.min(this.surfaceAt(p.x), this.h);
      if (p.vy > 0 && p.y >= surface) {
        if (p.kind === 'pour') {
          this.impulse(p.x, Math.min(3, p.vy * 0.32));
          for (let k = 0; k < 2; k++) {
            spawned.push({ x: p.x, y: surface - 1, vx: rand(-1.6, 1.6), vy: -rand(1.4, 3), r: rand(0.9, 1.6), kind: 'spray' });
          }
        } else {
          this.impulse(p.x, 0.5);
        }
        return false;
      }
      return true;
    });
    if (spawned.length) this.drops.push(...spawned);

    // Überschwappen
    if (this.burst === 'big' && this.base >= 0.97) {
      this.fireBurst('big');
      this.burst = null;
    } else if (this.burst === 'small' && this.t >= this.burstAt) {
      this.fireBurst('small');
      this.burst = null;
    }

    // Luftbläschen
    const want = this.base > 0.08 ? Math.round(3 + this.base * 6) : 0;
    while (this.bubbles.length < want) this.bubbles.push(this.newBubble(true));
    if (this.bubbles.length > want) this.bubbles.length = want;
    const sy = this.surfaceY(this.base);
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      b.y -= b.speed * dt;
      b.x += Math.sin(this.t * 0.06 + b.phase) * 0.18 * dt;
      if (b.y < sy + 6) this.bubbles[i] = this.newBubble(false);
    }
  }

  private newBubble(anywhere: boolean): Bubble {
    const sy = this.surfaceY(this.base);
    return {
      x: rand(10, Math.max(12, this.w - 18)),
      y: anywhere ? rand(sy + 10, this.h) : this.h + rand(0, 20),
      r: rand(0.9, 2.2),
      speed: rand(0.25, 0.6),
      phase: rand(0, Math.PI * 2)
    };
  }

  /** Oberfläche als Punktliste (inkl. ruhiger Grunddünung) */
  private surface(offset: number, phase: number) {
    const sy = this.surfaceY(this.base);
    const calm = this.reduced ? 0 : Math.min(1, this.base * 6) * 1.4;
    const pts: number[] = [];
    for (let i = 0; i < COLS; i++) {
      const swell = Math.sin(this.t * 0.045 + i * 0.42 + phase) * 0.6 + Math.sin(this.t * 0.027 - i * 0.23 + phase) * 0.4;
      pts.push(sy + this.d[i] + swell * calm + offset);
    }
    return pts;
  }

  private tracePath(pts: number[], close: boolean) {
    const { ctx, w, h } = this;
    const step = w / (COLS - 1);
    ctx.beginPath();
    if (close) {
      ctx.moveTo(0, h);
      ctx.lineTo(0, pts[0]);
    } else {
      ctx.moveTo(0, pts[0]);
    }
    for (let i = 0; i < COLS - 1; i++) {
      const x = i * step;
      const mx = x + step / 2;
      const my = (pts[i] + pts[i + 1]) / 2;
      ctx.quadraticCurveTo(x, pts[i], mx, my);
    }
    ctx.lineTo(w, pts[COLS - 1]);
    if (close) {
      ctx.lineTo(w, h);
      ctx.closePath();
    }
  }

  private draw() {
    const { ctx, w, h, dpr, color, light } = this;
    if (!w || !h) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const bright = mix(color, [255, 255, 255], light ? 0.25 : 0.45);
    const deep = mix(color, [0, 0, 0], light ? 0.15 : 0.45);

    if (this.base > 0.002) {
      const sy = this.surfaceY(this.base);

      // hintere Welle für Tiefe
      this.tracePath(this.surface(-2.5, 2.1), true);
      ctx.fillStyle = rgba(color, light ? 0.16 : 0.22);
      ctx.fill();

      // Wasserkörper
      const front = this.surface(0, 0);
      this.tracePath(front, true);
      const g = ctx.createLinearGradient(0, Math.max(0, sy - 6), 0, h);
      g.addColorStop(0, rgba(color, light ? 0.42 : 0.6));
      g.addColorStop(0.45, rgba(color, light ? 0.3 : 0.4));
      g.addColorStop(1, rgba(deep, light ? 0.3 : 0.5));
      ctx.fillStyle = g;
      ctx.fill();

      // Bläschen
      ctx.lineWidth = 1;
      for (const b of this.bubbles) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${light ? 0.25 : 0.08})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${light ? 0.7 : 0.38})`;
        ctx.stroke();
      }

      // Lichtkante knapp unter der Oberfläche
      this.tracePath(front.map((y) => y + 4), false);
      ctx.strokeStyle = `rgba(255, 255, 255, ${light ? 0.22 : 0.08})`;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Oberfläche
      this.tracePath(front, false);
      ctx.strokeStyle = rgba(bright, 0.95);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Messstriche wie an einem Kanister (alle 500 ml, ganze Liter länger)
    const tick = light ? 'rgba(11, 21, 48, 0.22)' : 'rgba(255, 255, 255, 0.22)';
    ctx.strokeStyle = tick;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    for (let ml = 500; ml < this.goalMl - 100; ml += 500) {
      const y = Math.round(this.surfaceY(ml / this.goalMl)) + 0.5;
      const len = ml % 1000 === 0 ? 11 : 6;
      ctx.beginPath();
      ctx.moveTo(w - 4 - len, y);
      ctx.lineTo(w - 4, y);
      ctx.stroke();
    }

    // fallende Tropfen
    for (const p of this.drops) {
      const stretch = 1 + Math.min(1.2, Math.hypot(p.vx, p.vy) * 0.1);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * stretch, p.r * 0.85, 0, 0, Math.PI * 2);
      ctx.fillStyle = rgba(bright, 0.95);
      ctx.fill();
      ctx.restore();
    }
  }
}

export function WaterTank({ ml, goal }: { ml: number; goal: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sim = useRef<WaterSim | null>(null);
  const prev = useRef(ml);

  // Vor dem ersten Zeichnen anlegen, damit die Kachel nie kurz leer ist
  useLayoutEffect(() => {
    sim.current = new WaterSim(ref.current!, ml / goal, goal);
    return () => {
      sim.current?.destroy();
      sim.current = null;
    };
    // Nur beim Einhängen anlegen; Änderungen laufen über setLevel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const before = prev.current;
    prev.current = ml;
    sim.current?.setLevel(ml / goal, before / goal, ml - before, goal);
  }, [ml, goal]);

  return <canvas ref={ref} className="water-canvas" aria-hidden="true" />;
}
