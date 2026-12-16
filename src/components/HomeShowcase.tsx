import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Gauge,
  MapPin,
  Phone,
  Quote,
  RotateCcw,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  ASSET_IMAGES,
  FINANCING_REQUIREMENTS,
  OSHAWA_BRANCH_HIGHLIGHTS,
  OSHAWA_REVIEWS,
  RIM_BRANDS,
  SERVICES_LIST,
  TIRE_BRANDS,
} from '../data/seedData';
import type { ActiveTab, InventoryItem, SiteSettings } from '../types';
import { AnimatedNumber, CountUp } from './fx/CountUp';
import { MagneticButton } from './fx/MagneticButton';
import { Marquee } from './fx/Marquee';
import { PitStopGame } from './fx/PitStopGame';
import { Reveal } from './fx/Reveal';
import { RimStudio } from './fx/RimStudio';
import { RollingTire } from './fx/RollingTire';
import { SlidingTabs } from './fx/SlidingTabs';
import { SplitWords } from './fx/SplitWords';
import { TiltCard } from './fx/TiltCard';
import { TreadGauge } from './fx/TreadGauge';

interface HomeShowcaseProps {
  siteSettings: SiteSettings;
  inventory: InventoryItem[];
  onNavigate: (tab: ActiveTab) => void;
  onBookService: (serviceName: string, extraNotes?: string) => void;
  onBookItem: (item: InventoryItem) => void;
}

type ServiceFilter = 'all' | 'tires' | 'mechanical' | 'specialty';

/** Live open/closed badge based on the Oshawa (Toronto time) clock. Mon–Sat 8:30 AM – 6:00 PM. */
function getShopStatus(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Toronto',
    weekday: 'short',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? '';
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  const mins = (Number(get('hour')) % 24) * 60 + Number(get('minute'));
  const OPEN = 8 * 60 + 30;
  const CLOSE = 18 * 60;
  const openDay = day >= 1 && day <= 6;
  if (openDay && mins >= OPEN && mins < CLOSE) return { open: true, label: 'Open now · closes 6:00 PM' };
  if (openDay && mins < OPEN) return { open: false, label: 'Closed · opens today 8:30 AM' };
  if (day === 6) return { open: false, label: 'Closed · opens Monday 8:30 AM' };
  return { open: false, label: 'Closed · opens tomorrow 8:30 AM' };
}

