import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';

/**
 * Desktop-only pointer candy: a soft spotlight that trails the cursor and a
 * ring that swells when hovering anything clickable. Never hides the real cursor.
 */
export function CursorGlow() {
  const [enabled, setEnabled] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [pressed, setPressed] = useState(false);

  const x = useMotionValue(-300);
  const y = useMotionValue(-300);
  const glowX = useSpring(x, { stiffness: 70, damping: 18, mass: 0.6 });
  const glowY = useSpring(y, { stiffness: 70, damping: 18, mass: 0.6 });
  const ringX = useSpring(x, { stiffness: 420, damping: 32, mass: 0.35 });
  const ringY = useSpring(y, { stiffness: 420, damping: 32, mass: 0.35 });

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches;
    if (!fine) return;
    setEnabled(true);

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      x.set(e.clientX);
      y.set(e.clientY);
      const t = e.target as HTMLElement | null;
      setHovering(
        Boolean(t?.closest('button, a[href], [role="button"], input, select, textarea, label, summary, .cursor-pointer')),
      );
    };
    const down = () => setPressed(true);
    const up = () => setPressed(false);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
    };
  }, [x, y]);

  if (!enabled) return null;

  return (
    <>
      <motion.div
        aria-hidden="true"
        style={{ x: glowX, y: glowY, marginLeft: -260, marginTop: -260 }}
        className="theme-always-dark pointer-events-none fixed left-0 top-0 z-[5] h-[520px] w-[520px] rounded-full"
      >
        <div
          className="h-full w-full rounded-full"
          style={{
            background:
              'radial-gradient(circle, var(--fx-accent-soft) 0%, rgba(252,229,0,0.05) 40%, transparent 68%)',
            opacity: 0.55,
          }}
        />
      </motion.div>
      <motion.div
        aria-hidden="true"
        style={{ x: ringX, y: ringY, marginLeft: -16, marginTop: -16, borderColor: 'var(--fx-accent)' }}
        animate={{ scale: pressed ? 0.7 : hovering ? 1.9 : 1, opacity: hovering ? 0.95 : 0.55 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="pointer-events-none fixed left-0 top-0 z-[9995] h-8 w-8 rounded-full border-2"
      />
    </>
  );
}
