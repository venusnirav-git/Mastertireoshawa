import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { CalendarCheck, RotateCcw, Timer, Trophy } from 'lucide-react';
import { fireConfetti } from './confetti';

const ORDER = [0, 2, 4, 1, 3]; // classic star / criss-cross tightening sequence
const PENALTY_MS = 600;
const STORAGE_KEY = 'masters_tire_pitstop_best_v1';

type Phase = 'idle' | 'running' | 'done';
type Bests = { easy?: number; hard?: number };

function loadBests(): Bests {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Bests) : {};
  } catch {
    return {};
  }
}
function saveBests(b: Bests) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(b));
  } catch {
    // storage unavailable — ignore
  }
}

function rank(ms: number) {
  if (ms < 3500) return { title: 'Formula 1 Pit Crew', emoji: '🏁', note: 'Blink and you’d miss it. Genuinely elite hands.' };
  if (ms < 5500) return { title: 'Certified Pro Tech', emoji: '🔧', note: 'Fast and clean — we’d hire you.' };
  if (ms < 9000) return { title: 'Weekend Wrencher', emoji: '🛠️', note: 'Solid! A few more runs and you’ll be flying.' };
  return { title: 'Rookie — leave it to us!', emoji: '😅', note: 'No stress — that’s exactly what our bay is for.' };
}

const CX = 140;
const CY = 140;
const NUT_R = 78;
const nutPos = (i: number) => {
  const a = (-90 + i * 72) * (Math.PI / 180);
  return { x: CX + Math.cos(a) * NUT_R, y: CY + Math.sin(a) * NUT_R };
};
const hexPoints = (r: number) =>
  Array.from({ length: 6 }, (_, k) => {
    const a = (k / 6) * Math.PI * 2;
    return `${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`;
  }).join(' ');

