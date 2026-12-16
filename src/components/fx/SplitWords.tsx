import { motion } from 'motion/react';

/** Word-by-word masked slide-up headline reveal. */
export function SplitWords({
  text,
  className = '',
  wordClassName = '',
  delay = 0,
  stagger = 0.07,
}: {
  text: string;
  className?: string;
  wordClassName?: string;
  delay?: number;
  stagger?: number;
}) {
  const words = text.split(' ');
  return (
    <span className={className} aria-label={text}>
      {words.map((word, i) => (
        <span key={`${word}-${i}`} aria-hidden="true">
          <span className="inline-block overflow-hidden align-bottom pb-[0.08em]">
            <motion.span
              className={`inline-block ${wordClassName}`}
              initial={{ y: '115%', rotate: 5 }}
              animate={{ y: 0, rotate: 0 }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1], delay: delay + i * stagger }}
            >
              {word}
            </motion.span>
          </span>
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </span>
  );
}
