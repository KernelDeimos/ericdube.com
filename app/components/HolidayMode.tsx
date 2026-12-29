import { useEffect, useRef, useState } from 'react';
import styles from './HolidayMode.module.css';

/**
 * Holiday mode for the flagship brand: drifting snow that slowly piles up along
 * the bottom of the viewport and, once it gets too deep, a plow that sweeps
 * across and clears it — plus twinkling string lights and sparkles that trail
 * the cursor.
 *
 * The whole thing sits in a fixed overlay above the page but with
 * pointer-events off (only the toggle chip + its controls panel are
 * interactive), so it never blocks a click or a scroll. It stills itself for
 * anyone who prefers reduced motion: static string lights, no canvas.
 *
 * The 🎄 chip opens a small controls panel — a master on/off plus live sliders
 * (snow amount, fall speed, wind) and toggles (snow pile & plow, cursor
 * sparkles, string lights). Everything persists to localStorage.
 *
 * Scope + the seasonal default are decided in the _layout loader (flagship
 * only, on by date with a ?holiday=on/off override).
 */

const LIGHT_COUNT = 40;

export type HolidaySettings = {
  amount: number; // 0.3–2  flake density multiplier
  speed: number; // 0.3–2.5 fall-speed multiplier
  wind: number; // 0–2     drift/sway multiplier
  accumulate: boolean; // snow piles up + plow
  sparkles: boolean; // cursor sparkles
  lights: boolean; // string lights
  testMode: boolean; // each flake adds 20x to the pile — to exercise the plow
};

const DEFAULTS: HolidaySettings = {
  amount: 1,
  speed: 1,
  wind: 1,
  accumulate: true,
  sparkles: true,
  lights: true,
  testMode: false,
};

type Props = {
  allowed: boolean;
  defaultOn: boolean;
  param: 'on' | 'off' | null;
};

function loadSettings(): HolidaySettings {
  try {
    const raw = localStorage.getItem('holiday-settings');
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw);
    return {
      amount: clamp(Number(parsed.amount), 0.3, 2, DEFAULTS.amount),
      speed: clamp(Number(parsed.speed), 0.3, 2.5, DEFAULTS.speed),
      wind: clamp(Number(parsed.wind), 0, 2, DEFAULTS.wind),
      accumulate: parsed.accumulate !== false,
      sparkles: parsed.sparkles !== false,
      lights: parsed.lights !== false,
      testMode: parsed.testMode === true,
    };
  } catch {
    return DEFAULTS;
  }
}

function clamp(v: number, lo: number, hi: number, fallback: number) {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(lo, Math.min(hi, v));
}

