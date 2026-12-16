import { useEffect, useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';

interface Particle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
}

/**
 * Canvas particle field.
 *  • Light theme → soft Ontario snow drifting down.
 *  • Dark theme  → warm yellow sparks floating up.
 * Particles gently flee the pointer. Pauses when the tab is hidden.
 */
function ParticleField({ theme }: { theme: 'dark' | 'light' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0;
    let h = 0;
    let raf = 0;
    let running = true;
    const mouse = { x: -999, y: -999 };
    const snow = theme === 'light';

    const make = (initial: boolean): Particle => ({
      x: Math.random() * w,
      y: initial ? Math.random() * h : snow ? -10 : h + 10,
      r: snow ? 1 + Math.random() * 3 : 0.8 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.4,
      vy: snow ? 0.35 + Math.random() * 0.9 : -(0.25 + Math.random() * 0.8),
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.55,
    });

    let particles: Particle[] = [];
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(Math.round((w * h) / 22000), 70);
      particles = Array.from({ length: count }, () => make(true));
    };
    resize();

    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const onVis = () => {
      running = !document.hidden;
      if (running) raf = requestAnimationFrame(loop);
    };

    let t = 0;
    const loop = () => {
      if (!running) return;
      t += 0.01;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.x += p.vx + Math.sin(t + p.phase) * 0.35;
        p.y += p.vy;

        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 14000) {
          const d = Math.sqrt(d2) || 1;
          const f = (1 - d / 118) * 2.4;
          p.x += (dx / d) * f;
          p.y += (dy / d) * f;
        }

        if (p.y > h + 12 || p.y < -14 || p.x < -14 || p.x > w + 14) {
          particles[i] = make(false);
          continue;
        }

        if (snow) {
          ctx.beginPath();
          ctx.fillStyle = `rgba(255,255,255,${p.alpha})`;
          ctx.shadowColor = 'rgba(39,80,155,0.35)';
          ctx.shadowBlur = 4;
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const flicker = 0.6 + Math.sin(t * 3 + p.phase) * 0.4;
          ctx.beginPath();
          ctx.fillStyle = `rgba(252,229,0,${p.alpha * flicker})`;
          ctx.shadowColor = 'rgba(252,229,0,0.9)';
          ctx.shadowBlur = 10;
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.shadowBlur = 0;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [theme]);

  return <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />;
}

/** Fixed full-site backdrop: Ken-Burns storefront photo + parallax + particles. */
export function AmbientBackground({
  src,
  theme,
  particles,
}: {
  src: string;
  theme: 'dark' | 'light';
  particles: boolean;
}) {
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 1400], [0, -70]);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-black">
      <motion.div style={{ y }} className="absolute -inset-[7%]">
        <img
          src={src}
          alt=""
          aria-hidden="true"
          className="kenburns h-full w-full object-cover object-[center_32%]"
        />
      </motion.div>
      {particles && <ParticleField theme={theme} />}
    </div>
  );
}
