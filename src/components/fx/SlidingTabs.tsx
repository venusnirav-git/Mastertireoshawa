import { useId } from 'react';
import { motion } from 'motion/react';

/** Segmented control whose yellow pill glides between options. */
export function SlidingTabs<T extends string>({
  items,
  value,
  onChange,
  className = '',
  buttonClassName = 'px-3.5 py-2 text-xs',
}: {
  items: Array<[T, string]>;
  value: T;
  onChange: (v: T) => void;
  className?: string;
  buttonClassName?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      {items.map(([key, label]) => {
        const active = key === value;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            className={`relative rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${buttonClassName} ${
              active ? 'pill-active-text' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`pill-${id}`}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-[#FFB800]"
              />
            )}
            <span className="relative z-10">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