export default function HolidayMode({ allowed, defaultOn, param }: Props) {
  const [on, setOn] = useState(param === 'on' ? true : param === 'off' ? false : defaultOn);
  const [reduced, setReduced] = useState(false);
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<HolidaySettings>(DEFAULTS);

  // Live settings handed to the canvas by ref, so slider changes apply without
  // tearing down and rebuilding the animation.
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // After mount: honour URL param (persisting it) else stored on/off, and load
  // persisted settings. Done in effects so SSR and first client render agree.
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
      /* storage unavailable — keep the default */
    }
    setSettings(loadSettings());
  }, [allowed, param]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Close the panel on Escape or an outside click.
  const panelRef = useRef<HTMLDivElement | null>(null);
  const chipRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || chipRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  if (!allowed) return null;
  // The whole layer appears only in-season or while explicitly on — no stray
  // chip out of season.
  if (!on && !defaultOn) return null;

  const persist = (next: HolidaySettings) => {
    setSettings(next);
    try {
      localStorage.setItem('holiday-settings', JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const setOnPersist = (next: boolean) => {
    setOn(next);
    try {
      localStorage.setItem('holiday', next ? 'on' : 'off');
    } catch {
      /* ignore */
    }
  };

  const num = (key: 'amount' | 'speed' | 'wind') => (e: React.ChangeEvent<HTMLInputElement>) =>
    persist({ ...settings, [key]: Number(e.target.value) });
  const bool = (key: 'accumulate' | 'sparkles' | 'lights' | 'testMode') => (e: React.ChangeEvent<HTMLInputElement>) =>
    persist({ ...settings, [key]: e.target.checked });

  return (
    <>
      <button
        type="button"
        ref={chipRef}
        className={styles.toggle}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Holiday mode controls"
      >
        <span className={styles.toggleEmoji} aria-hidden="true">
          {on ? '🎄' : '❄️'}
        </span>
        Holiday mode
      </button>

      {open && (
        <div className={styles.panel} ref={panelRef} role="dialog" aria-label="Holiday mode controls">
          <div className={styles.switchRow}>
            <span className={styles.panelTitle}>Holiday mode</span>
            <label className={styles.switch}>
              <input type="checkbox" checked={on} onChange={(e) => setOnPersist(e.target.checked)} />
              <span className={styles.slider} />
            </label>
          </div>

          <div className={styles.controls} data-dim={!on}>
            <label className={styles.rangeRow}>
              <span>Snow amount</span>
              <input type="range" min={0.3} max={2} step={0.1} value={settings.amount} onChange={num('amount')} />
            </label>
            <label className={styles.rangeRow}>
              <span>Fall speed</span>
              <input type="range" min={0.3} max={2.5} step={0.1} value={settings.speed} onChange={num('speed')} />
            </label>
            <label className={styles.rangeRow}>
              <span>Wind</span>
              <input type="range" min={0} max={2} step={0.1} value={settings.wind} onChange={num('wind')} />
            </label>

            <label className={styles.checkRow}>
              <input type="checkbox" checked={settings.accumulate} onChange={bool('accumulate')} />
              <span>Snow piles up (with plow 🚜)</span>
            </label>
            <label className={styles.checkRow}>
              <input type="checkbox" checked={settings.sparkles} onChange={bool('sparkles')} />
              <span>Cursor sparkles ✨</span>
            </label>
            <label className={styles.checkRow}>
              <input type="checkbox" checked={settings.lights} onChange={bool('lights')} />
              <span>String lights 🎇</span>
            </label>
            <label className={styles.checkRow}>
              <input type="checkbox" checked={settings.testMode} onChange={bool('testMode')} />
              <span>Snow test mode ⚡ (20× pile)</span>
            </label>
          </div>

          <button type="button" className={styles.reset} onClick={() => persist(DEFAULTS)}>
            Reset to defaults
          </button>
        </div>
      )}

      {on && settings.lights && (
        <div className={styles.lights} aria-hidden="true">
          <span className={styles.wire} />
          {Array.from({ length: LIGHT_COUNT }, (_, i) => (
            <span key={i} className={styles.bulb} />
          ))}
        </div>
      )}

      {on && !reduced && <SnowCanvas settingsRef={settingsRef} />}
    </>
  );
}

/**
 * The animated layer. Reads live settings from a ref so slider/toggle changes
 * take effect without a remount.
 */
function SnowCanvas({ settingsRef }: { settingsRef: React.MutableRefObject<HolidaySettings> }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = 0;
    let H = 0;
    const COL = 8;
    let cols = 0;
    let pile: Float32Array = new Float32Array(0);

    type Flake = { x: number; y: number; r: number; vy: number; drift: number; phase: number };
    type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; hue: number };
    let flakes: Flake[] = [];
    let sparks: Spark[] = [];

    const plow = { active: false, x: 0, dir: 1, carry: 0, phase: 0 };
    const PILE_TRIGGER = 46;
    const PILE_MAX = 90;

    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const S = () => settingsRef.current;

    function makeFlake(top: boolean): Flake {
      return {
        x: Math.random() * W,
        y: top ? -8 : Math.random() * H,
        r: rand(1, 3.2),
        vy: rand(18, 46),
        drift: rand(-14, 14),
        phase: Math.random() * Math.PI * 2,
      };
    }

    function baseWant() {
      return Math.max(60, Math.min(220, Math.round((W * H) / 16000)));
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
      for (let i = 0; i < newCols && i < pile.length; i++) next[i] = pile[i];
      pile = next;
      cols = newCols;
    }

    function syncCount() {
      const want = Math.round(baseWant() * S().amount);
      if (flakes.length < want) {
        while (flakes.length < want) flakes.push(makeFlake(flakes.length > 0));
      } else if (flakes.length > want) {
        flakes.length = want;
      }
    }

    function pileAt(x: number) {
      const i = Math.max(0, Math.min(cols - 1, Math.floor(x / COL)));
      return pile[i];
    }

    function land(x: number, mult: number) {
      const i = Math.max(0, Math.min(cols - 1, Math.floor(x / COL)));
      pile[i] = Math.min(PILE_MAX, pile[i] + 1.6 * mult);
      if (i > 0) pile[i - 1] = Math.min(PILE_MAX, pile[i - 1] + 0.5 * mult);
      if (i < cols - 1) pile[i + 1] = Math.min(PILE_MAX, pile[i + 1] + 0.5 * mult);
    }

    function slump() {
      for (let i = 0; i < cols; i++) {
        const l = i > 0 ? pile[i - 1] : pile[i];
        const r = i < cols - 1 ? pile[i + 1] : pile[i];
        pile[i] += ((l + r) / 2 - pile[i]) * 0.04;
      }
    }

    function meltPile() {
      let any = false;
      for (let i = 0; i < cols; i++) {
        if (pile[i] > 0.1) {
          pile[i] *= 0.96;
          any = true;
        } else pile[i] = 0;
      }
      return any;
    }

    function averagePile() {
      let s = 0;
      for (let i = 0; i < cols; i++) s += pile[i];
      return s / cols;
    }

    function spawnSparks(x: number, y: number, n: number) {
      for (let k = 0; k < n; k++) {
        if (sparks.length > 160) break;
        sparks.push({ x, y, vx: rand(-20, 20), vy: rand(-30, 6), life: 0, max: rand(0.5, 1.1), size: rand(1, 2.6), hue: rand(38, 52) });
      }
    }

    let lastPointer = 0;
    function onPointer(e: PointerEvent) {
      if (!S().sparkles) return;
      const now = performance.now();
      if (now - lastPointer < 16) return;
      lastPointer = now;
      spawnSparks(e.clientX, e.clientY, 2);
    }

    function drawPile() {
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H - pile[0]);
      for (let i = 1; i < cols; i++) ctx.lineTo(i * COL, H - pile[i]);
      ctx.lineTo(W, H - pile[cols - 1]);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = 'rgba(244, 248, 255, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // The tractor itself, at ground level. Drawn BEFORE the pile so the snow
    // renders in front of it — it plows into the drift rather than floating over
    // it.
    function drawPlowBody() {
      const groundY = H;
      // A bumpy ride: bob up and down and rock slightly while driving.
      const bob = Math.sin(plow.phase * 34) * 1.8 + (Math.random() - 0.5) * 1.3;
      const rock = Math.sin(plow.phase * 34) * 0.035;
      ctx.save();
      // plow.x is the clearing boundary — the snow face. The blade is at the
      // FRONT of the truck, so shift the body back by half its width, leaving
      // the truck on the cleared ground with only its blade meeting the snow.
      ctx.translate(plow.x - plow.dir * 18, groundY - 6 + bob);
      ctx.rotate(rock);
      // 🚜 faces left by default, so flip it to face the way it's travelling.
      if (plow.dir > 0) ctx.scale(-1, 1);
      ctx.font = '40px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('🚜', 0, 10);
      ctx.restore();
    }

    // The heap of snow mounded ahead of the blade — drawn after the pile.
    function drawCarry() {
      if (plow.carry <= 0) return;
      const groundY = H;
      const w = 54;
      const ahead = plow.dir > 0 ? plow.x + w * 0.5 : plow.x - w * 0.5;
      ctx.beginPath();
      ctx.moveTo(ahead, groundY);
      ctx.quadraticCurveTo(ahead + plow.dir * 26, groundY - plow.carry, ahead + plow.dir * 52, groundY);
      ctx.fillStyle = 'rgba(244, 248, 255, 0.95)';
      ctx.fill();
    }

    let raf = 0;
    let last = performance.now();
    let countTimer = 0;
    function frame(now: number) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const cfg = S();
      countTimer += dt;
      if (countTimer > 0.25) {
        countTimer = 0;
        syncCount();
      }
      ctx.clearRect(0, 0, W, H);

      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (const f of flakes) {
        f.phase += dt * 1.3;
        f.y += f.vy * cfg.speed * dt;
        f.x += (f.drift + Math.sin(f.phase) * 10) * cfg.wind * dt;
        if (f.x < -6) f.x = W + 6;
        else if (f.x > W + 6) f.x = -6;
        const surface = cfg.accumulate ? H - pileAt(f.x) : H + 8;
        if (f.y >= surface) {
          if (cfg.accumulate && !plow.active) land(f.x, cfg.testMode ? 20 : 1);
          Object.assign(f, makeFlake(true));
          continue;
        }
        ctx.globalAlpha = 0.55 + f.r / 8;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (cfg.accumulate) {
        slump();
        if (!plow.active && averagePile() > PILE_TRIGGER) {
          plow.active = true;
          // Strictly alternate direction each run, so consecutive plows visibly
          // reverse instead of a random draw that can repeat the same way.
          plow.dir = plow.dir === 1 ? -1 : 1;
          plow.x = plow.dir > 0 ? -60 : W + 60;
          plow.carry = 0;
          plow.phase = 0;
        }
        // Advance the plow and clear what it has passed, then draw the tractor
        // BEHIND the pile (snow renders in front of it).
        if (plow.active) {
          plow.phase += dt;
          const speed = (W + 160) / 4.5; // slower, more deliberate sweep
          plow.x += plow.dir * speed * dt;
          for (let i = 0; i < cols; i++) {
            const cx = i * COL;
            const passed = plow.dir > 0 ? cx < plow.x : cx > plow.x;
            if (passed) {
              plow.carry = Math.min(plow.carry + pile[i] * 0.3, 70);
              pile[i] = 0;
            }
          }
          plow.carry *= 0.985;
          drawPlowBody();
        }
        drawPile();
        if (plow.active) {
          drawCarry();
          if ((plow.dir > 0 && plow.x > W + 80) || (plow.dir < 0 && plow.x < -80)) {
            plow.active = false;
            plow.carry = 0;
          }
        }
      } else {
        // Accumulation off: let any existing pile melt away and cancel a plow.
        plow.active = false;
        if (meltPile()) drawPile();
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.max) {
          sparks.splice(i, 1);
          continue;
        }
        s.vy += 30 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const t = 1 - s.life / s.max;
        ctx.globalAlpha = t;
        ctx.fillStyle = `hsl(${s.hue} 100% ${70 + t * 20}%)`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (0.5 + t), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = t * 0.6;
        ctx.fillRect(s.x - s.size * 2, s.y - 0.5, s.size * 4, 1);
        ctx.fillRect(s.x - 0.5, s.y - s.size * 2, 1, s.size * 4);
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(frame);
    }

    resize();
    syncCount();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointer, { passive: true });
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
    };
  }, [settingsRef]);

  return <canvas ref={ref} className={styles.canvas} aria-hidden="true" />;
}
