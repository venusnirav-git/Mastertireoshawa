import { Disc3 } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

/**
 * Brand-yellow curtain that sweeps across the screen whenever the user changes
 * tab — hides the content swap and gives navigation a satisfying "whoosh".
 */
export function PageCurtain({ triggerKey, label }: { triggerKey: number; label: string }) {
  const reduce = useReducedMotion();
  if (reduce || triggerKey === 0) return null;

  return (
    <div aria-hidden="true" className="theme-always-dark pointer-events-none fixed inset-0 z-[90] overflow-hidden">
      <motion.div
        key={triggerKey}
        initial={{ x: '-104%' }}
        animate={{ x: ['-104%', '0%', '0%', '104%'] }}
        transition={{ duration: 0.95, times: [0, 0.36, 0.5, 1], ease: [0.76, 0, 0.24, 1] }}
        className="absolute inset-y-0 -left-[8%] flex w-[116%] items-center justify-center bg-[#FCE500]"
        style={{ clipPath: 'polygon(6% 0, 100% 0, 94% 100%, 0 100%)' }}
      >
        <div className="tread-strip absolute inset-x-0 top-0" />
        <div className="tread-strip absolute inset-x-0 bottom-0" />
        <div className="flex items-center gap-4 text-[#09090B]">
          <motion.span
            animate={{ rotate: 720 }}
            transition={{ duration: 0.95, ease: 'easeInOut' }}
            className="inline-flex"
          >
            <Disc3 className="h-12 w-12 sm:h-16 sm:w-16" strokeWidth={2.2} />
          </motion.span>
          <span className="font-display text-3xl sm:text-5xl font-black uppercase italic tracking-tight">{label}</span>
        </div>
      </motion.div>
    </div>
  );
}
