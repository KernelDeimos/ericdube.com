import { useEffect, useRef } from 'react';
import Container from '~/components/Container';
import { siteTitleFrom, type SiteMetaMatch } from '~/lib/website';
import { seoMeta } from '~/lib/seo';

type Demo = {
  title: string;
  file: string;
  blurb: string;
  accent: string;
  external?: boolean;
  /** Preview slug under /demos/preview/ (<slug>.webm/.mp4/.jpg), if captured. */
  media?: string;
  /** Show the preview as a still image (<slug>.jpg) rather than a looping video. */
  still?: boolean;
};

const webDemos: Demo[] = [
  {
    title: 'Online Holiday Card',
    file: 'https://onlineholidaycard.com',
    blurb:
      'Design a holiday card in your browser — pick from hundreds of graphics or just describe the card you want and the AI design partner builds it, then preview it in 3D and share it with a QR code.',
    accent: '#e5484d',
    external: true,
    media: 'onlineholidaycard',
    still: true,
  },
  {
    title: 'Particle Life',
    file: '/demos/particle-life',
    blurb:
      'Four species of particle and a random matrix of attraction and repulsion rules. Nobody codes the shapes — cells, chains and orbiting clusters just fall out of the arithmetic.',
    accent: '#44ff88',
    media: 'particle-life',
  },
  {
    title: 'Meme Wars',
    file: 'http://ericdube.com:4700/',
    blurb:
      'A 2D stick-figure co-op meme shooter — host your own server and fight the meme hordes together. Node.js + HTML5 Canvas.',
    accent: '#ff7a33',
    external: true,
    media: 'memewars',
  },
  {
    title: 'Craftgate',
    file: 'http://ericdube.com:3007/',
    blurb: 'A 3D multiplayer environment where you can jump around and place cubes.',
    accent: '#f59e0b',
    external: true,
    media: 'craftgate',
  },
];

const pythonDemos: Demo[] = [
  {
    title: 'Murmuration',
    file: '/demos/murmuration.html',
    blurb: 'A flock of boids — separation, alignment, cohesion — as a shifting ribbon of colour.',
    accent: '#57a1e5',
    media: 'murmuration',
  },
  {
    title: 'Strange',
    file: '/demos/strange.html',
    blurb: 'The Lorenz attractor: a rotating, time-coloured trail of a chaotic system.',
    accent: '#c084fc',
    media: 'strange',
  },
  {
    title: 'Sprout',
    file: '/demos/sprout.html',
    blurb: 'L-systems grown with turtle graphics — fractal plant, dragon curve, Koch, Sierpinski.',
    accent: '#4ade80',
    media: 'sprout',
  },
  {
    title: 'Vitalis',
    file: '/demos/vitalis.html',
    blurb: "Conway's Game of Life with a pattern library — Gosper gun, acorn, gliders — age-coloured.",
    accent: '#22d3ee',
    media: 'vitalis',
  },
];

export function meta({
  matches,
  location,
}: {
  matches: readonly SiteMetaMatch[];
  location: { pathname: string };
}) {
  return seoMeta({
    matches,
    location,
    title: `Demos — ${siteTitleFrom(matches)}`,
    description: 'Interactive generative demos that run real Python in your browser via Pyodide.',
  });
}

const gridStyle = {
  listStyle: 'none',
  padding: 0,
  margin: 0,
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
  gap: '1.5rem',
} as const;

// A short looping preview that plays only while on screen (and only if motion
// is allowed — otherwise it stays on its poster frame). preload="none" + the
// IntersectionObserver keep a page full of these cheap.
function DemoPreview({ slug, still }: { slug: string; still?: boolean }) {
  if (still) {
    return (
      <div style={{ aspectRatio: '16 / 9', background: '#0b0b10', overflow: 'hidden' }}>
        <img
          src={`/demos/preview/${slug}.jpg`}
          alt=""
          loading="lazy"
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top', display: 'block' }}
        />
      </div>
    );
  }
  return <DemoVideoPreview slug={slug} />;
}

function DemoVideoPreview({ slug }: { slug: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) v.play().catch(() => {});
          else v.pause();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <div style={{ aspectRatio: '16 / 9', background: '#0b0b10', overflow: 'hidden' }}>
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="none"
        poster={`/demos/preview/${slug}.jpg`}
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
      >
        <source src={`/demos/preview/${slug}.webm`} type="video/webm" />
        <source src={`/demos/preview/${slug}.mp4`} type="video/mp4" />
      </video>
    </div>
  );
}

function DemoCard({ demo }: { demo: Demo }) {
  const external = demo.external ? { target: '_blank', rel: 'noreferrer' } : {};
  return (
    <li>
      <a
        href={demo.file}
        {...external}
        style={{
          display: 'block',
          textDecoration: 'none',
          color: 'inherit',
          borderRadius: '0.5rem',
          overflow: 'hidden',
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.08)',
          height: '100%',
        }}
      >
        {demo.media && <DemoPreview slug={demo.media} still={demo.still} />}
        <div style={{ height: '6px', background: demo.accent }} />
        <div style={{ padding: '1.1rem 1.25rem' }}>
          <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem' }}>{demo.title}</h3>
          <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.95rem', lineHeight: 1.5 }}>
            {demo.blurb}
          </p>
          <span
            style={{
              display: 'inline-block',
              marginTop: '0.9rem',
              fontSize: '0.8rem',
              color: demo.accent,
              fontWeight: 600,
            }}
          >
            Launch demo →
          </span>
        </div>
      </a>
    </li>
  );
}

export default function Demos() {
  return (
    <Container style={{ paddingTop: '3rem', paddingBottom: '3rem' }}>
      <h1 style={{ fontSize: '2rem', marginBottom: '1.5rem' }}>Web Demos</h1>
      <ul style={gridStyle}>
        {webDemos.map((d) => (
          <DemoCard key={d.file} demo={d} />
        ))}
      </ul>

      <h1 style={{ fontSize: '2rem', margin: '3rem 0 0.75rem' }}>Python Demos</h1>
      <p style={{ color: '#94a3b8', maxWidth: '60ch', marginBottom: '2rem', lineHeight: 1.6 }}>
        Small generative toys, each running <strong>real Python in your browser</strong>. The
        simulation is CPython compiled to WebAssembly (via{' '}
        <a href="https://pyodide.org" style={{ color: '#cbd5e1' }}>Pyodide</a>); a thin canvas layer
        just paints what the Python computes each frame. First load fetches Pyodide, so give it a
        moment.
      </p>
      <ul style={gridStyle}>
        {pythonDemos.map((d) => (
          <DemoCard key={d.file} demo={d} />
        ))}
      </ul>
    </Container>
  );
}
