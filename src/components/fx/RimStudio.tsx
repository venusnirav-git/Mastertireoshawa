import { lazy, Suspense, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView } from 'motion/react';
import { ArrowRight, CalendarCheck, Hand, RotateCw, Undo2 } from 'lucide-react';
import { ASSET_IMAGES } from '../../data/seedData';
import type { ActiveTab } from '../../types';
import { RIM_DESIGNS, RIM_FINISHES, type RimDesign } from './rimData';
import { SlidingTabs } from './SlidingTabs';

const RimCanvas = lazy(() => import('./RimCanvas'));

interface RimStudioProps {
  onNavigate: (tab: ActiveTab) => void;
  onBookService: (serviceName: string, extraNotes?: string) => void;
}

export function RimStudio({ onNavigate, onBookService }: RimStudioProps) {
  const [design, setDesign] = useState<RimDesign>('ten');
  const [finishId, setFinishId] = useState('bronze');
  const [spinTick, setSpinTick] = useState(0);
  const [resetTick, setResetTick] = useState(0);
  const [failed, setFailed] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const nearViewport = useInView(stageRef, { once: true, margin: '350px 0px 350px 0px' });

  const finish = RIM_FINISHES.find((f) => f.id === finishId) ?? RIM_FINISHES[0];
  const info = RIM_DESIGNS.find((d) => d.id === design) ?? RIM_DESIGNS[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* ---- 3D STAGE (always dark so chrome & gloss look their best) ---- */}
      <div ref={stageRef} className="theme-always-dark lg:col-span-7 relative min-h-[360px] sm:min-h-[460px] rounded-2xl overflow-hidden border border-white/10 bg-[radial-gradient(circle_at_50%_38%,#2b2b31_0%,#0e0e11_62%,#050506_100%)]">
        {/* finish-tinted glow */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-[42%] h-[60%] w-[60%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[90px] opacity-30 transition-colors duration-700"
          style={{ backgroundColor: finish.color }}
        />
        {/* studio floor grid */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[38%] opacity-30"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.14) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            transform: 'perspective(260px) rotateX(58deg)',
            transformOrigin: 'bottom',
            maskImage: 'linear-gradient(to top, #000, transparent)',
            WebkitMaskImage: 'linear-gradient(to top, #000, transparent)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute bottom-[9%] left-1/2 h-6 w-[46%] -translate-x-1/2 rounded-full bg-black/70 blur-xl"
        />

        {!nearViewport ? null : failed ? (
          <img
            src={ASSET_IMAGES.rimForgedSplit}
            alt="Custom alloy rim"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <Suspense
            fallback={
              <div className="absolute inset-0 grid place-items-center">
                <div className="flex flex-col items-center gap-3 text-xs font-mono text-zinc-400">
                  <RotateCw className="h-7 w-7 animate-spin text-[#FCE500]" />
                  Warming up the 3D bay…
                </div>
              </div>
            }
          >
            <RimCanvas
              design={design}
              finishId={finishId}
              spinTick={spinTick}
              resetTick={resetTick}
              onFail={() => setFailed(true)}
            />
          </Suspense>
        )}

        {/* overlays */}
        <div className="pointer-events-none absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/55 px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur-md">
          <Hand className="h-3.5 w-3.5 text-[#FCE500]" />
          Drag to rotate · tap the wheel to spin it
        </div>
        <div className="absolute bottom-4 left-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSpinTick((n) => n + 1)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FCE500] px-4 py-2 text-xs font-bold text-black"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Spin It
          </button>
          <button
            type="button"
            onClick={() => setResetTick((n) => n + 1)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/55 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/15"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Reset view
          </button>
        </div>
        <div className="pointer-events-none absolute bottom-4 right-4 rounded-full border border-white/15 bg-black/55 px-3 py-1.5 font-mono text-[11px] text-zinc-200 backdrop-blur-md">
          {info.label} · {finish.label}
        </div>
      </div>

      {/* ---- CONTROLS ---- */}
      <div className="lg:col-span-5 bg-[#131518] border border-white/10 rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6">
        <div className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-mono text-[#FFB800]">Interactive 3D Rim Studio</p>
            <h3 className="text-2xl font-bold text-white leading-tight">Design your dream wheel</h3>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Pick a spoke design and finish, spin it around, then see what we have in stock that matches.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-zinc-400">1 · Spoke design</div>
            <SlidingTabs<RimDesign>
              className="flex flex-wrap gap-1 p-1.5 bg-[#0A0B0D] border border-white/10 rounded-xl"
              buttonClassName="px-3 py-2 text-xs"
              value={design}
              onChange={setDesign}
              items={RIM_DESIGNS.map((d) => [d.id, d.label] as [RimDesign, string])}
            />
            <AnimatePresence mode="wait">
              <motion.p
                key={design}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="text-xs text-zinc-400 min-h-[2.5rem]"
              >
                {info.blurb}
              </motion.p>
            </AnimatePresence>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-400">
              <span>2 · Finish</span>
              <span className="font-mono text-white">{finish.label}</span>
            </div>
            <div className="flex items-center gap-3">
              {RIM_FINISHES.map((f) => {
                const active = f.id === finishId;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFinishId(f.id)}
                    aria-label={f.label}
                    aria-pressed={active}
                    title={f.label}
                    className="relative grid h-11 w-11 place-items-center rounded-full transition-transform duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                  >
                    {active && (
                      <motion.span
                        layoutId="finish-ring"
                        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                        className="absolute inset-0 rounded-full border-2 border-[#FFB800]"
                      />
                    )}
                    <span
                      className="h-7 w-7 rounded-full border border-black/30 shadow-inner"
                      style={{
                        background: `radial-gradient(circle at 30% 28%, rgba(255,255,255,0.75), ${f.color} 48%, rgba(0,0,0,0.55) 100%)`,
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="flex-1 py-2.5 px-4 bg-[#FFB800] hover:bg-[#E5A400] text-black text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              Find This Style In Stock
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                onBookService(
                  'New Rims Installation & Balance',
                  `Designed in the 3D Rim Studio: ${info.label} · ${finish.label}. Please advise on matching in-stock options.`,
                )
              }
              className="py-2.5 px-4 bg-white/8 hover:bg-white/15 text-zinc-200 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <CalendarCheck className="w-4 h-4 text-[#FFB800]" />
              Book a Fitting
            </button>
          </div>
          <p className="text-[11px] text-zinc-500 leading-relaxed">
            Illustrative 3D preview — real wheels vary by brand, size and offset. Our team confirms exact fitment for your vehicle.
          </p>
        </div>
      </div>
    </div>
  );
}
