/**
 * Whether this device should render the heavy 3D header animation.
 *
 * Runs only in the browser. On the server — and before hydration — there is no
 * decision to make, so callers must treat "unknown" as "no" and send the light
 * fallback banner first; the 3D scene is a progressive enhancement layered on
 * only after the client confirms it can afford it. The check is deliberately
 * conservative: a device has to clear every gate to earn the scene, and any
 * doubt (a missing signal, a software rasteriser, a metered connection) falls
 * back rather than risking a slideshow on someone's laptop.
 */
export type Render3DTier = 'none' | 'basic' | 'full';

export type Render3DDecision = {
  /** True only when the device cleared every gate. */
  render3d: boolean;
  /** How much scene the device earned — lets the scene scale its own detail. */
  tier: Render3DTier;
  /** Human-readable trail of what decided it, for debugging in the console. */
  reasons: string[];
};

const deny = (reason: string): Render3DDecision => ({
  render3d: false,
  tier: 'none',
  reasons: [reason],
});

/**
 * Decide synchronously whether to run the 3D scene. Cheap — it creates one
 * throwaway WebGL2 context to probe the GPU, then releases it — so it is safe to
 * call once on mount. It never throws; every failure path denies.
 */
export function detectRender3D(): Render3DDecision {
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof navigator === 'undefined') {
    return deny('server');
  }

  // Respect the OS-level "calm down" switch above any spectacle.
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return deny('prefers-reduced-motion');
  }

  // A metered or data-saving connection shouldn't pay for decoration.
  const connection = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return deny('save-data');

  // WebGL2 is the floor. failIfMajorPerformanceCaveat weeds out contexts the
  // browser will only give us on a software path.
  let gl: WebGL2RenderingContext | null = null;
  let canvas: HTMLCanvasElement | null = null;
  try {
    canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl2', {
      failIfMajorPerformanceCaveat: true,
      powerPreference: 'high-performance',
    }) as WebGL2RenderingContext | null;
  } catch {
    gl = null;
  }
  if (!gl) {
    canvas?.remove();
    return deny('no-webgl2');
  }

  const release = () => {
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    canvas?.remove();
  };

  // Software rasterisers (SwiftShader, llvmpipe, ANGLE's software backend) can
  // run WebGL but crawl on a shader-heavy scene. They name themselves through
  // the debug-renderer extension, so treat any match as incapable.
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '') : '';
    if (/swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(renderer)) {
      release();
      return deny('software-renderer');
    }
  } catch {
    /* renderer string is best-effort; absence is not disqualifying */
  }

  // Coarse hardware signals. hardwareConcurrency is widely supported; deviceMemory
  // is Chromium-only and privacy-clamped, so it only ever *downgrades* when it is
  // both present and small — a missing value is never held against the device.
  const cores = navigator.hardwareConcurrency ?? 0;
  const memoryGb = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 0;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;

  release();

  const reasons = [`cores=${cores}`, `memGB=${memoryGb || 'unknown'}`, `coarsePointer=${coarsePointer}`];

  // Hard floor: a dual-core or a 2 GB device sits the scene out.
  if (cores > 0 && cores <= 2) return { render3d: false, tier: 'none', reasons: [...reasons, 'too-few-cores'] };
  if (memoryGb && memoryGb <= 2) return { render3d: false, tier: 'none', reasons: [...reasons, 'too-little-memory'] };

  // Full detail wants a desktop-class machine; anything above the floor but shy
  // of that gets the lighter "basic" scene rather than nothing.
  const full = cores >= 8 && (!memoryGb || memoryGb >= 8) && !coarsePointer;
  return { render3d: true, tier: full ? 'full' : 'basic', reasons };
}
