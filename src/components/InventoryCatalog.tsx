import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarCheck, Flame, Heart, Search } from 'lucide-react';
import { CATEGORY_LABELS } from '../data/seedData';
import type { InventoryItem } from '../types';
import { AnimatedNumber } from './fx/CountUp';
import { TiltCard } from './fx/TiltCard';

interface InventoryCatalogProps {
  inventory: InventoryItem[];
  onBookItem: (item: InventoryItem) => void;
}

const FILTER_KEYS = [
  'all',
  'winter-package',
  'summer-package',
  'new-rims',
  'used-winter',
  'used-tires',
  'new-tires',
];

export function InventoryCatalog({
  inventory,
  onBookItem,
}: InventoryCatalogProps) {
  const [category, setCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [saved, setSaved] = useState<Set<string>>(() => new Set());
  const [showSaved, setShowSaved] = useState(false);
  const [popId, setPopId] = useState<string | null>(null);

  const toggleSaved = (id: string) => {
    setSaved((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setPopId(id);
    window.setTimeout(() => setPopId((cur) => (cur === id ? null : cur)), 520);
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = inventory.filter((item) => {
      if (showSaved && !saved.has(item.id)) return false;
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.size.toLowerCase().includes(q) ||
        item.boltPattern.toLowerCase().includes(q) ||
        item.season.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [inventory, category, searchQuery, sortBy, showSaved, saved]);

  return (
    <section className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col md:flex-row md:items-end justify-between gap-4"
      >
        <div>
          <p className="text-xs font-mono text-[#FFB800] mb-2">
            Live Oshawa Warehouse Stock · 312 Bloor St W
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
            Rims, Tires & Seasonal Packages
          </h2>
          <p className="text-sm text-zinc-400 mt-2 max-w-2xl">
            Browse new custom rims, winter & summer tire packages, and pressure-tested used winter and all-season sets — all eligible for $0 down, 90-day payment deferral financing.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 md:w-64 group">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-[#FFB800]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search size (225/65R17), brand..."
              className="w-full pl-10 pr-3.5 py-2 bg-[#131518] border border-white/10 rounded-xl text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FFB800]"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')}
            className="px-3 py-2 bg-[#131518] border border-white/10 rounded-xl text-xs text-zinc-200 focus:outline-none focus:border-[#FFB800]"
          >
            <option value="featured">Featured First</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </motion.div>

      {/* Interactive Filter Tabs — a yellow pill glides between categories */}
      <div className="flex flex-wrap items-center gap-1.5">
        {FILTER_KEYS.map((key) => {
          const active = category === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setCategory(key)}
              className={`relative px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border transition-colors ${
                active
                  ? 'border-transparent pill-active-text'
                  : 'bg-[#131518] text-zinc-400 hover:text-white border-white/8'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="inventory-filter-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-[#FFB800]"
                />
              )}
              <span className="relative z-10">{CATEGORY_LABELS[key]}</span>
            </button>
          );
        })}

        <AnimatePresence>
          {saved.size > 0 && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.7, x: -8 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ type: 'spring', stiffness: 400, damping: 22 }}
              onClick={() => setShowSaved((v) => !v)}
              aria-pressed={showSaved}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 border transition-colors ${
                showSaved
                  ? 'bg-rose-500 border-rose-500 text-white'
                  : 'bg-[#131518] border-rose-400/40 text-rose-300 hover:text-rose-200'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${showSaved ? 'fill-white' : 'fill-rose-400'}`} />
              Saved ({saved.size})
            </motion.button>
          )}
        </AnimatePresence>

        <span className="ml-auto text-xs font-mono text-zinc-400 tabular-nums">
          Showing <AnimatedNumber value={filtered.length} className="text-white font-semibold" /> of {inventory.length}
        </span>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-[#131518] border border-white/10 rounded-2xl p-10 text-center"
        >
          <p className="text-sm text-zinc-300">No items match your current filter.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setSearchQuery('');
              setShowSaved(false);
            }}
            className="mt-3 text-xs font-semibold text-[#FFB800] hover:underline cursor-pointer"
          >
            Reset Filters
          </button>
        </motion.div>
      ) : (
        <motion.div layout className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AnimatePresence mode="popLayout">
            {filtered.map((item, idx) => {
              const isSaved = saved.has(item.id);
              const lowStock = item.stockQty > 0 && item.stockQty <= 2;
              return (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 30, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{
                    duration: 0.45,
                    delay: Math.min(idx * 0.045, 0.35),
                    ease: [0.22, 1, 0.36, 1],
                    layout: { type: 'spring', stiffness: 300, damping: 30 },
                  }}
                  className="h-full"
                >
                  <TiltCard className="h-full rounded-2xl" max={5}>
                    <article className="group h-full bg-[#131518] border border-white/10 rounded-2xl overflow-hidden flex flex-col transition-colors duration-300 hover:border-[#FFB800]/50">
                      <div className="card-shine theme-always-dark relative aspect-[4/3] bg-[#181B20] overflow-hidden">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-110"
                        />
                        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 to-transparent" />

                        {item.featured && (
                          <span className="absolute left-3 top-3 rounded-full bg-[#FCE500] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-black">
                            Featured
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => toggleSaved(item.id)}
                          aria-pressed={isSaved}
                          aria-label={isSaved ? `Remove ${item.title} from saved` : `Save ${item.title}`}
                          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full border border-white/25 bg-black/55 backdrop-blur-md transition-colors hover:bg-black/75 cursor-pointer"
                        >
                          <Heart
                            className={`h-4.5 w-4.5 transition-colors ${popId === item.id ? 'heart-pop' : ''} ${
                              isSaved ? 'fill-rose-500 text-rose-500' : 'text-white'
                            }`}
                          />
                        </button>

                        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-zinc-200">
                          <span className="font-mono">{item.size}</span>
                          <span className="tabular-nums inline-flex items-center gap-1.5">
                            {lowStock && <Flame className="h-3.5 w-3.5 text-orange-400 animate-pulse" />}
                            {item.stockQty > 0
                              ? lowStock
                                ? `Only ${item.stockQty} left`
                                : `${item.stockQty} sets in stock`
                              : 'Call to order'}
                          </span>
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                        <div>
                          <div className="text-xs text-zinc-400 flex items-center gap-1.5 flex-wrap">
                            <span>{item.brand}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.condition}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.season}</span>
                          </div>

                          <h3 className="text-base font-semibold text-white mt-1.5 leading-snug">
                            {item.title}
                          </h3>

                          <p className="text-xs text-zinc-400 mt-2 leading-relaxed line-clamp-2">
                            {item.description}
                          </p>

                          <div className="mt-3 pt-3 border-t border-white/8 grid grid-cols-3 gap-2 text-[11px] font-mono text-zinc-400">
                            <div>
                              <span className="block text-zinc-500">PCD</span>
                              <span className="text-zinc-200">{item.boltPattern}</span>
                            </div>
                            <div>
                              <span className="block text-zinc-500">Bore</span>
                              <span className="text-zinc-200">{item.centerBore}</span>
                            </div>
                            <div>
                              <span className="block text-zinc-500">Tread</span>
                              <span className="text-zinc-200 truncate block">{item.treadDepth}</span>
                            </div>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-white/8 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-lg font-bold text-white tabular-nums">
                              ${item.price.toLocaleString()}
                            </div>
                            <div className="text-[11px] text-zinc-500">CAD · $0 Down Financing</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onBookItem(item)}
                            className="px-4 py-2 bg-[#FFB800] hover:bg-[#E5A400] text-black text-xs font-bold rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <CalendarCheck className="w-3.5 h-3.5" />
                            Reserve & Book
                          </button>
                        </div>
                      </div>
                    </article>
                  </TiltCard>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}
    </section>
  );
}
