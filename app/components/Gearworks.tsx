import { useEffect, useRef, useState } from 'react';
import type * as THREE_T from 'three';
import { detectRender3D, type Render3DDecision } from '~/lib/device-capability';

/**
 * Capability-gated 3D "gearworks" header animation — a sketch-styled clockwork
 * of interlocking cogs, in the Coherent Constructs × Steins;Gate register.
 *
 * SSR-safe by construction: the module imports no WebGL at the top level, the
 * scene is built inside an effect (client only), and three.js is pulled in with
 * a dynamic import so it never enters the server bundle path. On a device that
 * doesn't clear detectRender3D() the effect returns early and nothing but an
 * empty layer is rendered, so a caller can layer this over a lighter fallback.
 *
 * This is a first pass: the "sketch" look is toon shading + ink edge-outlines
 * (robust, no custom shader to compile). A hand-drawn hatching shader, belts,
 * dials and actuators come next.
 */
export default function Gearworks() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [decision, setDecision] = useState<Render3DDecision | null>(null);

  useEffect(() => {
    const d = detectRender3D();
    setDecision(d);
    if (typeof window !== 'undefined') {
      // Surface the reasoning for tuning the thresholds against real machines.
      console.log('[gearworks] render3d decision', d);
    }
    if (!d.render3d || !containerRef.current) return;

    const container = containerRef.current;
    let disposed = false;
    let cleanup = () => {};

    void (async () => {
      const THREE = await import('three');
      if (disposed) return;

      const width = container.clientWidth || 1;
      const height = container.clientHeight || 1;

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      camera.position.set(0, 0, 15);

      scene.add(new THREE.AmbientLight(0xfff2d8, 0.75));
      const key = new THREE.DirectionalLight(0xffe1a6, 1.15);
      key.position.set(5, 7, 9);
      scene.add(key);

      const INK = 0x2b2117; // sepia ink for the sketch outlines

      // A stylised cog: a disc body, a hub ring, rectangular teeth, and a black
      // edge-outline over each so it reads as pen-on-paper.
      const makeGear = (radius: number, teeth: number, color: number): THREE_T.Group => {
        const gear = new THREE.Group();
        const depth = 0.7;
        const mat = new THREE.MeshToonMaterial({ color });
        const ink = new THREE.LineBasicMaterial({ color: INK });

        const withOutline = (geo: THREE_T.BufferGeometry) => {
          const mesh = new THREE.Mesh(geo, mat);
          mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), ink));
          return mesh;
        };

        const bodyGeo = new THREE.CylinderGeometry(radius, radius, depth, 40);
        bodyGeo.rotateX(Math.PI / 2);
        gear.add(withOutline(bodyGeo));

        const hub = new THREE.Mesh(
          new THREE.TorusGeometry(radius * 0.3, radius * 0.09, 10, 28),
          mat,
        );
        gear.add(hub);

        const toothGeo = new THREE.BoxGeometry(radius * 0.3, radius * 0.36, depth);
        for (let i = 0; i < teeth; i++) {
          const a = (i / teeth) * Math.PI * 2;
          const tooth = withOutline(toothGeo);
          tooth.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
          tooth.rotation.z = a;
          gear.add(tooth);
        }
        return gear;
      };

      const big = makeGear(3, 16, 0xb98a3c);
      big.position.set(-2.4, -0.3, 0);
      scene.add(big);

      const small = makeGear(1.9, 10, 0xd8b06a);
      small.position.set(2.6, 1.3, 0.2);
      scene.add(small);

      let raf = 0;
      const speed = 0.005;
      const animate = () => {
        raf = requestAnimationFrame(animate);
        big.rotation.z += speed;
        // Meshed gears counter-rotate at the inverse tooth ratio.
        small.rotation.z -= speed * (16 / 10);
        renderer.render(scene, camera);
      };
      animate();

      const onResize = () => {
        const w = container.clientWidth || 1;
        const h = container.clientHeight || 1;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      window.addEventListener('resize', onResize);

      cleanup = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', onResize);
        scene.traverse((obj) => {
          const mesh = obj as THREE_T.Mesh;
          mesh.geometry?.dispose?.();
          const material = mesh.material as { dispose?: () => void } | { dispose?: () => void }[] | undefined;
          if (Array.isArray(material)) material.forEach((m) => m.dispose?.());
          else material?.dispose?.();
        });
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return <div ref={containerRef} style={{ position: 'absolute', inset: 0 }} data-render3d={decision?.tier ?? 'pending'} />;
}
