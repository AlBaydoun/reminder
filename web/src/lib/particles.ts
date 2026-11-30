/**
 * Particle bursts, drawn on one shared canvas.
 *
 * One canvas for the whole app, created on the first burst, and a frame loop
 * that runs only while something is in flight — so a celebration costs
 * nothing at all when nobody is celebrating. Particles are plain objects in an
 * array and the drawing is immediate-mode 2D: there is no framework state per
 * particle, which is what lets a burst be thrown on every single completion
 * without a dropped frame.
 */

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'dot' | 'square' | 'star' | 'ribbon';
  rotation: number;
  spin: number;
}

let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let particles: Particle[] = [];
let frame = 0;
let last = 0;

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function ensureCanvas() {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.className = 'particle-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: '9999',
  });
  document.body.appendChild(canvas);
  ctx = canvas.getContext('2d');
  resize();
  window.addEventListener('resize', resize);
}

function resize() {
  if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawStar(c: CanvasRenderingContext2D, r: number) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 ? r * 0.45 : r;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    c.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
  }
  c.closePath();
  c.fill();
}

function tick(now: number) {
  if (!ctx || !canvas) return;
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  particles = particles.filter((p) => p.life < p.maxLife);
  for (const p of particles) {
    p.life += dt;
    p.vy += 900 * dt * (p.shape === 'ribbon' ? 0.35 : 1); // gravity; ribbons flutter down
    p.vx *= 1 - 1.8 * dt; // air drag
    p.vy *= 1 - 0.9 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rotation += p.spin * dt;

    const t = p.life / p.maxLife;
    ctx.save();
    // Fade only in the last third, so the burst reads at full strength first.
    ctx.globalAlpha = t < 0.66 ? 1 : 1 - (t - 0.66) / 0.34;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    const size = p.size * (p.shape === 'dot' ? 1 - t * 0.5 : 1);
    if (p.shape === 'dot') {
      ctx.beginPath();
      ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === 'square') {
      ctx.fillRect(-size / 2, -size / 2, size, size);
    } else if (p.shape === 'star') {
      drawStar(ctx, size / 2);
    } else {
      // A ribbon turns as it falls: its width follows the cosine of its spin.
      ctx.fillRect(-size / 2, -size * 0.15 * Math.abs(Math.cos(p.rotation * 2)), size, size * 0.3);
    }
    ctx.restore();
  }

  if (particles.length) frame = requestAnimationFrame(tick);
  else {
    frame = 0;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
}

export interface BurstOptions {
  count?: number;
  /** Launch speed, px/s. */
  power?: number;
  colors?: string[];
  shapes?: Particle['shape'][];
  /** Direction in radians and how wide the fan is; a full circle by default. */
  angle?: number;
  spread?: number;
  life?: number;
  size?: number;
}

const DEFAULT_COLORS = ['#7ce7ff', '#a68bff', '#ff7ce0', '#ffe066', '#3ddc97'];

export function burst(x: number, y: number, options: BurstOptions = {}) {
  if (typeof window === 'undefined' || reducedMotion()) return;
  ensureCanvas();
  const count = options.count ?? 16;
  const power = options.power ?? 420;
  const colors = options.colors ?? DEFAULT_COLORS;
  const shapes = options.shapes ?? ['dot', 'square', 'star'];
  const angle = options.angle ?? -Math.PI / 2;
  const spread = options.spread ?? Math.PI * 2;
  const life = options.life ?? 0.9;
  const size = options.size ?? 8;

  for (let i = 0; i < count; i++) {
    const a = angle + (Math.random() - 0.5) * spread;
    const speed = power * (0.45 + Math.random() * 0.75);
    particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 0,
      maxLife: life * (0.7 + Math.random() * 0.6),
      size: size * (0.6 + Math.random() * 0.8),
      color: colors[i % colors.length],
      shape: shapes[Math.floor(Math.random() * shapes.length)],
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 14,
    });
  }
  // Bounded, so a frantic tapper cannot pile up thousands of particles.
  if (particles.length > 600) particles.splice(0, particles.length - 600);
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

/** A rain of ribbons from the top edge, for the biggest moments. */
export function shower(options: { count?: number; colors?: string[] } = {}) {
  if (typeof window === 'undefined' || reducedMotion()) return;
  const count = options.count ?? 90;
  const width = window.innerWidth;
  for (let i = 0; i < count; i++) {
    burst(Math.random() * width, -10, {
      count: 1,
      power: 120 + Math.random() * 180,
      angle: Math.PI / 2,
      spread: 0.9,
      life: 2.4,
      size: 11,
      shapes: ['ribbon', 'square', 'star'],
      colors: options.colors,
    });
  }
}

/**
 * Where the last tap landed, so a burst can start under the finger that
 * caused it rather than at some arbitrary point on the screen.
 */
let lastPointer = { x: 0, y: 0, at: 0 };
if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointerdown',
    (event) => {
      lastPointer = { x: event.clientX, y: event.clientY, at: performance.now() };
    },
    { capture: true, passive: true },
  );
}

/** The recent tap position, or null if the last tap was too long ago to be the cause. */
export function recentPointer(withinMs = 1500): { x: number; y: number } | null {
  if (!lastPointer.at || performance.now() - lastPointer.at > withinMs) return null;
  return { x: lastPointer.x, y: lastPointer.y };
}

export const activeParticleCount = () => particles.length;
