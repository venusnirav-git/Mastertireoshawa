import type { VehicleFitmentResult } from '../types.ts';
import { buildSpec, type CanadianVehicleSpec, type RawSpec } from './canadianVehiclesTypes.ts';
import { ASIAN_CANADIAN_VEHICLES } from './vehicles/asianVehicles.ts';
import { DOMESTIC_CANADIAN_VEHICLES } from './vehicles/domesticVehicles.ts';
import { EUROPEAN_CANADIAN_VEHICLES } from './vehicles/europeanVehicles.ts';

export type { CanadianVehicleSpec, TrimFitmentOverride, TrimYearGroup } from './canadianVehiclesTypes.ts';

const RAW_CANADIAN_VEHICLES: RawSpec[] = [
  ...ASIAN_CANADIAN_VEHICLES,
  ...DOMESTIC_CANADIAN_VEHICLES,
  ...EUROPEAN_CANADIAN_VEHICLES,
];

export const CANADIAN_VEHICLE_DATABASE: CanadianVehicleSpec[] =
  RAW_CANADIAN_VEHICLES.map(buildSpec);

export const LATEST_MODEL_YEAR = 2027;

export const AVAILABLE_YEARS: number[] = Array.from(
  { length: LATEST_MODEL_YEAR - 2003 + 1 },
  (_, i) => LATEST_MODEL_YEAR - i,
);

// Top 10 Canadian Best-Selling Cars, SUVs & Trucks for Quick Search
export interface QuickSearchPreset {
  label: string;
  tag: 'Car' | 'SUV' | 'Truck';
  year: string;
  make: string;
  model: string;
  trim: string;
}

export const TOP_10_CANADIAN_QUICK_SEARCH: QuickSearchPreset[] = [
  { label: 'Honda Civic', tag: 'Car', year: '2027', make: 'Honda', model: 'Civic', trim: 'Sport Hybrid' },
  { label: 'Toyota Corolla', tag: 'Car', year: '2027', make: 'Toyota', model: 'Corolla', trim: 'SE' },
  { label: 'Ford F-150', tag: 'Truck', year: '2027', make: 'Ford', model: 'F-150', trim: 'XLT 4x4' },
  { label: 'Toyota RAV4', tag: 'SUV', year: '2027', make: 'Toyota', model: 'RAV4', trim: 'Hybrid XLE AWD' },
  { label: 'Honda CR-V', tag: 'SUV', year: '2027', make: 'Honda', model: 'CR-V', trim: 'Touring Hybrid AWD' },
  { label: 'Ram 1500', tag: 'Truck', year: '2027', make: 'Ram', model: '1500', trim: 'Big Horn 4x4' },
  { label: 'Chevy Silverado 1500', tag: 'Truck', year: '2027', make: 'Chevrolet', model: 'Silverado 1500', trim: 'LT 4x4' },
  { label: 'Hyundai Palisade', tag: 'SUV', year: '2027', make: 'Hyundai', model: 'Palisade', trim: 'Preferred Trend' },
  { label: 'GMC Sierra 1500', tag: 'Truck', year: '2027', make: 'GMC', model: 'Sierra 1500', trim: 'Elevation 4x4' },
  { label: 'Hyundai Elantra', tag: 'Car', year: '2026', make: 'Hyundai', model: 'Elantra', trim: 'Preferred' },
];

export const SAMPLE_CANADIAN_VINS = [
  { label: 'Honda Civic VIN', vin: '2HGFE2F59PH104218' },
  { label: 'Ford F-150 VIN', vin: '1FTFW1E85PFA12345' },
  { label: 'Toyota RAV4 VIN', vin: '2T3R1RFV5PW345678' },
];

export function getMakesForYear(yearNum: number): string[] {
  const makes = new Set<string>();
  for (const v of CANADIAN_VEHICLE_DATABASE) {
    if (yearNum >= v.yearStart && yearNum <= v.yearEnd) {
      makes.add(v.make);
    }
  }
  return Array.from(makes).sort((a, b) => a.localeCompare(b));
}

export function getModelsForYearAndMake(yearNum: number, make: string): CanadianVehicleSpec[] {
  return CANADIAN_VEHICLE_DATABASE.filter(
    (v) =>
      v.make.toLowerCase() === make.toLowerCase() &&
      yearNum >= v.yearStart &&
      yearNum <= v.yearEnd,
  ).sort((a, b) => a.model.localeCompare(b.model));
}

export function getTrimsForVehicleYear(
  spec: CanadianVehicleSpec | undefined,
  yearNum: number,
): string[] {
  if (!spec) return [];
  if (spec.trimsByYear && spec.trimsByYear.length > 0) {
    const matchedGroup = spec.trimsByYear.find(
      (grp) => yearNum >= grp.from && yearNum <= grp.to,
    );
    if (matchedGroup && matchedGroup.trims.length > 0) {
      return matchedGroup.trims;
    }
  }
  return spec.trims;
}