function useShopStatus() {
  const [status, setStatus] = useState(() => getShopStatus());
  useEffect(() => {
    const id = window.setInterval(() => setStatus(getShopStatus()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return status;
}

export function HomeShowcase({
  siteSettings,
  inventory,
  onNavigate,
  onBookService,
  onBookItem,
}: HomeShowcaseProps) {
  const shop = useShopStatus();
  const [serviceFilter, setServiceFilter] = useState<ServiceFilter>('all');
  const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({});

  const toggleFlipCard = (serviceId: string) => {
    setFlippedCards((prev) => ({
      ...prev,
      [serviceId]: !prev[serviceId],
    }));
  };

  // Interactive $0 Down Financing Estimator (Masters Tire signature offering)
  const [financeAmount, setFinanceAmount] = useState<number>(1600);
  const [financeTermMonths, setFinanceTermMonths] = useState<12 | 24 | 36>(24);
  const estMonthly = Math.round((financeAmount * 1.09) / financeTermMonths);
  const estBiWeekly = Math.round((estMonthly * 12) / 26);

  // Interactive Ontario Tread Depth & Seasonal Readiness Estimator
  const [tread32, setTread32] = useState<number>(6);
  const [driveSeason, setDriveSeason] = useState<'winter' | 'all-season'>('winter');

  const treadAdvice =
    tread32 <= 3
      ? {
          status: 'Replace Immediately',
          tone: 'text-red-400',
          detail:
            'Below safe hydroplaning and Ontario winter traction limits. Shop inspected Used Tires from $360/set or $0-down New Packages.',
          ctaLabel: 'Browse In-Stock Tires',
          action: () => onNavigate('inventory'),
        }
      : tread32 <= 5 && driveSeason === 'winter'
      ? {
          status: 'Winter Grip Reduced',
          tone: 'text-[#FFB800]',
          detail:
            'Winter tires lose deep snow biting edge below 6/32". Book an Oshawa tire inspection or compare our Used Winter Tire sets.',
          ctaLabel: 'Book Winter Check',
          action: () => onBookService('Seasonal Tire Swap (On-Rim & Off-Rim Changeover)'),
        }
      : {
          status: 'Road-Ready Tread',
          tone: 'text-emerald-400',
          detail:
            'Healthy tread remaining. Protect your set with a 4-wheel rotation, computerized alignment check, and seasonal undercar rust proofing.',
          ctaLabel: 'Book Rotation & Rust Proofing',
          action: () => onBookService('Tire Rotation & Computerized Balancing'),
        };

  const filteredServices = SERVICES_LIST.filter((s) => {
    if (serviceFilter === 'all') return true;
    if (serviceFilter === 'tires') {
      return ['tire-swap', 'tire-rotation', 'flat-tire', 'packages'].includes(s.id);
    }
    if (serviceFilter === 'mechanical') {
      return ['brakes-service', 'wheel-alignment', 'rust-proofing'].includes(s.id);
    }
    return ['suspension-lifts', 'tpms-diag'].includes(s.id);
  });

  const featuredItems = inventory.filter((i) => i.featured).slice(0, 3);
  const showcaseItems = featuredItems.length > 0 ? featuredItems : inventory.slice(0, 3);

  const scrollToId = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const scrollToServices = () => scrollToId('oshawa-services');

  return (
    <div>
      {/* 1. FULL-VIEWPORT HERO — Unobstructed Oshawa Storefront + Animated Transparent Glass Dock */}
      <section className="relative min-h-[calc(100vh-84px)] flex flex-col justify-end">
        {/* Soft neutral vignette ONLY along the bottom sidewalk so the entire storefront & windows remain 100% clear */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/55 via-black/15 to-transparent"
        />

        {/* Floating glass chips over the storefront */}
        <div className="pointer-events-none absolute inset-x-0 top-5 sm:top-8">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 flex items-start justify-between gap-4">
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="theme-always-dark inline-flex items-center gap-2.5 rounded-full border border-white/20 bg-black/55 px-3.5 py-2 text-[11px] sm:text-xs font-semibold text-white backdrop-blur-md"
            >
              <span className={`beacon h-2.5 w-2.5 rounded-full ${shop.open ? 'text-emerald-400 bg-emerald-400' : 'text-amber-400 bg-amber-400'}`} />
              {shop.label}
            </motion.div>

            <div className="hidden md:flex flex-col items-end gap-3">
              <motion.div
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.7, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="float-slow theme-always-dark inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-black/55 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-md">
                  <Star className="h-4 w-4 fill-[#FCE500] text-[#FCE500]" />
                  <span className="tabular-nums">4.9</span>
                  <span className="text-zinc-300 font-medium">· 150+ Google reviews</span>
                </div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.9, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="float-slower theme-always-dark inline-flex items-center gap-2 rounded-2xl border border-[#FCE500]/60 bg-black/60 px-4 py-2.5 text-xs font-bold text-[#FCE500] backdrop-blur-md">
                  <CreditCard className="h-4 w-4" />
                  $0 Down · 90 Days Deferral
                </div>
              </motion.div>
              <motion.button
                type="button"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 1.1, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => scrollToId('rim-studio')}
                className="pointer-events-auto theme-always-dark inline-flex items-center gap-2 rounded-2xl border border-white/25 bg-black/55 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:border-[#FCE500]/70 hover:text-[#FCE500] cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-[#FCE500]" />
                Try the 3D Rim Studio
              </motion.button>
            </div>
          </div>
        </div>

        <div className="relative w-full max-w-[1240px] mx-auto px-4 sm:px-6 pb-4 sm:pb-6 pt-72">
          <div className="relative">
            <RollingTire />
            <motion.div
              initial={{ opacity: 0, y: 44 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="hero-glass-dock rounded-2xl px-5 py-4 sm:px-6 sm:py-4"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.35, duration: 0.6 }}
                    className="text-[11px] font-mono text-zinc-200 flex items-center gap-2 flex-wrap"
                  >
                    <span className="text-[#FFB800] font-semibold">Best in Time, Best in Price</span>
                    <span aria-hidden="true">·</span>
                    <span>{siteSettings.address}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{siteSettings.phone}</span>
                  </motion.div>
                  <h1 className="text-lg sm:text-xl lg:text-2xl font-semibold text-white tracking-tight leading-snug">
                    <SplitWords text="Oshawa’s Complete Tire, Custom Rim &" delay={0.3} />{' '}
                    <SplitWords
                      text="Auto Service Center"
                      delay={0.3 + 6 * 0.07}
                      className="font-bold"
                      wordClassName="text-shimmer"
                    />
                  </h1>
                </div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.75, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-wrap items-center gap-2 shrink-0"
                >
                  <MagneticButton>
                    <button
                      type="button"
                      onClick={() => onNavigate('booking')}
                      className="px-4 py-2.5 bg-[#FFB800] hover:bg-[#E5A400] text-black text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2 transition-all whitespace-nowrap cursor-pointer"
                    >
                      <CalendarCheck className="w-4 h-4" />
                      Book Service
                    </button>
                  </MagneticButton>
                  <MagneticButton strength={0.22}>
                    <button
                      type="button"
                      onClick={() => onNavigate('inventory')}
                      className="group px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs sm:text-sm font-medium rounded-xl inline-flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer"
                    >
                      Shop Tires & Rims
                      <ArrowRight className="w-4 h-4 text-[#FFB800] transition-transform duration-300 group-hover:translate-x-1" />
                    </button>
                  </MagneticButton>
                  <button
                    type="button"
                    onClick={() => onNavigate('fitment')}
                    className="px-3 py-2.5 text-zinc-200 hover:text-[#FFB800] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5 text-[#FFB800]" />
                    VIN Fitment
                  </button>
                </motion.div>
              </div>
            </motion.div>
          </div>

          {/* Subtle Animated Scroll Cue */}
          <div className="flex justify-center pt-2.5">
            <motion.button
              type="button"
              onClick={scrollToServices}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, y: [0, 5, 0] }}
              transition={{
                opacity: { delay: 1.4, duration: 0.6 },
                y: { duration: 2.2, repeat: Infinity, ease: 'easeInOut', delay: 1.4 },
              }}
              className="theme-always-dark inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-[11px] font-medium text-white/90 hover:text-[#FCE500] transition-colors cursor-pointer"
            >
              <span>Explore Oshawa Services</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        </div>
      </section>

      {/* BELOW-THE-FOLD TRANSPARENT GLASS FLOW OVER LIVE STOREFRONT BACKGROUND */}
      <div className="site-content-veil pt-12 pb-20 space-y-16">
        {/* Compact Oshawa Trust & Highlights Strip */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-[1240px] mx-auto px-4 sm:px-6"
        >
          <div className="bg-[#131518] border border-white/10 rounded-2xl p-5 sm:p-6 grid grid-cols-2 lg:grid-cols-4 gap-5">
            <div>
              <div className="text-base sm:text-lg font-semibold text-[#FFB800] tabular-nums">
                <CountUp to={4.9} decimals={1} /> / 5 Stars
              </div>
              <div className="text-xs text-zinc-400">150+ verified Oshawa Google reviews</div>
            </div>
            <div>
              <div className="text-base sm:text-lg font-semibold text-white tabular-nums">
                $0 Down · <CountUp to={90} duration={1.4} /> Days
              </div>
              <div className="text-xs text-zinc-400">No payments for 90 days · 3-min approval</div>
            </div>
            <div>
              <div className="text-base sm:text-lg font-semibold text-white tabular-nums">
                <CountUp to={9} duration={1.1} /> Core Services
              </div>
              <div className="text-xs text-zinc-400">Tires, rims, brakes, alignments & rust shield</div>
            </div>
            <div>
              <div className="text-base sm:text-lg font-semibold text-white tabular-nums">
                Mon–Sat · 8:30–6
              </div>
              <div className="text-xs text-zinc-400">312 Bloor Street West, Oshawa</div>
            </div>
          </div>
        </motion.div>

      {/* 2. COMPLETE MASTERS TIRE SERVICES (INTERACTIVE 3D FLIP CARDS) */}
      <motion.section
        id="oshawa-services"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-8 scroll-mt-24"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-mono text-[#FFB800] mb-2">
              Complete Tire, Wheel & Mechanical Services
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
              Everything Your Vehicle Needs Under One Roof
            </h2>
          </div>

          <SlidingTabs<ServiceFilter>
            className="inline-flex flex-wrap items-center gap-1 p-1.5 bg-[#131518] border border-white/10 rounded-xl self-start lg:self-end shrink-0"
            value={serviceFilter}
            onChange={setServiceFilter}
            items={[
              ['all', 'All (9)'],
              ['tires', 'Tires & Packages'],
              ['mechanical', 'Brakes, Align & Rust'],
              ['specialty', 'Lifts & TPMS'],
            ]}
          />
        </div>

        {/* Visual Story Banners + Structured Service Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="group card-shine theme-always-dark relative rounded-2xl overflow-hidden border border-white/10 min-h-[240px] transition-all duration-500 hover:-translate-y-1 hover:border-[#FCE500]/50 hover:shadow-[0_24px_50px_-20px_rgba(0,0,0,0.7)]">
            <img
              src={ASSET_IMAGES.winterPkg}
              alt="Winter tire and custom alloy rim package at Masters Tire Oshawa"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#FFB800]">Winter & Summer Packages</div>
                <div className="text-lg font-bold text-white mt-1">
                  New Rims, New Tires & Inspected Used Winter Sets
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="px-3.5 py-2 bg-[#FFB800] hover:bg-[#E5A400] text-black text-xs font-bold rounded-lg whitespace-nowrap shrink-0"
              >
                View Stock
              </button>
            </div>
          </div>

          <div className="group card-shine theme-always-dark relative rounded-2xl overflow-hidden border border-white/10 min-h-[240px] transition-all duration-500 hover:-translate-y-1 hover:border-[#FCE500]/50 hover:shadow-[0_24px_50px_-20px_rgba(0,0,0,0.7)]">
            <img
              src={ASSET_IMAGES.brakesRust}
              alt="Brake rotor, caliper repair, alignment, and undercar rust proofing"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#FFB800]">Chassis, Brakes & Ontario Salt Shield</div>
                <div className="text-lg font-bold text-white mt-1">
                  Brakes, Wheel Alignments, Suspension & Rust Proofing
                </div>
              </div>
              <button
                type="button"
                onClick={() => onBookService('Undercar Rust Proofing')}
                className="px-3.5 py-2 bg-white hover:bg-zinc-200 text-black text-xs font-bold rounded-lg whitespace-nowrap shrink-0"
              >
                Book Bay
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredServices.map((service, idx) => {
            const isFlipped = Boolean(flippedCards[service.id]);
            return (
              <motion.div
                key={service.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{
                  duration: 0.32,
                  delay: Math.min(idx * 0.04, 0.2),
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="flip-card-scene h-[360px]"
              >
                <div className={`flip-card-inner ${isFlipped ? 'is-flipped' : ''}`}>
                  {/* FRONT FACE: Service Photo + Category + Title + Read More Flip Trigger */}
                  <div
                    onClick={() => toggleFlipCard(service.id)}
                    className={`flip-card-face card-shine theme-always-dark group rounded-2xl overflow-hidden border border-white/15 bg-black shadow-lg flex flex-col justify-between cursor-pointer ${
                      isFlipped ? 'pointer-events-none' : 'pointer-events-auto'
                    }`}
                  >
                    <img
                      src={service.imageUrl}
                      alt={service.name}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/25"
                    />

                    {/* Top Category Strip */}
                    <div className="relative z-10 p-4 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-md border border-white/15 text-[11px] text-zinc-200">
                        <span className="font-mono text-[#FCE500] font-semibold">
                          {service.index}.
                        </span>
                        <span className="font-medium">{service.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums text-zinc-300">{service.duration}</span>
                      </span>
                    </div>

                    {/* Bottom Title + Read More & Book Actions */}
                    <div className="relative z-10 p-5 space-y-4">
                      <h3 className="text-lg font-bold text-white leading-snug">
                        {service.name}
                      </h3>

                      <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-2">
                        <div className="text-sm font-bold text-white tabular-nums">
                          From {service.priceFrom}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFlipCard(service.id);
                            }}
                            aria-expanded={isFlipped}
                            className="px-3 py-2 bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Read More
                            <ArrowRight className="w-3.5 h-3.5 text-[#FCE500]" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onBookService(service.name);
                            }}
                            className="px-3 py-2 bg-[#FCE500] hover:bg-[#E6D000] text-black text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Book Now
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* BACK FACE: Click anywhere on card (or Photo button) to flip back to image */}
                  <div
                    onClick={() => toggleFlipCard(service.id)}
                    className={`flip-card-face flip-card-back bg-[#131518] border border-[#FFB800]/45 rounded-2xl p-5 flex flex-col justify-between shadow-lg cursor-pointer ${
                      isFlipped ? 'pointer-events-auto' : 'pointer-events-none'
                    }`}
                  >
                    <div className="space-y-3 overflow-y-auto pr-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs text-zinc-400 flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[#FFB800] font-semibold">
                            {service.index}.
                          </span>
                          <span className="truncate">{service.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums shrink-0">{service.duration}</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFlipCard(service.id);
                          }}
                          aria-label={`Flip back to photo for ${service.name}`}
                          className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-semibold text-zinc-200 inline-flex items-center gap-1 transition-colors shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3 text-[#FFB800]" />
                          Photo
                        </button>
                      </div>

                      <h3 className="text-base font-bold text-white leading-snug">
                        {service.name}
                      </h3>

                      <p className="text-xs text-zinc-300 leading-relaxed">{service.summary}</p>

                      <ul className="pt-1 space-y-1.5 text-xs text-zinc-200">
                        {service.includes.map((line) => (
                          <li key={line} className="flex items-start gap-2">
                            <span className="text-[#FFB800] mt-0.5 font-bold">•</span>
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                      <div className="text-sm font-bold text-white tabular-nums">
                        From {service.priceFrom}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onBookService(service.name);
                        }}
                        className="px-3.5 py-2 bg-[#FFB800] hover:bg-[#E5A400] text-black text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Book Now
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.section>

      {/* 3. $0 DOWN FINANCING & 90-DAY DEFERRAL (SIGNATURE MASTERS TIRE OFFER) */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-[1240px] mx-auto px-4 sm:px-6"
      >
        <div className="glow-border bg-[#131518] border border-[#FFB800]/30 rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="text-xs font-mono text-[#FFB800] flex items-center gap-2">
              <CreditCard className="w-4 h-4" />
              <span>Masters Tire Flexible Wheel & Tire Financing</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight text-balance">
              $0 Down. No Payments for 90 Days. Approved in Under 3 Minutes.
            </h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Upgrade your winter package, custom rims, lift kit, or brake & suspension repair today without straining your budget. Our specialized vehicle package financing pays off your exact setup directly — no revolving credit card traps.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {FINANCING_REQUIREMENTS.map((req) => (
                <div key={req} className="flex items-center gap-2 text-xs text-zinc-200">
                  <CheckCircle2 className="w-4 h-4 text-[#FFB800] shrink-0" />
                  <span>{req}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Financing Payment Estimator */}
          <div className="lg:col-span-5 bg-[#0A0B0D] border border-white/10 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-400">Package / Repair Total</span>
              <span className="text-xl font-extrabold text-white tabular-nums">
                $<AnimatedNumber value={financeAmount} /> CAD
              </span>
            </div>

            <input
              type="range"
              min={500}
              max={4500}
              step={100}
              value={financeAmount}
              onChange={(e) => setFinanceAmount(Number(e.target.value))}
              style={{ ['--fill' as string]: `${((financeAmount - 500) / 4000) * 100}%` }}
              className="w-full accent-[#FFB800]"
            />

            <SlidingTabs<'12' | '24' | '36'>
              className="flex gap-1 p-1 bg-white/6 rounded-xl"
              buttonClassName="flex-1 py-2 text-xs tabular-nums"
              value={String(financeTermMonths) as '12' | '24' | '36'}
              onChange={(v) => setFinanceTermMonths(Number(v) as 12 | 24 | 36)}
              items={[
                ['12', '12 Months'],
                ['24', '24 Months'],
                ['36', '36 Months'],
              ]}
            />

            <div className="pt-4 border-t border-white/10 grid grid-cols-2 gap-4">
              <div>
                <div className="text-[11px] text-zinc-400">Est. Bi-Weekly</div>
                <div className="text-2xl font-extrabold text-[#FFB800] tabular-nums">
                  ~$<AnimatedNumber value={estBiWeekly} />
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Est. Monthly</div>
                <div className="text-2xl font-extrabold text-white tabular-nums">
                  ~$<AnimatedNumber value={estMonthly} />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onBookService(
                  'Winter & Summer Tire + Rim Packages',
                  `Interested in $0 Down / 90-Day Financing estimate (~$${financeAmount.toLocaleString()} over ${financeTermMonths} months).`,
                )
              }
              className="w-full py-3 px-4 bg-[#FFB800] hover:bg-[#E5A400] text-black text-xs font-bold rounded-xl transition-colors"
            >
              Book & Apply for $0 Down Financing
            </button>
          </div>
        </div>
      </motion.section>

      {/* 4. FEATURED OSHAWA STOCK + TIRE & RIM BRANDS */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-10"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#FFB800] mb-2">
              In Stock at 312 Bloor Street West, Oshawa
            </p>
            <h2 className="text-3xl font-bold text-white tracking-tight">
              Featured Rims, Tires & Packages
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="text-sm font-semibold text-[#FFB800] hover:text-yellow-300 inline-flex items-center gap-1.5 transition-colors self-start sm:self-auto"
          >
            View All {inventory.length} Sets in Stock <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {showcaseItems.map((item, i) => (
            <Reveal key={item.id} delay={i * 0.1} className="h-full">
              <TiltCard className="h-full rounded-2xl">
                <div className="group h-full bg-[#131518] border border-white/10 rounded-2xl overflow-hidden flex flex-col transition-colors duration-300 hover:border-[#FFB800]/50">
                  <div className="card-shine theme-always-dark relative aspect-[4/3] bg-[#181B20] overflow-hidden">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-110"
                    />
                    <span className="absolute left-3 top-3 rounded-full border border-white/20 bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                      {item.condition} · {item.season}
                    </span>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <div className="text-xs text-zinc-400">
                        {item.brand} · {item.season} · {item.boltPattern}
                      </div>
                      <h3 className="text-base font-semibold text-white mt-1">{item.title}</h3>
                      <div className="text-xs font-mono text-zinc-400 mt-1.5">{item.size}</div>
                    </div>
                    <div className="pt-3 border-t border-white/8 flex items-center justify-between">
                      <span className="text-lg font-bold text-white tabular-nums">
                        ${item.price.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => onBookItem(item)}
                        className="px-4 py-2 bg-[#FFB800] hover:bg-[#E5A400] text-xs font-bold text-black rounded-lg transition-colors cursor-pointer"
                      >
                        Reserve & Book
                      </button>
                    </div>
                  </div>
                </div>
              </TiltCard>
            </Reveal>
          ))}
        </div>

        {/* Major Tire & Rim Brands — endless marquee (hover to pause) */}
        <div className="bg-[#131518] border border-white/10 rounded-2xl p-6 space-y-6 overflow-hidden">
          <div>
            <h3 className="text-xs font-mono text-[#FFB800] mb-3">Major Tire Manufacturers We Carry</h3>
            <Marquee items={TIRE_BRANDS} duration={40} />
          </div>
          <div>
            <h3 className="text-xs font-mono text-[#FFB800] mb-3">Custom Alloy & Steel Wheel Brands</h3>
            <Marquee items={RIM_BRANDS} reverse duration={46} />
            <p className="text-xs text-zinc-400 mt-3">
              All new tires carry full manufacturer treadwear & workmanship warranties.
            </p>
          </div>
        </div>
      </motion.section>

      {/* 4b. INTERACTIVE 3D RIM STUDIO */}
      <motion.section
        id="rim-studio"
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-8 scroll-mt-24"
      >
        <div>
          <p className="text-xs font-mono text-[#FFB800] mb-2 flex items-center gap-2">
            <Sparkles className="w-4 h-4" /> Play With It
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
            Spin, Style & Preview Your Next Set of Rims
          </h2>
        </div>
        <RimStudio onNavigate={onNavigate} onBookService={onBookService} />
      </motion.section>

      {/* 4c. PIT STOP CHALLENGE MINI-GAME */}
      <motion.section
        id="pit-stop"
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-[1240px] mx-auto px-4 sm:px-6 scroll-mt-24"
      >
        <PitStopGame onBookService={onBookService} />
      </motion.section>

      {/* 5. OSHAWA REVIEWS + TREAD CHECK + OSHAWA BRANCH SPOTLIGHT */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-10"
      >
        {/* Verified Oshawa Customer Reviews */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-mono text-[#FFB800] mb-1">
                4.9 Stars Across 150+ Google Reviews
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                Trusted by Oshawa & Durham Region Drivers
              </h2>
            </div>
            <div className="flex items-center gap-1 text-[#FFB800]">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-[#FFB800]" />
              ))}
              <span className="text-xs text-zinc-300 ml-1.5 font-mono">4.9 / 5.0</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {OSHAWA_REVIEWS.map((rev, i) => (
              <Reveal key={rev.name} delay={i * 0.12} className="h-full">
                <TiltCard className="h-full rounded-2xl" max={5}>
                  <div className="relative h-full bg-[#131518] border border-white/10 rounded-2xl p-5 flex flex-col justify-between space-y-4 overflow-hidden transition-colors duration-300 hover:border-[#FFB800]/45">
                    <Quote
                      aria-hidden="true"
                      className="absolute -right-2 -top-2 h-20 w-20 rotate-6 text-[#FFB800] opacity-[0.09]"
                    />
                    <div className="flex items-center gap-0.5 text-[#FFB800]">
                      {Array.from({ length: 5 }).map((_, k) => (
                        <motion.span
                          key={k}
                          initial={{ opacity: 0, scale: 0, rotate: -40 }}
                          whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
                          viewport={{ once: true }}
                          transition={{ delay: 0.3 + i * 0.12 + k * 0.07, type: 'spring', stiffness: 300, damping: 14 }}
                          className="inline-flex"
                        >
                          <Star className="w-3.5 h-3.5 fill-[#FFB800]" />
                        </motion.span>
                      ))}
                    </div>
                    <p className="relative text-xs sm:text-sm text-zinc-300 leading-relaxed">
                      “{rev.quote}”
                    </p>
                    <div className="pt-3 border-t border-white/8">
                      <div className="text-sm font-bold text-white">{rev.name}</div>
                      <div className="text-xs text-zinc-400">{rev.vehicle}</div>
                    </div>
                  </div>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>

        {/* Tread Safety Check + Oshawa Shop Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#131518] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <p className="text-xs font-mono text-[#FFB800] mb-1">
                  Interactive Safety Tool
                </p>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Gauge className="w-5 h-5 text-[#FFB800]" />
                  Ontario Tread Depth & Readiness Check
                </h3>
              </div>
              <SlidingTabs<'winter' | 'all-season'>
                className="inline-flex p-1 bg-[#0A0B0D] border border-white/10 rounded-lg"
                buttonClassName="px-3 py-1 text-xs rounded-md"
                value={driveSeason}
                onChange={setDriveSeason}
                items={[
                  ['winter', 'Winter Tires'],
                  ['all-season', 'All-Season'],
                ]}
              />
            </div>

            <TreadGauge
              value={tread32}
              tone={tread32 <= 3 ? 'red' : tread32 <= 5 && driveSeason === 'winter' ? 'amber' : 'green'}
            />

            <div className="space-y-2">
              <div className="flex justify-between text-xs text-zinc-400">
                <span>Current Remaining Tread Depth</span>
                <span className="font-mono text-white font-semibold tabular-nums">
                  {tread32}/32" ({Math.round((tread32 / 10) * 100)}%)
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={10}
                step={1}
                value={tread32}
                onChange={(e) => setTread32(Number(e.target.value))}
                style={{ ['--fill' as string]: `${((tread32 - 2) / 8) * 100}%` }}
                className="w-full accent-[#FFB800]"
              />
              <div className="flex justify-between text-[11px] font-mono text-zinc-500">
                <span>2/32" Legal Limit</span>
                <span>5/32" Snow Minimum</span>
                <span>10/32" Brand New</span>
              </div>
            </div>

            <div key={treadAdvice.status} className="fade-in-up p-4 rounded-xl bg-[#0A0B0D] border border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className={`text-sm font-semibold ${treadAdvice.tone}`}>
                  {treadAdvice.status}
                </div>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                  {treadAdvice.detail}
                </p>
              </div>
              <button
                type="button"
                onClick={treadAdvice.action}
                className="px-4 py-2 bg-[#FFB800] hover:bg-[#E5A400] text-black text-xs font-bold rounded-lg whitespace-nowrap shrink-0"
              >
                {treadAdvice.ctaLabel}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#131518] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-mono text-[#FFB800]">Visit Masters Tire Oshawa</p>
              <h3 className="text-2xl font-bold text-white">312 Bloor Street West</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Conveniently located just off Highway 401 in Oshawa. Walk-in flat repairs welcome, or book ahead for guaranteed lift availability and fast bay turnaround.
              </p>
              <div className="pt-2 space-y-2 text-xs text-zinc-300">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#FFB800]" />
                  <span>{siteSettings.address}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#FFB800]" />
                  <a href="tel:+13657998629" className="hover:text-[#FFB800] tabular-nums font-semibold">
                    {siteSettings.phone}
                  </a>
                </div>
                <div className="text-zinc-400 pl-6">{siteSettings.hours}</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('booking')}
                className="flex-1 py-2.5 px-4 bg-[#FFB800] hover:bg-[#E5A400] text-black text-xs font-bold rounded-xl transition-colors whitespace-nowrap"
              >
                Schedule Bay Online
              </button>
              <a
                href="https://www.google.com/maps/search/?api=1&query=312+Bloor+Street+West+Oshawa+ON+L1J+1R2"
                target="_blank"
                rel="noreferrer"
                className="py-2.5 px-4 bg-white/8 hover:bg-white/15 text-zinc-200 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
              >
                Get Directions
              </a>
            </div>
          </div>
        </div>

        {/* Exclusive Masters Tire Oshawa Branch & Service Center Spotlight */}
        <div className="bg-[#131518] border border-[#FFB800]/40 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-white/10">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <span className="masters-logo-plate inline-flex items-center self-start">
                <img
                  src={ASSET_IMAGES.brandLogo}
                  alt="Masters Tire — Best in Time, Best in Price"
                  className="h-14 sm:h-16 w-auto object-contain"
                />
              </span>
              <div>
                <p className="text-xs font-mono text-[#FFB800] font-semibold uppercase tracking-wider">
                  Official Oshawa Branch & Service Center
                </p>
                <h3 className="text-xl font-bold text-white mt-0.5">
                  Masters Tire Oshawa — Best in Time, Best in Price
                </h3>
              </div>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <a
                href="tel:+13657998629"
                className="px-4 py-2.5 bg-white/8 hover:bg-white/15 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors tabular-nums whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5 text-[#FFB800]" />
                {siteSettings.phone}
              </a>
              <button
                type="button"
                onClick={() => onNavigate('booking')}
                className="px-4 py-2.5 bg-[#FFB800] hover:bg-[#E5A400] text-black text-xs font-bold rounded-xl transition-colors whitespace-nowrap"
              >
                Book Oshawa Service Bay
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {OSHAWA_BRANCH_HIGHLIGHTS.map((item) => (
              <div
                key={item.title}
                className="p-4 rounded-xl bg-[#0A0B0D] border border-white/10 space-y-1"
              >
                <div className="text-xs font-mono font-semibold text-[#FFB800]">
                  {item.title}
                </div>
                <div className="text-xs text-zinc-300 leading-relaxed">{item.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </motion.section>
      </div>
    </div>
  );
}
