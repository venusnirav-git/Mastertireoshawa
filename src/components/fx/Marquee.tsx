import type { ReactNode } from 'react';

/** Infinite horizontal ticker. Pauses on hover. Items are duplicated for a seamless loop. */
export function Marquee({
  items,
  reverse = false,
  duration = 42,
  renderItem,
}: {
  items: string[];
  reverse?: boolean;
  duration?: number;
  renderItem?: (item: string) => ReactNode;
}) {
  const row = (ariaHidden: boolean) =>
    items.map((item) => (
      <span key={`${ariaHidden ? 'b' : 'a'}-${item}`} aria-hidden={ariaHidden || undefined} className="shrink-0">
        {renderItem ? (
          renderItem(item)
        ) : (
          <span className="inline-flex items-center px-4 py-2 rounded-full bg-white/6 border border-white/10 text-sm font-semibold text-zinc-200 whitespace-nowrap transition-colors hover:border-[#FFB800]/60 hover:text-white">
            {item}
          </span>
        )}
      </span>
    ));

  return (
    <div className={`marquee ${reverse ? 'reverse' : ''}`}>
      <div className="marquee-track" style={{ ['--dur' as string]: `${duration}s` }}>
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