export function PitStopGame({ onBookService }: { onBookService: (serviceName: string, extraNotes?: string) => void }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [done, setDone] = useState<number[]>([]);
  const [penalties, setPenalties] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [hard, setHard] = useState(false);
  const [bests, setBests] = useState<Bests>({});
  const [shakeKey, setShakeKey] = useState(0);
  const [finalMs, setFinalMs] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);
  const startRef = useRef(0);
  const wheelRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    setBests(loadBests());
  }, []);

  useEffect(() => {
    if (phase !== 'running') return;
    let raf = 0;
    const tick = () => {
      setElapsed(performance.now() - startRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const start = () => {
    setDone([]);
    setPenalties(0);
    setElapsed(0);
    setIsNewBest(false);
    startRef.current = performance.now();
    setPhase('running');
  };

  const finish = (nextPenalties: number) => {
    const total = performance.now() - startRef.current + nextPenalties * PENALTY_MS;
    setFinalMs(total);
    setElapsed(total);
    setPhase('done');
    const key = hard ? 'hard' : 'easy';
    const prev = bests[key];
    const better = prev === undefined || total < prev;
    if (better) {
      const updated = { ...bests, [key]: total };
      setBests(updated);
      saveBests(updated);
      setIsNewBest(true);
    }
    if (better || total < 5500) {
      const box = wheelRef.current?.getBoundingClientRect();
      fireConfetti(box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : undefined);
    }
  };

  const tap = (i: number) => {
    if (phase !== 'running' || done.includes(i)) return;
    if (navigator.vibrate) navigator.vibrate(12);
    const expected = ORDER[done.length];
    if (i === expected) {
      const next = [...done, i];
      setDone(next);
      if (next.length === ORDER.length) finish(penalties);
    } else {
      setPenalties((p) => p + 1);
      setShakeKey((k) => k + 1);
    }
  };

  const nextIndex = phase === 'running' ? ORDER[done.length] : -1;
  const shownMs = phase === 'done' ? finalMs : elapsed + penalties * PENALTY_MS;
  const result = phase === 'done' ? rank(finalMs) : null;
  const best = hard ? bests.hard : bests.easy;

  return (
    <div className="bg-[#131518] border border-white/10 rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
      {/* -------- left: copy + HUD -------- */}
      <div className="lg:col-span-6 space-y-5 order-2 lg:order-1">
        <div className="space-y-2">
          <p className="text-xs font-mono text-[#FFB800] flex items-center gap-2">
            <Timer className="w-4 h-4" /> Pit Stop Challenge
          </p>
          <h3 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-balance">
            Can you beat our bay crew?
          </h3>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Tighten all five lug nuts in a <strong className="text-white">star pattern</strong> — 1 → 5 — as fast as you can.
            Wrong nut? That’s a {PENALTY_MS / 1000}s penalty.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-xl bg-[#0A0B0D] border border-white/10">
            <div className="text-[11px] text-zinc-400">Your time</div>
            <div className="text-3xl font-extrabold font-mono text-white tabular-nums">
              {(shownMs / 1000).toFixed(2)}
              <span className="text-base text-zinc-500">s</span>
            </div>
            {penalties > 0 && <div className="text-[11px] text-red-400 font-mono">+{penalties} penalty</div>}
          </div>
          <div className="p-4 rounded-xl bg-[#0A0B0D] border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Trophy className="w-3 h-3 text-[#FFB800]" /> Personal best {hard ? '(hard)' : ''}
            </div>
            <div className="text-3xl font-extrabold font-mono text-[#FFB800] tabular-nums">
              {best === undefined ? '--' : (best / 1000).toFixed(2)}
              <span className="text-base text-zinc-500">{best === undefined ? '' : 's'}</span>
            </div>
          </div>
        </div>

        {result && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            className="p-4 rounded-xl bg-[#FFB800]/10 border border-[#FFB800]/45"
          >
            <div className="text-lg font-bold text-white">
              {result.emoji} {result.title}
              {isNewBest && <span className="ml-2 text-xs font-mono text-[#FFB800]">NEW BEST!</span>}
            </div>
            <p className="text-xs text-zinc-300 mt-1">{result.note}</p>
          </motion.div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          {phase !== 'running' && (
            <button
              type="button"
              onClick={start}
              className="px-5 py-3 bg-[#FFB800] hover:bg-[#E5A400] text-black text-sm font-bold rounded-xl inline-flex items-center gap-2 whitespace-nowrap"
            >
              {phase === 'done' ? <RotateCcw className="w-4 h-4" /> : <Timer className="w-4 h-4" />}
              {phase === 'done' ? 'Play Again' : 'Start the Clock'}
            </button>
          )}
          {phase === 'done' && (
            <button
              type="button"
              onClick={() =>
                onBookService(
                  'Seasonal Tire Swap (On-Rim & Off-Rim Changeover)',
                  `Pit Stop Challenge time: ${(finalMs / 1000).toFixed(2)}s. Let the pros handle the real thing!`,
                )
              }
              className="px-4 py-3 bg-white/8 hover:bg-white/15 text-zinc-100 text-sm font-semibold rounded-xl inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <CalendarCheck className="w-4 h-4 text-[#FFB800]" />
              Book the Real Thing
            </button>
          )}
          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none ml-auto">
            <input
              type="checkbox"
              checked={hard}
              disabled={phase === 'running'}
              onChange={(e) => setHard(e.target.checked)}
              className="h-4 w-4 accent-[#FFB800]"
            />
            Hard mode (hide numbers)
          </label>
        </div>

        <p className="text-[11px] text-zinc-500 leading-relaxed">
          Why a star pattern? Tightening across the wheel seats it evenly against the hub — our technicians do exactly this, then finish every wheel with a calibrated torque wrench.
        </p>
      </div>

      {/* -------- right: the wheel -------- */}
      <div className="lg:col-span-6 order-1 lg:order-2 flex justify-center">
        <div className="theme-always-dark relative w-full max-w-[380px] aspect-square rounded-3xl bg-[radial-gradient(circle_at_50%_40%,#2b2b31_0%,#0e0e11_70%)] border border-white/10 grid place-items-center p-4">
          <motion.svg
            ref={wheelRef}
            key={shakeKey}
            viewBox="0 0 280 280"
            className={`w-full h-full select-none ${shakeKey > 0 ? 'shake' : ''}`}
            role="group"
            aria-label="Wheel with five lug nuts"
          >
            <defs>
              <radialGradient id="ps-rim" cx="50%" cy="40%" r="65%">
                <stop offset="0%" stopColor="#f1f3f6" />
                <stop offset="55%" stopColor="#aeb4bd" />
                <stop offset="100%" stopColor="#6b7078" />
              </radialGradient>
              <linearGradient id="ps-spoke" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#d8dce2" />
                <stop offset="100%" stopColor="#80858d" />
              </linearGradient>
            </defs>

            {/* tire */}
            <circle cx={CX} cy={CY} r="134" fill="#101011" />
            <circle cx={CX} cy={CY} r="130" fill="none" stroke="#2c2c2f" strokeWidth="7" strokeDasharray="9 7" />
            <circle cx={CX} cy={CY} r="112" fill="none" stroke="#fce500" strokeWidth="2" opacity="0.8" />
            {/* rim */}
            <circle cx={CX} cy={CY} r="104" fill="url(#ps-rim)" />
            <circle cx={CX} cy={CY} r="92" fill="#0b0b0d" />
            {/* spokes */}
            {Array.from({ length: 5 }, (_, k) => (
              <g key={k} transform={`rotate(${k * 72 + 36} ${CX} ${CY})`}>
                <path d={`M ${CX - 13} ${CY - 22} L ${CX + 13} ${CY - 22} L ${CX + 22} ${CY - 92} L ${CX - 22} ${CY - 92} Z`} fill="url(#ps-spoke)" />
              </g>
            ))}
            {/* hub */}
            <circle cx={CX} cy={CY} r="46" fill="url(#ps-rim)" />
            <circle cx={CX} cy={CY} r="16" fill="#fce500" />
            <text x={CX} y={CY + 5.5} textAnchor="middle" fontSize="16" fontWeight="900" fill="#18181b" fontFamily="Arial, sans-serif">
              M
            </text>

            {/* lug nuts */}
            {Array.from({ length: 5 }, (_, i) => {
              const { x, y } = nutPos(i);
              const isDone = done.includes(i);
              const isNext = i === nextIndex;
              const label = ORDER.indexOf(i) + 1;
              return (
                <g
                  key={i}
                  transform={`translate(${x} ${y})`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    tap(i);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      tap(i);
                    }
                  }}
                  role="button"
                  tabIndex={phase === 'running' ? 0 : -1}
                  aria-label={`Lug nut ${label}${isDone ? ', tightened' : ''}`}
                  className="cursor-pointer outline-none"
                  style={{ touchAction: 'manipulation' }}
                >
                  {!hard && isNext && (
                    <motion.circle
                      r="26"
                      fill="none"
                      stroke="#fce500"
                      strokeWidth="2"
                      initial={{ scale: 0.8, opacity: 0.9 }}
                      animate={{ scale: 1.35, opacity: 0 }}
                      transition={{ duration: 1, repeat: Infinity, ease: 'easeOut' }}
                    />
                  )}
                  <circle r="26" fill="transparent" />
                  <motion.polygon
                    points={hexPoints(19)}
                    animate={{ rotate: isDone ? 360 : 0, scale: isDone ? 0.92 : 1 }}
                    transition={{ type: 'spring', stiffness: 160, damping: 14 }}
                    style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                    fill={isDone ? '#fce500' : '#c9cdd3'}
                    stroke={isDone ? '#a89a00' : '#5d6168'}
                    strokeWidth="2.5"
                  />
                  <circle r="6.5" fill={isDone ? '#a89a00' : '#3a3d42'} />
                  {(!hard || isDone) && (
                    <text
                      y="-26"
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight="800"
                      fontFamily="'JetBrains Mono', monospace"
                      fill={isDone ? '#fce500' : '#ffffff'}
                      opacity={isDone ? 1 : 0.85}
                    >
                      {isDone ? '✓' : label}
                    </text>
                  )}
                </g>
              );
            })}
          </motion.svg>

          {phase === 'idle' && (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-[11px] font-mono text-zinc-300">
              Press “Start the Clock” — then tap the nuts in order
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
