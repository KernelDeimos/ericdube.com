import { useEffect, useRef } from 'react';
import type { Demo } from '~/data/demos';

export const demoGridStyle = {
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

export function DemoCard({ demo, compact }: { demo: Demo; compact?: boolean }) {
  const external = demo.external ? { target: '_blank', rel: 'noreferrer' } : {};
  // Compact (home page): just the clip and the title, no description or CTA.
  if (compact) {
    return (
      <li>
        <a
          href={demo.file}
          {...external}
          title={demo.title}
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
          <div style={{ height: '4px', background: demo.accent }} />
          <h3 style={{ margin: 0, padding: '0.7rem 1rem', fontSize: '1.05rem' }}>{demo.title}</h3>
        </a>
      </li>
    );
  }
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
