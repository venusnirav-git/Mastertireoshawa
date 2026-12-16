import { motion, useReducedMotion } from 'motion/react';

/** A tire that rolls once across the top edge of the hero dock on load. */
export function RollingTire() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  const dist = Math.min(window.innerWidth, 1240) + 140;
  const turns = (dist / (2 * Math.PI * 28)) * 360;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-0 z-20">
      <motion.div
        initial={{ x: -90, rotate: 0, opacity: 1 }}
        animate={{ x: dist - 90, rotate: turns, opacity: [1, 1, 1, 0] }}
        transition={{ duration: 3.8, delay: 1.2, ease: [0.4, 0, 0.55, 1], opacity: { times: [0, 0.8, 0.95, 1] } }}
        className="absolute bottom-0 left-0 h-14 w-14 drop-shadow-[0_6px_6px_rgba(0,0,0,0.55)]"
      >
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="31" fill="#111113" />
          <circle cx="32" cy="32" r="29" fill="none" stroke="#2f2f33" strokeWidth="4" strokeDasharray="4 3" />
          <circle cx="32" cy="32" r="21" fill="none" stroke="#FCE500" strokeWidth="1.5" />
          <circle cx="32" cy="32" r="18" fill="#c4c8ce" />
          <circle cx="32" cy="32" r="14" fill="#18181b" />
          {Array.from({ length: 5 }, (_, k) => (
            <rect
              key={k}
              x="29.5"
              y="15"
              width="5"
              height="15"
              rx="2"
              fill="#d7dade"
              transform={`rotate(${k * 72} 32 32)`}
            />
          ))}
          <circle cx="32" cy="32" r="5" fill="#FCE500" />
        </svg>
      </motion.div>
    </div>
  );
}
