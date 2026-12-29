import Gearworks from '~/components/Gearworks';

// Full-bleed prototype preview (no site chrome). Lets Eric see the 3D gearworks
// scene on its own before it's wired into the Coherent Constructs header behind
// the capability gate. Gearworks is SSR-safe (three.js loads client-side only),
// so a direct import is fine here.
export function meta() {
  return [{ title: 'Gearworks — prototype' }];
}

export default function GearworksPreview() {
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#f4ecd8', overflow: 'hidden' }}>
      <Gearworks />
      <div
        style={{
          position: 'fixed',
          left: '1rem',
          bottom: '0.8rem',
          fontFamily: 'ui-monospace, "SF Mono", Menlo, monospace',
          fontSize: '0.72rem',
          letterSpacing: '0.04em',
          color: '#6b5b3e',
          pointerEvents: 'none',
        }}
      >
        gearworks · capability-gated prototype — Coherent Constructs × Steins;Gate
      </div>
    </div>
  );
}
