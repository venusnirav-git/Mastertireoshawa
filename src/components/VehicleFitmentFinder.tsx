import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ShieldCheck,
  ArrowRight,
  CalendarCheck,
  Car,
  Truck,
  Sparkles,
  X,
  ExternalLink,
} from 'lucide-react';
import { motion } from 'motion/react';
import { SlidingTabs } from './fx/SlidingTabs';
import type { InventoryItem, VehicleFitmentResult } from '../types';
import {
  AVAILABLE_YEARS,
  CANADIAN_VEHICLE_DATABASE,
  LATEST_MODEL_YEAR,
  SAMPLE_CANADIAN_VINS,
  TOP_10_CANADIAN_QUICK_SEARCH,
  findCanadianVehicleSpec,
  getMakesForYear,
  getModelsForYearAndMake,
  getTrimsForVehicleYear,
  type CanadianVehicleSpec,
} from '../data/canadianVehicles';

interface VehicleFitmentFinderProps {
  inventory: InventoryItem[];
  onApplyToBooking: (fitment: VehicleFitmentResult, vin?: string) => void;
  onBookItem: (item: InventoryItem) => void;
}

export function VehicleFitmentFinder({
  inventory,
  onApplyToBooking,
  onBookItem,
}: VehicleFitmentFinderProps) {
  const [mode, setMode] = useState<'ymm' | 'vin'>('ymm');
  const [vin, setVin] = useState('');
  const [year, setYear] = useState(String(LATEST_MODEL_YEAR));
  const [make, setMake] = useState('Honda');
  const [model, setModel] = useState('Civic');
  const [trim, setTrim] = useState('Sport Hybrid');

  // Custom vehicle fallback toggle (for vehicles outside the 2003–2027 Canadian catalog)
  const [customEntry, setCustomEntry] = useState(false);

  // Instant autocomplete search across all Canadian cars & trucks
  const [quickQuery, setQuickQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  // Extra trims discovered live via Deep Verify for a specific Year|Make|Model
  const [liveDiscoveredTrims, setLiveDiscoveredTrims] = useState<Record<string, string[]>>({});

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VehicleFitmentResult | null>(() =>
    findCanadianVehicleSpec(String(LATEST_MODEL_YEAR), 'Honda', 'Civic', 'Sport Hybrid'),
  );

  const yearNum = Number(year) || LATEST_MODEL_YEAR;

  const availableMakes = useMemo(() => getMakesForYear(yearNum), [yearNum]);
  const availableModels = useMemo(
    () => getModelsForYearAndMake(yearNum, make),
    [yearNum, make],
  );
  const currentSpec: CanadianVehicleSpec | undefined = useMemo(
    () =>
      availableModels.find((m) => m.model.toLowerCase() === model.toLowerCase()) ||
      CANADIAN_VEHICLE_DATABASE.find(
        (v) =>
          v.make.toLowerCase() === make.toLowerCase() &&
          v.model.toLowerCase() === model.toLowerCase(),
      ),
    [availableModels, make, model],
  );
  const availableTrims = useMemo(() => {
    const baseTrims = getTrimsForVehicleYear(currentSpec, yearNum);
    const key = `${yearNum}|${make.toLowerCase()}|${model.toLowerCase()}`;
    const discovered = liveDiscoveredTrims[key] ?? [];
    if (discovered.length === 0) return baseTrims;
    const merged = new Set<string>([...baseTrims, ...discovered]);
    return Array.from(merged);
  }, [currentSpec, yearNum, make, model, liveDiscoveredTrims]);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Auto-populate Canadian vehicle fitment instantly whenever Year / Make / Model / Trim changes
  useEffect(() => {
    if (mode !== 'ymm' || customEntry) return;
    const spec = findCanadianVehicleSpec(year, make, model, trim);
    if (spec) {
      setResult(spec);
      setError(null);
    }
  }, [mode, customEntry, year, make, model, trim]);

  // Live filtered Canadian vehicles for autocomplete search bar
  const searchSuggestions = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    const yearMatch = q.match(/\b(19\d{2}|20\d{2})\b/);
    const detectedYear = yearMatch ? Number(yearMatch[1]) : null;
    const textPart = q.replace(/\b(19\d{2}|20\d{2})\b/g, '').trim();

    return CANADIAN_VEHICLE_DATABASE.filter((v) => {
      const yearOk = detectedYear ? detectedYear >= v.yearStart && detectedYear <= v.yearEnd : true;
      if (!yearOk) return false;
      if (!textPart) return true;
      const haystack = `${v.make} ${v.model} ${v.category} ${v.trims.join(' ')} ${v.boltPattern}`.toLowerCase();
      const tokens = textPart.split(/\s+/).filter(Boolean);
      return tokens.every((t) => {
        if (t === 'f150') return haystack.includes('f-150');
        if (t === 'f250') return haystack.includes('f-250');
        if (t === 'f350') return haystack.includes('f-350');
        if (t === 'crv') return haystack.includes('cr-v');
        if (t === 'hrv') return haystack.includes('hr-v');
        if (t === 'cx5') return haystack.includes('cx-5');
        if (t === 'cx50') return haystack.includes('cx-50');
        if (t === 'cx70') return haystack.includes('cx-70');
        if (t === 'cx90') return haystack.includes('cx-90');
        if (t === 'chevy') return haystack.includes('chevrolet');
        if (t === 'vw') return haystack.includes('volkswagen');
        if (t === 'merc' || t === 'benz') return haystack.includes('mercedes');
        return haystack.includes(t);
      });
    })
      .slice(0, 10)
      .map((v) => {
        const sYear = detectedYear ? detectedYear : Math.min(LATEST_MODEL_YEAR, v.yearEnd);
        const yearTrims = getTrimsForVehicleYear(v, sYear);
        // If user typed part of a trim name (e.g. "xrt pro" or "calligraphy hybrid"), pre-select it
        const matchedTrim = textPart
          ? yearTrims.find((tr) => {
              const lowerTr = tr.toLowerCase();
              const remaining = textPart
                .replace(v.make.toLowerCase(), '')
                .replace(v.model.toLowerCase(), '')
                .trim();
              return remaining.length >= 2 && lowerTr.includes(remaining);
            })
          : undefined;
        return {
          spec: v,
          suggestedYear: String(sYear),
          suggestedTrim: matchedTrim || yearTrims[0] || '',
          trimCount: yearTrims.length,
        };
      });
  }, [quickQuery]);

  const handleYearChange = (nextYear: string) => {
    setYear(nextYear);
    const nextY = Number(nextYear) || LATEST_MODEL_YEAR;
    const makes = getMakesForYear(nextY);
    const nextMake = makes.includes(make) ? make : makes[0] || '';
    setMake(nextMake);
    const models = getModelsForYearAndMake(nextY, nextMake);
    const matchedModel = models.find((m) => m.model === model) || models[0];
    if (matchedModel) {
      setModel(matchedModel.model);
      const nextTrims = getTrimsForVehicleYear(matchedModel, nextY);
      setTrim(nextTrims.includes(trim) ? trim : nextTrims[0] || '');
    }
  };

  const handleMakeChange = (nextMake: string) => {
    setMake(nextMake);
    const models = getModelsForYearAndMake(yearNum, nextMake);
    const first = models[0];
    if (first) {
      setModel(first.model);
      const nextTrims = getTrimsForVehicleYear(first, yearNum);
      setTrim(nextTrims[0] || '');
    } else {
      setModel('');
      setTrim('');
    }
  };

  const handleModelChange = (nextModel: string) => {
    setModel(nextModel);
    const matched = availableModels.find((m) => m.model === nextModel);
    if (matched) {
      const nextTrims = getTrimsForVehicleYear(matched, yearNum);
      setTrim(nextTrims[0] || '');
    } else {
      setTrim('');
    }
  };

  const applyCatalogVehicle = (
    nextYear: string,
    nextMake: string,
    nextModel: string,
    nextTrim: string,
  ) => {
    setMode('ymm');
    setCustomEntry(false);
    setYear(nextYear);
    setMake(nextMake);
    setModel(nextModel);
    setTrim(nextTrim);
    setQuickQuery(`${nextYear} ${nextMake} ${nextModel}`);
    setShowSuggestions(false);
    const spec = findCanadianVehicleSpec(nextYear, nextMake, nextModel, nextTrim);
    if (spec) {
      setResult(spec);
      setError(null);
    }
  };

  const runServerLookup = async (payload: {
    mode: 'ymm' | 'vin';
    vin?: string;
    year?: string;
    make?: string;
    model?: string;
    trim?: string;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/vehicle-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as VehicleFitmentResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not retrieve fitment data.');
      }
      setResult(data);
      // Merge any newly verified official Canadian trims into the selector for this session
      if (data.availableTrims && data.availableTrims.length > 0 && data.make && data.model) {
        const yKey = `${Number(data.year || year) || LATEST_MODEL_YEAR}|${data.make.toLowerCase()}|${data.model.toLowerCase()}`;
        setLiveDiscoveredTrims((prev) => ({
          ...prev,
          [yKey]: data.availableTrims || [],
        }));
      }
      // Auto-populate YMM fields from decoded VIN result when available
      if (payload.mode === 'vin' && data.make && data.model) {
        if (data.year) setYear(data.year);
        setMake(data.make);
        setModel(data.model);
        setTrim(data.trim || '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Vehicle lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'vin') {
      void runServerLookup({ mode: 'vin', vin });
      return;
    }

    if (!customEntry) {
      const localMatch = findCanadianVehicleSpec(year, make, model, trim);
      if (localMatch) {
        setResult(localMatch);
        setError(null);
        return;
      }
    }

    void runServerLookup({ mode: 'ymm', year, make, model, trim });
  };

  const handleVinInputChange = (raw: string) => {
    const clean = raw.toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, '').slice(0, 17);
    setVin(clean);
    if (clean.length === 17) {
      void runServerLookup({ mode: 'vin', vin: clean });
    }
  };

  const matchingStock = result
    ? inventory.filter((item) => {
        const bpMatch =
          item.boltPattern !== 'Universal Fit' &&
          result.boltPattern &&
          item.boltPattern.replace(/\s+/g, '').toLowerCase() ===
            result.boltPattern.replace(/\s+/g, '').toLowerCase();
        const sizeMatch = result.supportedTireSizes.some((s) =>
          item.size.toLowerCase().includes(s.toLowerCase()),
        );
        return bpMatch || sizeMatch;
      })
    : [];

  return (
    <section className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#FFB800] mb-2">
            Complete Canadian Car, SUV & Truck Fitment Database · Auto-Populated Specs
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
            VIN & Canadian Vehicle Fitment Lookup
          </h2>
          <p className="text-sm text-zinc-400 mt-2 max-w-2xl">
            Search any Canadian car, SUV, minivan, or pickup truck—or enter a 17-character VIN—to auto-populate exact bolt pattern (PCD), center bore, OEM & minus-1 winter tire sizes, offset range, and torque specs.
          </p>
        </div>

        <SlidingTabs<'ymm' | 'vin'>
          className="inline-flex p-1 bg-[#131518] border border-white/10 rounded-xl self-start"
          buttonClassName="px-4 py-2 text-xs"
          value={mode}
          onChange={setMode}
          items={[
            ['ymm', 'Canadian Cars & Trucks'],
            ['vin', '17-Digit VIN Decoder'],
          ]}
        />
      </div>

      {/* Lookup Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#131518] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5"
      >
        {mode === 'vin' ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-9">
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-medium text-zinc-400">
                    17-Character Vehicle Identification Number (Auto-decodes at 17 chars)
                  </label>
                  <span className="text-[11px] font-mono text-zinc-500 tabular-nums">
                    {vin.length} / 17
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={17}
                  value={vin}
                  onChange={(e) => handleVinInputChange(e.target.value)}
                  placeholder="e.g. 2HGFE2F59PH104218 or 1FTFW1E85PFA12345"
                  className="w-full px-4 py-3 bg-[#0A0B0D] border border-white/12 rounded-xl text-white font-mono text-sm tracking-wider focus:outline-none focus:border-[#FFB800]"
                />
              </div>
              <div className="md:col-span-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-5 bg-[#FFB800] hover:bg-[#E5A400] disabled:opacity-60 text-black text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Search className="w-4 h-4" />
                  {loading ? 'Decoding VIN...' : 'Decode & Match'}
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
              <span className="text-zinc-500">Sample Canadian VINs:</span>
              {SAMPLE_CANADIAN_VINS.map((sample) => (
                <button
                  key={sample.vin}
                  type="button"
                  onClick={() => {
                    setVin(sample.vin);
                    void runServerLookup({ mode: 'vin', vin: sample.vin });
                  }}
                  className="text-zinc-300 hover:text-[#FFB800] font-mono underline decoration-white/20 hover:decoration-[#FFB800] underline-offset-4 transition-colors"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Instant Autocomplete Search Bar for Canadian Cars & Trucks */}
            <div ref={searchBoxRef} className="relative">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-zinc-400">
                  Instant Search ({CANADIAN_VEHICLE_DATABASE.length} Canadian Cars, SUVs, Minivans & Trucks)
                </label>
                <button
                  type="button"
                  onClick={() => setCustomEntry((prev) => !prev)}
                  className="text-[11px] text-[#FFB800] hover:underline"
                >
                  {customEntry ? 'Use Canadian Dropdown Catalog' : 'Vehicle not listed? Type custom YMM'}
                </button>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={quickQuery}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setQuickQuery(e.target.value);
                    setShowSuggestions(true);
                  }}
                  placeholder="Type any Canadian vehicle or trim to auto-populate (e.g. 2027 Palisade XRT Pro, Civic Hybrid, Grand Highlander, F-150, Cybertruck)..."
                  className="w-full pl-10 pr-9 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FFB800]"
                />
                {quickQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setQuickQuery('');
                      setShowSuggestions(false);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {showSuggestions && searchSuggestions.length > 0 && (
                <div className="absolute z-30 left-0 right-0 mt-1.5 bg-[#0A0B0D] border border-white/15 rounded-xl shadow-2xl overflow-hidden divide-y divide-white/8">
                  {searchSuggestions.map(({ spec, suggestedYear, suggestedTrim, trimCount }) => (
                    <button
                      key={spec.id}
                      type="button"
                      onClick={() =>
                        applyCatalogVehicle(
                          suggestedYear,
                          spec.make,
                          spec.model,
                          suggestedTrim,
                        )
                      }
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.06] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {spec.category === 'Truck' ? (
                          <Truck className="w-4 h-4 text-[#FFB800] shrink-0" />
                        ) : (
                          <Car className="w-4 h-4 text-zinc-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">
                            {suggestedYear} {spec.make} {spec.model}
                            {suggestedTrim ? ` · ${suggestedTrim}` : ''}
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate">
                            {spec.category} · {trimCount} Canadian trims · Years {spec.yearStart}–{spec.yearEnd} · OEM {spec.oemTireSize}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-[#FFB800] shrink-0">
                        {spec.boltPattern} · {spec.centerBore}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Cascading Auto-Populating Year / Make / Model / Trim Selectors */}
            {!customEntry ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">Year</label>
                  <select
                    value={year}
                    onChange={(e) => handleYearChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-white text-sm tabular-nums focus:outline-none focus:border-[#FFB800]"
                  >
                    {AVAILABLE_YEARS.map((y) => (
                      <option key={y} value={String(y)}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-3">
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Make ({availableMakes.length})
                  </label>
                  <select
                    value={make}
                    onChange={(e) => handleMakeChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-white text-sm focus:outline-none focus:border-[#FFB800]"
                  >
                    {availableMakes.map((mk) => (
                      <option key={mk} value={mk}>
                        {mk}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-3">
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Model ({availableModels.length})
                  </label>
                  <select
                    value={model}
                    onChange={(e) => handleModelChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-white text-sm focus:outline-none focus:border-[#FFB800]"
                  >
                    {availableModels.map((m) => (
                      <option key={m.id} value={m.model}>
                        {m.model} ({m.category})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Canadian Trim ({availableTrims.length})
                  </label>
                  <select
                    value={trim}
                    onChange={(e) => setTrim(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-white text-sm focus:outline-none focus:border-[#FFB800]"
                  >
                    {availableTrims.map((tr) => (
                      <option key={tr} value={tr}>
                        {tr}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void runServerLookup({ mode: 'ymm', year, make, model, trim })}
                    className="w-full py-2.5 px-3 bg-white hover:bg-zinc-200 disabled:opacity-60 text-black text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    title="Run deep trim-specific OEM verification"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {loading ? 'Verifying...' : 'Deep Verify'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">Year</label>
                  <input
                    type="text"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="2024"
                    className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-white text-sm tabular-nums focus:outline-none focus:border-[#FFB800]"
                  />
                </div>
                <div className="lg:col-span-3">
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">Make</label>
                  <input
                    type="text"
                    value={make}
                    onChange={(e) => setMake(e.target.value)}
                    placeholder="e.g. Pontiac, Suzuki, Rivian"
                    className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-white text-sm focus:outline-none focus:border-[#FFB800]"
                  />
                </div>
                <div className="lg:col-span-3">
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">Model</label>
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="Model name"
                    className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-white text-sm focus:outline-none focus:border-[#FFB800]"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">Trim (Optional)</label>
                  <input
                    type="text"
                    value={trim}
                    onChange={(e) => setTrim(e.target.value)}
                    placeholder="Trim"
                    className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-white text-sm focus:outline-none focus:border-[#FFB800]"
                  />
                </div>
                <div className="lg:col-span-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 bg-[#FFB800] hover:bg-[#E5A400] disabled:opacity-60 text-black text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Search className="w-4 h-4" />
                    {loading ? 'Looking up...' : 'Get Specs'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Quick Search: Top 10 Canadian Cars, SUVs & Trucks */}
        <div className="pt-4 border-t border-white/8 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white uppercase tracking-wider">
              Quick Search — Top 10 Canadian Cars & Trucks
            </span>
            <span className="text-[11px] text-zinc-500">
              Click any model to auto-populate fitment & compatible Oshawa stock
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {TOP_10_CANADIAN_QUICK_SEARCH.map((preset) => {
              const isSelected =
                mode === 'ymm' &&
                make.toLowerCase() === preset.make.toLowerCase() &&
                model.toLowerCase() === preset.model.toLowerCase();
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    applyCatalogVehicle(preset.year, preset.make, preset.model, preset.trim)
                  }
                  className={`px-3 py-2 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-[#FFB800] border-[#FFB800] text-black'
                      : 'bg-[#0A0B0D] border-white/10 text-zinc-200 hover:border-[#FFB800]/60 hover:text-white'
                  }`}
                >
                  <span className="text-xs font-semibold truncate">{preset.label}</span>
                  <span
                    className={`text-[10px] font-mono shrink-0 ${
                      isSelected ? 'text-black/75 font-bold' : 'text-zinc-500'
                    }`}
                  >
                    {preset.tag}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-950/50 border border-red-500/30 text-sm text-red-200">
            {error}
          </div>
        )}
      </form>

      {/* Results Sheet */}
      {result && (
        <motion.div
          key={`${result.vehicleTitle}-${result.boltPattern}`}
          initial={{ opacity: 0, y: 28, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 160, damping: 20 }}
          className="space-y-6"
        >
          <div className="bg-[#131518] border border-white/10 rounded-2xl p-6 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-white/10">
              <div>
                <div className="text-xs font-mono text-zinc-400">
                  {result.source} · {result.bodyStyle.toUpperCase()}
                </div>
                <h3 className="text-2xl font-bold text-white mt-1">{result.vehicleTitle}</h3>
              </div>
              <button
                type="button"
                onClick={() => onApplyToBooking(result, mode === 'vin' ? vin : '')}
                className="px-4 py-2.5 bg-[#FFB800] hover:bg-[#E5A400] text-black text-xs font-bold rounded-xl inline-flex items-center gap-2 transition-colors whitespace-nowrap self-start md:self-auto"
              >
                <CalendarCheck className="w-4 h-4" />
                Book Service for This Vehicle
              </button>
            </div>

            {/* Key Technical Fitment Specs Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { label: 'Bolt Pattern (PCD)', value: result.boltPattern },
                { label: 'Center Bore', value: result.centerBore, highlight: true },
                { label: 'OEM Tire Size', value: result.oemTireSize },
                { label: 'Winter Minus-1 Size', value: result.winterTireSize },
                { label: 'Safe Offset Range', value: result.offsetRange },
                { label: 'Lug Torque / Thread', value: `${result.lugTorque} · ${result.threadSize}` },
              ].map((spec, idx) => (
                <motion.div
                  key={`${result.vehicleTitle}-${spec.label}`}
                  initial={{ opacity: 0, y: 18, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  whileHover={{ y: -4, scale: 1.03 }}
                  transition={{ delay: 0.12 + idx * 0.07, type: 'spring', stiffness: 260, damping: 18 }}
                  className={`p-3.5 rounded-xl border ${
                    spec.highlight
                      ? 'bg-[#FFB800]/10 border-[#FFB800]/45'
                      : 'bg-[#0A0B0D] border-white/8'
                  }`}
                >
                  <div className="text-[11px] text-zinc-400">{spec.label}</div>
                  <div
                    className={`text-sm font-mono font-semibold mt-1 tabular-nums ${
                      spec.highlight ? 'text-[#FFB800]' : 'text-white'
                    }`}
                  >
                    {spec.value}
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Supported Sizes + Shop Advisory */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-white">Supported Rim & Tire Dimensions</h4>
                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-zinc-400 block mb-1">Approved Tire Sizes:</span>
                    <div className="font-mono text-zinc-200 leading-relaxed">
                      {result.supportedTireSizes.join('  ·  ')}
                    </div>
                  </div>
                  <div className="pt-2">
                    <span className="text-zinc-400 block mb-1">Supported Rim Widths & Diameters:</span>
                    <div className="font-mono text-zinc-200 leading-relaxed">
                      {result.supportedRimSizes.join('  ·  ')}
                    </div>
                  </div>
                  <div className="pt-2 text-zinc-400">
                    TPMS Sensor Frequency: <span className="font-mono text-white">{result.tpmsFrequency}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#FFB800]" />
                  Oshawa Technician Notes
                </h4>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  <strong className="text-white">Brake Clearance:</strong> {result.brakeNotes}
                </p>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  <strong className="text-white">Ontario Salt Protection:</strong> {result.rustProofingNote}
                </p>
                {result.sources && result.sources.length > 0 && (
                  <div className="pt-2 border-t border-white/8 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                    <span className="text-zinc-500">Verified Sources:</span>
                    {result.sources.map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#FFB800] hover:underline inline-flex items-center gap-1"
                      >
                        <span className="truncate max-w-[180px]">{src.title || src.url}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Matching In-Stock Inventory */}
          {matchingStock.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-base font-semibold text-white">
                Compatible In-Stock Rims & Packages at 312 Bloor St W ({matchingStock.length})
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {matchingStock.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className="bg-[#131518] border border-white/10 rounded-xl p-4 flex items-center gap-4"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-lg object-cover bg-zinc-900 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white truncate">{item.title}</div>
                      <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                        {item.size} · {item.boltPattern} · ${item.price.toLocaleString()}
                      </div>
                      <button
                        type="button"
                        onClick={() => onBookItem(item)}
                        className="text-xs text-[#FFB800] hover:text-amber-300 font-semibold mt-1.5 inline-flex items-center gap-1"
                      >
                        Reserve & Book <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}
    </section>
  );
}
