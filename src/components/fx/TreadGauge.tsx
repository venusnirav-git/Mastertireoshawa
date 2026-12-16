import { motion } from 'motion/react';

const CX = 120;
const CY = 118;
const R = 86;

const polar = (deg: number, r = R) => {
  const a = ((180 - deg) * Math.PI) / 180;
  return { x: CX + Math.cos(a) * r, y: CY - Math.sin(a) * r };
};
// value (2..10 /32") -> 0..180 degrees
const toDeg = (v: number) => ((v - 2) / 8) * 180;

const arc = (v0: number, v1: number) => {
  const a = polar(toDeg(v0));
  const b = polar(toDeg(v1));
  const large = toDeg(v1) - toDeg(v0) > 180 ? 1 : 0;
  return `M ${a.x} ${a.y} A ${R} ${R} 0 ${large} 1 ${b.x} ${b.y}`;
};

/** Animated half-circle gauge for remaining tread depth (in 32nds of an inch). */
export function TreadGauge({ value, tone }: { value: number; tone: 'red' | 'amber' | 'green' }) {
  const needleRotation = toDeg(value) - 90;
  const color = tone === 'red' ? '#f87171' : tone === 'amber' ? '#fbbf24' : '#34d399';

  return (
    <svg viewBox="0 0 240 150" className="w-full max-w-[250px] mx-auto" role="img" aria-label={`Tread depth ${value} of 32 inch`}>
      <path d={arc(2, 10)} fill="none" stroke="rgba(127,127,127,0.18)" strokeWidth="20" strokeLinecap="round" />
      <path d={arc(2, 3)} fill="none" stroke="#f87171" strokeWidth="18" strokeLinecap="butt" opacity="0.95" />
      <path d={arc(3, 5)} fill="none" stroke="#fbbf24" strokeWidth="18" strokeLinecap="butt" opacity="0.95" />
      <path d={arc(5, 10)} fill="none" stroke="#34d399" strokeWidth="18" strokeLinecap="butt" opacity="0.95" />

      {/* tick marks */}
      {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => {
        const p1 = polar(toDeg(v), R + 14);
        const p2 = polar(toDeg(v), R + 20);
        return <line key={v} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="currentColor" opacity="0.35" strokeWidth="1.5" className="text-zinc-400" />;
      })}

      {/* needle */}
      <motion.g
        initial={false}
        animate={{ rotate: needleRotation }}
        transition={{ type: 'spring', stiffness: 120, damping: 11 }}
        style={{ transformOrigin: `${CX}px ${CY}px` }}
      >
        <path d={`M ${CX - 5} ${CY} L ${CX} ${CY - 74} L ${CX + 5} ${CY} Z`} fill={color} />
      </motion.g>
      <circle cx={CX} cy={CY} r="10" fill={color} />
      <circle cx={CX} cy={CY} r="4" fill="#0b0b0d" />

      <text x={CX} y={CY + 30} textAnchor="middle" fontSize="22" fontWeight="800" fontFamily="'JetBrains Mono', monospace" className="fill-current text-white">
        {value}/32"
      </text>
    </svg>
  );
}
