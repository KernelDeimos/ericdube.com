import Container from '~/components/Container';
import { siteTitleFrom, type SiteMetaMatch } from '~/lib/website';
import { seoMeta } from '~/lib/seo';
import { webDemos, pythonDemos } from '~/data/demos';
import { DemoCard, demoGridStyle } from '~/components/DemoCard';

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

export default function Demos() {
  return (
    <Container style={{ paddingTop: '3rem', paddingBottom: '3rem' }}>
      <h1 style={{ fontSize: '2rem', marginBottom: '1.5rem' }}>Web Demos</h1>
      <ul style={demoGridStyle}>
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
      <ul style={demoGridStyle}>
        {pythonDemos.map((d) => (
          <DemoCard key={d.file} demo={d} />
        ))}
      </ul>
    </Container>
  );
}
