export type Demo = {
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

export const webDemos: Demo[] = [
  {
    title: 'Online Holiday Card',
    file: 'https://onlineholidaycard.com',
    blurb:
      'Design a holiday card in your browser — pick from hundreds of graphics or just describe the card you want and the AI design partner builds it, then preview it in 3D and share it with a QR code.',
    accent: '#e5484d',
    external: true,
    media: 'onlineholidaycard',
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

export const pythonDemos: Demo[] = [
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