function normalizeToken(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function findCanadianVehicleSpec(
  year: string | number,
  make: string,
  model: string,
  trim?: string,
): VehicleFitmentResult | null {
  const y = Number(year);
  const normMake = make.trim().toLowerCase();
  const normModel = model.trim().toLowerCase();
  if (!normMake || !normModel) return null;

  const compactMake = normalizeToken(normMake);
  const compactModel = normalizeToken(normModel);

  const sameMake = (v: CanadianVehicleSpec) =>
    v.make.toLowerCase() === normMake || normalizeToken(v.make) === compactMake;

  // Prefer exact model match first, then compact match, then substring fallback
  const spec =
    CANADIAN_VEHICLE_DATABASE.find(
      (v) => sameMake(v) && v.model.toLowerCase() === normModel,
    ) ||
    CANADIAN_VEHICLE_DATABASE.find(
      (v) => sameMake(v) && normalizeToken(v.model) === compactModel,
    ) ||
    CANADIAN_VEHICLE_DATABASE.find(
      (v) =>
        sameMake(v) &&
        (v.model.toLowerCase().includes(normModel) ||
          normModel.includes(v.model.toLowerCase()) ||
          normalizeToken(v.model).includes(compactModel) ||
          compactModel.includes(normalizeToken(v.model))),
    );

  if (!spec) return null;

  const yearTrims = getTrimsForVehicleYear(spec, y > 1990 ? y : spec.yearEnd);
  const selectedTrim = trim?.trim() || yearTrims[0] || spec.trims[0] || '';

  // Case-insensitive lookup in trimOverrides
  let override =
    selectedTrim && spec.trimOverrides?.[selectedTrim]
      ? spec.trimOverrides[selectedTrim]
      : undefined;
  if (!override && selectedTrim && spec.trimOverrides) {
    const normTrim = selectedTrim.toLowerCase();
    const matchedKey = Object.keys(spec.trimOverrides).find(
      (k) => k.toLowerCase() === normTrim,
    );
    if (matchedKey) {
      override = spec.trimOverrides[matchedKey];
    }
  }
  override = override ?? {};

  // Year-specific platform adjustments for key Canadian models
  let boltPattern = override.boltPattern ?? spec.boltPattern;
  let centerBore = override.centerBore ?? spec.centerBore;
  let oemTireSize = override.oemTireSize ?? spec.oemTireSize;
  let winterTireSize = override.winterTireSize ?? spec.winterTireSize;
  let lugTorque = override.lugTorque ?? spec.lugTorque;
  let threadSize = override.threadSize ?? spec.threadSize;
  let tpmsFrequency = override.tpmsFrequency ?? spec.tpmsFrequency;

  if (spec.make === 'Toyota' && spec.model === 'Tundra' && y > 0 && y <= 2021) {
    boltPattern = '5x150';
    centerBore = '110.1mm';
  } else if (spec.make === 'Toyota' && spec.model === 'Tacoma' && y >= 2024) {
    centerBore = '95.1mm';
    threadSize = 'M14 x 1.5';
  } else if (spec.make === 'Toyota' && spec.model === '4Runner' && y >= 2025) {
    centerBore = '95.1mm';
    threadSize = 'M14 x 1.5';
  } else if (spec.make === 'Subaru' && spec.model === 'Crosstrek' && y > 0 && y <= 2023) {
    boltPattern = '5x100';
  } else if (spec.make === 'Chevrolet' && spec.model === 'Colorado' && y > 0 && y <= 2022) {
    boltPattern = '6x120';
    centerBore = '66.9mm';
  } else if (spec.make === 'GMC' && spec.model === 'Canyon' && y > 0 && y <= 2022) {
    boltPattern = '6x120';
    centerBore = '66.9mm';
  } else if (spec.make === 'Mitsubishi' && spec.model === 'Outlander' && y > 0 && y <= 2021) {
    centerBore = '67.1mm';
  } else if (spec.make === 'Nissan' && spec.model === 'Kicks' && y > 0 && y <= 2024) {
    boltPattern = '4x100';
    centerBore = '60.1mm';
  } else if (spec.make === 'Hyundai' && spec.model === 'Palisade' && y > 0 && y <= 2025 && !override.oemTireSize) {
    oemTireSize = '245/50R20';
    winterTireSize = '245/60R18';
  } else if (spec.make === 'Toyota' && spec.model === 'Corolla' && y >= 2019 && selectedTrim === 'GR Corolla') {
    boltPattern = '5x114.3';
    centerBore = '60.1mm';
  }

  const displayYear = y > 1990 ? String(y) : String(spec.yearEnd);

  return {
    vehicleTitle: `${displayYear} ${spec.make} ${spec.model}${selectedTrim ? ` ${selectedTrim}` : ''}`,
    year: displayYear,
    make: spec.make,
    model: spec.model,
    trim: selectedTrim,
    bodyStyle: spec.bodyStyle,
    oemTireSize,
    winterTireSize,
    supportedTireSizes: override.supportedTireSizes ?? spec.supportedTireSizes,
    supportedRimSizes: override.supportedRimSizes ?? spec.supportedRimSizes,
    boltPattern,
    centerBore,
    offsetRange: override.offsetRange ?? spec.offsetRange,
    lugTorque,
    threadSize,
    tpmsFrequency,
    brakeNotes: override.brakeNotes ?? spec.brakeNotes,
    rustProofingNote: spec.rustProofingNote,
    source: `Canadian OEM Fitment Database (${spec.category})`,
    availableTrims: yearTrims,
  };
}
