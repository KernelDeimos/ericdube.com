import { useEffect, useRef, useState } from 'react';
import styles from './HolidayMode.module.css';

/**
 * Holiday mode for the flagship brand: drifting snow that slowly piles up along
 * the bottom of the viewport and, once it gets too deep, a plow that sweeps
 * across and clears it — plus twinkling string lights and sparkles that trail
 * the cursor.
 *
 * The whole thing sits in a fixed overlay above the page but with
 * pointer-events off (only the toggle is interactive), so it never blocks a
 * click or a scroll. It stills itself completely for anyone who prefers reduced
 * motion: just static string lights, no canvas, no sparkles, no plow.
 *
 * Scope + trigger are decided in the _layout loader (flagship only, on by date
 * with a ?holiday=on/off override); this component owns the client-side toggle,
 * persisted to localStorage.
 */

const LIGHT_COUNT = 40;

type Props = {
  /** Flagship brand only — elsewhere this renders nothing at all. */
  allowed: boolean;
  /** Whether the date window has holiday mode on by default. */
  defaultOn: boolean;
  /** ?holiday= override from the URL: 'on' | 'off' | null. URL beats storage. */
  param: 'on' | 'off' | null;
};

export default function HolidayMode({ allowed, defaultOn, param }: Props) {
  const [on, setOn] = useState(param === 'on' ? true : param === 'off' ? false : defaultOn);
  const [reduced, setReduced] = useState(false);

  // After mount: honour the URL param (persisting it), else a stored choice.
  // Done in an effect so the server and first client render agree (no storage
  // read during render), avoiding a hydration mismatch.
  useEffect(() => {
    if (!allowed) return;
    try {
      if (param === 'on' || param === 'off') {
        localStorage.setItem('holiday', param);
      } else {
        const stored = localStorage.getItem('holiday');
        if (stored === 'on' || stored === 'off') setOn(stored === 'on');
      }
    } catch {
      /* storage may be unavailable (private mode) — fall back to the default */
    }
  }, [allowed, param]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  if (!allowed) return null;
  // Show the whole layer (toggle included) only while it's seasonally relevant
  // or the visitor has it on — no stray "Holiday mode off" chip in July. A
  // visitor who turns it off mid-season still sees the toggle, because the date
  // window keeps defaultOn true, so they can switch it back on.
  if (!on && !defaultOn) return null;

  const toggle = () => {
    setOn((v) => {
      const next = !v;
      try {
        localStorage.setItem('holiday', next ? 'on' : 'off');
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  return (
    <>
      <button
        type="button"
        className={styles.toggle}
        onClick={toggle}
        aria-pressed={on}
        title={on ? 'Turn off holiday mode' : 'Turn on holiday mode'}
      >
        <span className={styles.toggleEmoji} aria-hidden="true">
          {on ? '🎄' : '❄️'}
        </span>
        {on ? 'Holiday mode' : 'Holiday mode off'}
      </button>

      {on && (
        <div className={styles.lights} aria-hidden="true">
          <span className={styles.wire} />
          {Array.from({ length: LIGHT_COUNT }, (_, i) => (
            <span key={i} className={styles.bulb} />
          ))}
        </div>
      )}

      {on && !reduced && <SnowCanvas />}
    </>
  );
}

/**
 * The animated layer. Mounted only when holiday mode is on and motion is
 * allowed, so there is nothing to tear down otherwise.
 */
function SnowCanvas() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = 0;
    let H = 0;
    const COL = 8; // width of each accumulation column, in CSS px
    let cols = 0;
    let pile: Float32Array = new Float32Array(0);

    type Flake = { x: number; y: number; r: number; vy: number; drift: number; phase: number };
    type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; hue: number };
    let flakes: Flake[] = [];
    let sparks: Spark[] = [];

    // Plow state: inactive until the pile gets too deep, then it sweeps across.
    const plow = { active: false, x: 0, dir: 1, carry: 0 };
    const PILE_TRIGGER = 46; // average pile depth (px) that summons the plow
    const PILE_MAX = 90; // a hard cap so a column never spikes

    const rand = (a: number, b: number) => a + Math.random() * (b - a);

    function makeFlake(top: boolean): Flake {
      return {
        x: Math.random() * W,
        y: top ? -8 : Math.random() * H,
        r: rand(1, 3.2),
        vy: rand(18, 46), // px/sec
        drift: rand(-14, 14),
        phase: Math.random() * Math.PI * 2,
      };
    }

    function resize() {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const newCols = Math.ceil(W / COL) + 1;
      const next = new Float32Array(newCols);
      // Preserve the existing pile across a resize where we can.
      for (let i = 0; i < newCols && i < pile.length; i++) next[i] = pile[i];
      pile = next;
      cols = newCols;
      const target = Math.round((W * H) / 16000); // density ~ area
      const want = Math.max(60, Math.min(220, target));
      while (flakes.length < want) flakes.push(makeFlake(flakes.length > 0));
      if (flakes.length > want) flakes.length = want;
    }

    function pileAt(x: number) {
      const i = Math.max(0, Math.min(cols - 1, Math.floor(x / COL)));
      return pile[i];
    }

    function land(x: number) {
      const i = Math.max(0, Math.min(cols - 1, Math.floor(x / COL)));
      pile[i] = Math.min(PILE_MAX, pile[i] + 1.6);
      if (i > 0) pile[i - 1] = Math.min(PILE_MAX, pile[i - 1] + 0.5);
      if (i < cols - 1) pile[i + 1] = Math.min(PILE_MAX, pile[i + 1] + 0.5);
    }

    function slump() {
      // Gentle smoothing so the pile settles into drifts instead of spikes.
      for (let i = 0; i < cols; i++) {
        const l = i > 0 ? pile[i - 1] : pile[i];
        const r = i < cols - 1 ? pile[i + 1] : pile[i];
        pile[i] += ((l + r) / 2 - pile[i]) * 0.04;
      }
    }

    function averagePile() {
      let s = 0;
      for (let i = 0; i < cols; i++) s += pile[i];
      return s / cols;
    }

    function spawnSparks(x: number, y: number, n: number) {
      for (let k = 0; k < n; k++) {
        if (sparks.length > 160) break;
        sparks.push({
          x,
          y,
          vx: rand(-20, 20),
          vy: rand(-30, 6),
          life: 0,
          max: rand(0.5, 1.1),
          size: rand(1, 2.6),
          hue: rand(38, 52), // warm gold
        });
      }
    }

    let lastPointer = 0;
    function onPointer(e: PointerEvent) {
      const now = performance.now();
      if (now - lastPointer < 16) return;
      lastPointer = now;
      spawnSparks(e.clientX, e.clientY, 2);
    }

    function drawPile() {
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H - pile[0]);
      for (let i = 1; i < cols; i++) {
        const x = i * COL;
        ctx.lineTo(x, H - pile[i]);
      }
      ctx.lineTo(W, H - pile[cols - 1]);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = 'rgba(244, 248, 255, 0.92)';
      ctx.fill();
      // soft top edge
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    function drawPlow() {
      const groundY = H;
      const w = 54;
      const x = plow.x;
      ctx.save();
      // Snow being pushed ahead of the blade.
      if (plow.carry > 0) {
        const ahead = plow.dir > 0 ? x + w * 0.5 : x - w * 0.5;
        ctx.beginPath();
        ctx.moveTo(ahead, groundY);
        ctx.quadraticCurveTo(
          ahead + plow.dir * 26,
          groundY - plow.carry,
          ahead + plow.dir * 52,
          groundY,
        );
        ctx.fillStyle = 'rgba(244, 248, 255, 0.95)';
        ctx.fill();
      }
      // The plow itself — an emoji, flipped to face its travel direction.
      ctx.translate(x, groundY - 6);
      if (plow.dir < 0) ctx.scale(-1, 1);
      ctx.font = '40px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('🚜', 0, 10);
      ctx.restore();
    }

    let raf = 0;
    let last = performance.now();
    function frame(now: number) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      ctx.clearRect(0, 0, W, H);

      // Snow
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (const f of flakes) {
        f.phase += dt * 1.3;
        f.y += f.vy * dt;
        f.x += (f.drift + Math.sin(f.phase) * 10) * dt;
        if (f.x < -6) f.x = W + 6;
        else if (f.x > W + 6) f.x = -6;
        const surface = H - pileAt(f.x);
        if (f.y >= surface) {
          if (!plow.active) land(f.x);
          Object.assign(f, makeFlake(true));
          continue;
        }
        ctx.globalAlpha = 0.55 + f.r / 8;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      slump();
      drawPile();

      // Plow logic
      if (!plow.active && averagePile() > PILE_TRIGGER) {
        plow.active = true;
        plow.dir = Math.random() < 0.5 ? 1 : -1;
        plow.x = plow.dir > 0 ? -60 : W + 60;
        plow.carry = 0;
      }
      if (plow.active) {
        const speed = (W + 160) / 2.6; // cross in ~2.6s
        plow.x += plow.dir * speed * dt;
        // Clear everything the blade has passed.
        for (let i = 0; i < cols; i++) {
          const cx = i * COL;
          const passed = plow.dir > 0 ? cx < plow.x : cx > plow.x;
          if (passed) {
            plow.carry = Math.min(plow.carry + pile[i] * 0.3, 70);
            pile[i] = 0;
          }
        }
        plow.carry *= 0.985; // the heap ahead sheds as it goes
        drawPlow();
        if ((plow.dir > 0 && plow.x > W + 80) || (plow.dir < 0 && plow.x < -80)) {
          plow.active = false;
          plow.carry = 0;
        }
      }

      // Sparkles
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.max) {
          sparks.splice(i, 1);
          continue;
        }
        s.vy += 30 * dt; // slight gravity
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const t = 1 - s.life / s.max;
        ctx.globalAlpha = t;
        ctx.fillStyle = `hsl(${s.hue} 100% ${70 + t * 20}%)`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (0.5 + t), 0, Math.PI * 2);
        ctx.fill();
        // a little cross-glint
        ctx.globalAlpha = t * 0.6;
        ctx.fillRect(s.x - s.size * 2, s.y - 0.5, s.size * 4, 1);
        ctx.fillRect(s.x - 0.5, s.y - s.size * 2, 1, s.size * 4);
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointer, { passive: true });
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
    };
  }, []);

  return <canvas ref={ref} className={styles.canvas} aria-hidden="true" />;
}
