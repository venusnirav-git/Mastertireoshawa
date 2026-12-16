import type { ReactNode } from 'react';
import { motion } from 'motion/react';

/** Scroll-triggered fade/slide-in with optional stagger delay. */
export function Reveal({
  children,
  delay = 0,
  y = 22,
  x = 0,
  scale = 1,
  className,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  x?: number;
  scale?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y, x, scale: scale === 1 ? 1 : scale }}
      whileInView={{ opacity: 1, y: 0, x: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
