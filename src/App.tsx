import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { ArrowUp, Menu, Moon, Phone, Sparkles, Sun, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  auth,
  db,
  handleFirestoreError,
  isBootstrapAdminEmail,
  OperationType,
  signInWithGoogleWorkspace,
  signOutUser,
} from './firebase';
import { ASSET_IMAGES, DEFAULT_INVENTORY, STORE_INFO } from './data/seedData';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeShowcase } from './components/HomeShowcase';
import { VehicleFitmentFinder } from './components/VehicleFitmentFinder';
import { InventoryCatalog } from './components/InventoryCatalog';
import { BookingSystem } from './components/BookingSystem';
import { AdminCms } from './components/AdminCms';
import { AmbientBackground } from './components/fx/AmbientBackground';
import { ClickRipple } from './components/fx/ClickRipple';
import { CursorGlow } from './components/fx/CursorGlow';
import { PageCurtain } from './components/fx/PageCurtain';
import { ScrollProgress } from './components/fx/ScrollProgress';
import type {
  ActiveTab,
  InventoryItem,
  ServiceBooking,
  SiteSettings,
  VehicleFitmentResult,
} from './types';

function MastersTireApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = window.localStorage.getItem('masters_tire_michelin_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage access restrictions
    }
    return 'light';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem('masters_tire_michelin_theme', theme);
    } catch {
      // Ignore storage write restrictions
    }
  }, [theme]);

  const prefersReducedMotion = useReducedMotion();

  // Circular "reveal" theme switch (View Transitions API) with graceful fallback
  const toggleTheme = (event?: React.MouseEvent<HTMLElement>) => {
    const next = theme === 'dark' ? 'light' : 'dark';
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };
    if (!doc.startViewTransition || prefersReducedMotion) {
      setTheme(next);
      return;
    }
    const rect = event?.currentTarget.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 80;
    const y = rect ? rect.top + rect.height / 2 : 40;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const transition = doc.startViewTransition(() => {
      document.documentElement.dataset.theme = next;
      flushSync(() => setTheme(next));
    });
    transition.ready
      .then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 750, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
        );
      })
      .catch(() => undefined);
  };

  // Visual-effects toggle (particles + cursor glow) — remembers choice, respects reduced-motion
  const [fxEnabled, setFxEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('masters_tire_fx');
      if (saved === 'on') return true;
      if (saved === 'off') return false;
    } catch {
      // storage unavailable
    }
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const toggleFx = () => {
    setFxEnabled((v) => {
      try {
        window.localStorage.setItem('masters_tire_fx', v ? 'off' : 'on');
      } catch {
        // ignore
      }
      return !v;
    });
  };

  // Header depth + back-to-top visibility
  const [scrolled, setScrolled] = useState(false);
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
      setShowTop(window.scrollY > 700);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Page curtain transition between tabs
  const [curtainKey, setCurtainKey] = useState(0);
  const [curtainLabel, setCurtainLabel] = useState('Masters Tire');
  const scrollTimer = useRef<number | undefined>(undefined);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [inventory, setInventory] = useState<InventoryItem[]>(DEFAULT_INVENTORY);
  const [hasCloudInventory, setHasCloudInventory] = useState(false);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(STORE_INFO);
  const [bookings, setBookings] = useState<ServiceBooking[]>([]);

  const [bookingPrefill, setBookingPrefill] = useState<{
    serviceType?: string;
    vehicleInfo?: string;
    vin?: string;
    tireSize?: string;
    notes?: string;
  }>({});

  useEffect(() => {
    return onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser && nextUser.emailVerified) {
        if (isBootstrapAdminEmail(nextUser.email)) {
          setIsAdmin(true);
        } else {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
            setIsAdmin(adminSnap.exists());
          } catch {
            setIsAdmin(false);
          }
        }
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
  }, []);

  const loadPublicCatalog = useCallback(async () => {
    try {
      const invQuery = query(collection(db, 'inventory'), where('price', '>=', 0), limit(60));
      const snap = await getDocs(invQuery);
      if (!snap.empty) {
        const docs = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<InventoryItem, 'id'>),
        }));
        setInventory(docs);
        setHasCloudInventory(true);
      } else {
        setInventory(DEFAULT_INVENTORY);
        setHasCloudInventory(false);
      }
    } catch (err) {
      console.warn('Public inventory load notice:', err);
    }

    try {
      const settingsSnap = await getDoc(doc(db, 'siteSettings', 'oshawa'));
      if (settingsSnap.exists()) {
        const d = settingsSnap.data() as Partial<SiteSettings>;
        setSiteSettings({
          promoHeadline: d.promoHeadline || STORE_INFO.promoHeadline,
          phone: d.phone || STORE_INFO.phone,
          email: d.email || STORE_INFO.email,
          address: d.address || STORE_INFO.address,
          hours: d.hours || STORE_INFO.hours,
        });
      }
    } catch {
      // Keep default Oshawa store details
    }
  }, []);

  const loadBookings = useCallback(async () => {
    if (!authReady || !user || !user.emailVerified) {
      setBookings([]);
      return;
    }
    try {
      const q = isAdmin
        ? query(collection(db, 'bookings'), orderBy('createdAt', 'desc'), limit(100))
        : query(
            collection(db, 'bookings'),
            where('customerId', '==', user.uid),
            limit(50),
          );
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ServiceBooking, 'id'>),
      }));
      setBookings(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'bookings');
    }
  }, [authReady, user, isAdmin]);

  useEffect(() => {
    void loadPublicCatalog();
  }, [loadPublicCatalog]);

  useEffect(() => {
    if (authReady && user) {
      void loadBookings();
    } else if (authReady) {
      setBookings([]);
    }
  }, [authReady, user, isAdmin, loadBookings]);

  const handleSignInGoogle = async () => {
    await signInWithGoogleWorkspace();
  };

  const handleSignOut = async () => {
    await signOutUser();
    setBookings([]);
  };

  const TAB_LABELS: Record<ActiveTab, string> = {
    home: 'Masters Tire',
    inventory: 'Inventory',
    fitment: 'VIN Fitment',
    booking: 'Book Service',
    admin: 'Admin',
  };

  const navigateTo = (tab: ActiveTab) => {
    setMobileMenuOpen(false);
    window.clearTimeout(scrollTimer.current);
    if (tab === activeTab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (prefersReducedMotion) {
      setActiveTab(tab);
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    setCurtainLabel(TAB_LABELS[tab] ?? 'Masters Tire');
    setCurtainKey((k) => k + 1);
    setActiveTab(tab);
    // jump to top while the curtain fully covers the screen
    scrollTimer.current = window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'auto' }), 330);
  };

  const handleBookWithFitment = (fitment: VehicleFitmentResult, vin?: string) => {
    setBookingPrefill({
      serviceType: 'Winter & Summer Tire + Rim Packages',
      vehicleInfo: fitment.vehicleTitle,
      vin: vin || '',
      tireSize: `${fitment.oemTireSize} (Winter: ${fitment.winterTireSize})`,
      notes: `Bolt Pattern: ${fitment.boltPattern}, Center Bore: ${fitment.centerBore}`,
    });
    navigateTo('booking');
  };

  const handleBookItem = (item: InventoryItem) => {
    setBookingPrefill({
      serviceType:
        item.category === 'new-rims'
          ? 'New Rims Installation & Balance'
          : item.category === 'used-tires' || item.category === 'used-winter'
          ? 'Used Tires / Used Winter Tires Install'
          : 'Winter & Summer Tire + Rim Packages',
      tireSize: item.size,
      notes: `Interested in in-stock item: ${item.title} ($${item.price.toLocaleString()}) · PCD ${item.boltPattern}`,
    });
    navigateTo('booking');
  };

  const navLinks: Array<{ id: ActiveTab; label: string }> = [
    { id: 'home', label: 'Services' },
    { id: 'inventory', label: 'Inventory' },
    { id: 'fitment', label: 'VIN Fitment' },
    { id: 'admin', label: 'Admin CMS' },
  ];

  return (
    <div className="relative min-h-screen text-[#F4F5F7] flex flex-col">
      <ScrollProgress />
      <ClickRipple />
      {fxEnabled && <CursorGlow />}
      <PageCurtain triggerKey={curtainKey} label={curtainLabel} />

      {/* Complete-Website Fixed Storefront Background — Ken Burns + parallax + particles */}
      <AmbientBackground src={ASSET_IMAGES.heroBay} theme={theme} particles={fxEnabled} />

      {/* Strict 3-Zone Top Navigation Bar Contract — Michelin Blue & Yellow Ribbon */}
      <header
        className={`sticky top-0 z-40 bg-[#0A0B0D]/95 border-b border-white/10 transition-shadow duration-300 ${
          scrolled ? 'header-scrolled' : ''
        }`}
      >
        <div className="h-1 w-full header-accent-ribbon" />
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 h-20 sm:h-[84px] flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: Enlarged Official Masters Tire Logo + Oshawa Branch Indicator */}
          <motion.button
            type="button"
            onClick={() => navigateTo('home')}
            whileTap={{ scale: 0.96 }}
            animate={{ scale: scrolled ? 0.9 : 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            style={{ originX: 0 }}
            className="logo-hover flex items-center gap-3.5 whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Masters Tire Oshawa Home"
          >
            <span className="masters-logo-plate inline-flex items-center">
              <img
                src={ASSET_IMAGES.brandLogo}
                alt="Masters Tire — Best in Time, Best in Price"
                className="h-10 min-[400px]:h-12 sm:h-16 w-auto object-contain"
              />
            </span>
            <span className="hidden lg:inline-block text-xs font-mono font-bold uppercase tracking-widest text-[#FFB800] border-l border-white/15 pl-3.5">
              Oshawa Branch
            </span>
          </motion.button>

          {/* Zone 2: 4 Clean Single-Line Nav Links with a gliding underline */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-zinc-400">
            {navLinks.map((link) => {
              const active = activeTab === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => navigateTo(link.id)}
                  className={`relative whitespace-nowrap shrink-0 py-1 cursor-pointer transition-all duration-200 hover:-translate-y-px ${
                    active ? 'text-white' : 'hover:text-white'
                  }`}
                >
                  {link.label}
                  {active && (
                    <motion.span
                      layoutId="nav-underline"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute left-0 right-0 -bottom-0.5 h-0.5 rounded-full bg-[#FFB800]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: FX + Theme Toggle + 1 Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <motion.button
              type="button"
              onClick={toggleFx}
              whileTap={{ scale: 0.85, rotate: -15 }}
              aria-pressed={fxEnabled}
              aria-label={fxEnabled ? 'Turn off visual effects' : 'Turn on visual effects'}
              title={fxEnabled ? 'Visual effects: on' : 'Visual effects: off'}
              className="hidden sm:inline-flex p-2 rounded-lg border border-white/12 bg-white/6 hover:bg-white/12 transition-colors cursor-pointer"
            >
              <Sparkles className={`w-4 h-4 transition-colors ${fxEnabled ? 'text-[#FFB800]' : 'text-zinc-500'}`} />
            </motion.button>
            <motion.button
              type="button"
              onClick={(e) => toggleTheme(e)}
              whileTap={{ scale: 0.85 }}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-2 rounded-lg border border-white/12 bg-white/6 hover:bg-white/12 text-zinc-200 transition-colors cursor-pointer overflow-hidden"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={theme}
                  initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: 90, opacity: 0, scale: 0.5 }}
                  transition={{ duration: 0.2 }}
                  className="block"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4 text-[#FFB800]" />
                  ) : (
                    <Moon className="w-4 h-4 text-zinc-900" />
                  )}
                </motion.span>
              </AnimatePresence>
            </motion.button>
            <button
              type="button"
              onClick={() => navigateTo('booking')}
              className="px-3 sm:px-4 py-2 bg-[#FFB800] hover:bg-[#E5A400] text-black text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Book Service
            </button>
            <button
              type="button"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 text-zinc-300 hover:text-white rounded-lg"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={mobileMenuOpen ? 'x' : 'menu'}
                  initial={{ rotate: -80, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: 80, opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="block"
                >
                  {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer — slides open with staggered links */}
        <AnimatePresence initial={false}>
          {mobileMenuOpen && (
            <motion.div
              key="drawer"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="md:hidden overflow-hidden bg-[#131518] border-t border-white/10"
            >
              <div className="px-4 py-3 space-y-1">
                <div className="px-3 pb-2 text-[11px] font-mono text-[#FFB800] uppercase tracking-wider">
                  Oshawa Service Center · 312 Bloor St W
                </div>
                {navLinks.map((link, i) => (
                  <motion.button
                    key={link.id}
                    type="button"
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.06 + i * 0.05, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    onClick={() => navigateTo(link.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold ${
                      activeTab === link.id ? 'bg-[#FFB800] text-black' : 'text-zinc-300 hover:bg-white/5'
                    }`}
                  >
                    {link.label}
                  </motion.button>
                ))}
                <motion.button
                  type="button"
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.06 + navLinks.length * 0.05, duration: 0.3 }}
                  onClick={toggleFx}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-zinc-300 hover:bg-white/5 inline-flex items-center gap-2"
                >
                  <Sparkles className={`w-4 h-4 ${fxEnabled ? 'text-[#FFB800]' : 'text-zinc-500'}`} />
                  Visual effects: {fxEnabled ? 'On' : 'Off'}
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main Content — page-swap transition (the curtain hides the cut) */}
      <main
        className={`relative z-10 flex-1 ${
          activeTab !== 'home' ? 'site-content-veil' : ''
        }`}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 28, scale: 0.992 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.996 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeTab === 'home' && (
              <HomeShowcase
                siteSettings={siteSettings}
                inventory={inventory}
                onNavigate={navigateTo}
                onBookService={(serviceName, extraNotes) => {
                  setBookingPrefill({
                    serviceType: serviceName,
                    notes: extraNotes || '',
                  });
                  navigateTo('booking');
                }}
                onBookItem={handleBookItem}
              />
            )}

            {activeTab === 'fitment' && (
              <VehicleFitmentFinder
                inventory={inventory}
                onApplyToBooking={handleBookWithFitment}
                onBookItem={handleBookItem}
              />
            )}

            {activeTab === 'inventory' && (
              <InventoryCatalog inventory={inventory} onBookItem={handleBookItem} />
            )}

            {activeTab === 'booking' && (
              <BookingSystem
                user={user}
                siteSettings={siteSettings}
                userBookings={bookings}
                prefill={bookingPrefill}
                onSignInGoogle={handleSignInGoogle}
                onBookingCreated={() => {
                  void loadBookings();
                }}
              />
            )}

            {activeTab === 'admin' && (
              <AdminCms
                user={user}
                isAdmin={isAdmin}
                inventory={inventory}
                hasCloudInventory={hasCloudInventory}
                bookings={bookings}
                siteSettings={siteSettings}
                onSignInGoogle={handleSignInGoogle}
                onSignOut={handleSignOut}
                onRefreshData={async () => {
                  await Promise.all([loadPublicCatalog(), loadBookings()]);
                }}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Floating actions: back-to-top + pulsing one-tap call */}
      <div className="fixed bottom-5 right-4 sm:right-6 z-50 flex flex-col items-end gap-3">
        <AnimatePresence>
          {showTop && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.5, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.5, y: 14 }}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.88 }}
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Back to top"
              className="theme-always-dark grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-black/75 text-white backdrop-blur-md transition-colors hover:bg-[#FCE500] hover:text-black cursor-pointer"
            >
              <ArrowUp className="h-5 w-5" />
            </motion.button>
          )}
        </AnimatePresence>
        <motion.a
          href="tel:+13657998629"
          aria-label={`Call Masters Tire Oshawa ${siteSettings.phone}`}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 1.2 }}
          whileHover={{ scale: 1.1, rotate: -8 }}
          whileTap={{ scale: 0.9 }}
          style={{ backgroundColor: '#FCE500' }}
          className="pulse-ring theme-always-dark grid h-14 w-14 place-items-center rounded-full text-black shadow-[0_10px_30px_-6px_rgba(252,229,0,0.6)]"
        >
          <Phone className="h-6 w-6" />
        </motion.a>
      </div>

      {/* Translucent Black Oshawa Branch Footer */}
      <footer className="theme-always-dark relative z-10 bg-black/82 backdrop-blur-md">
        <div className="tread-strip" aria-hidden="true" />
        <div className="border-t-4 border-[#FCE500]">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8 text-xs text-zinc-300">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center bg-white px-3.5 py-1.5 rounded-xl shadow-md transition-transform duration-300 hover:-rotate-2 hover:scale-105">
                  <img
                    src={ASSET_IMAGES.brandLogo}
                    alt="Masters Tire — Best in Time, Best in Price"
                    className="h-14 sm:h-16 w-auto object-contain"
                  />
                </span>
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#FCE500]">
                  Oshawa Branch & Service Center
                </span>
              </div>
              <div className="text-white font-semibold">{siteSettings.address}</div>
              <div className="tabular-nums text-zinc-300">
                {siteSettings.phone} · {siteSettings.email} · {siteSettings.hours}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              {navLinks.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => navigateTo(link.id)}
                  className="text-zinc-200 hover:text-[#FCE500] hover:-translate-y-0.5 transition-all font-medium cursor-pointer"
                >
                  {link.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => navigateTo('booking')}
                className="px-4 py-2 bg-[#FCE500] hover:bg-[#E6D000] text-black font-bold rounded-lg transition-colors cursor-pointer"
              >
                Book Oshawa Bay
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MastersTireApp />
    </ErrorBoundary>
  );
}
