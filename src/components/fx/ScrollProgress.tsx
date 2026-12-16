import { motion, useScroll, useSpring } from 'motion/react';

/** Thin brand-colored reading progress bar pinned to the very top of the page. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });
  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="theme-always-dark fixed top-0 left-0 right-0 h-[3px] origin-left z-[80] bg-gradient-to-r from-[#FCE500] via-[#FFB800] to-[#27509B]"
    />
  );
}
