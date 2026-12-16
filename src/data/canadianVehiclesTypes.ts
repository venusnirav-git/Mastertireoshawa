export interface TrimYearGroup {
  from: number;
  to: number;
  trims: string[];
}

export interface TrimFitmentOverride {
  oemTireSize?: string;
  winterTireSize?: string;
  supportedTireSizes?: string[];
  supportedRimSizes?: string[];
  boltPattern?: string;
  centerBore?: string;
  offsetRange?: string;
  brakeNotes?: string;
  lugTorque?: string;
  threadSize?: string;
  tpmsFrequency?: string;
}

export interface CanadianVehicleSpec {
  id: string;
  make: string;
  model: string;
  category: 'Car' | 'SUV / Crossover' | 'Truck' | 'Minivan / Van';
  bodyStyle: 'sedan' | 'suv' | 'truck' | 'coupe';
  yearStart: number;
  yearEnd: number;
  trims: string[];
  trimsByYear?: TrimYearGroup[];
  oemTireSize: string;
  winterTireSize: string;
  supportedTireSizes: string[];
  supportedRimSizes: string[];
  boltPattern: string;
  centerBore: string;
  offsetRange: string;
  lugTorque: string;
  threadSize: string;
  tpmsFrequency: string;
  brakeNotes: string;
  rustProofingNote: string;
  trimOverrides?: Record<string, TrimFitmentOverride>;
}

export interface RawSpec {
  make: string;
  model: string;
  category: CanadianVehicleSpec['category'];
  bodyStyle: CanadianVehicleSpec['bodyStyle'];
  yearStart: number;
  yearEnd: number;
  trims: string[];
  trimsByYear?: TrimYearGroup[];
  oem: string;
  winter: string;
  tires: string[];
  rims: string[];
  pcd: string;
  cb: string;
  offset: string;
  torque: string;
  thread: string;
  tpms?: string;
  brakes?: string;
  rust?: string;
  trimOverrides?: Record<string, TrimFitmentOverride>;
}

export function buildSpec(r: RawSpec): CanadianVehicleSpec {
  const isTruck = r.category === 'Truck';
  // Deduplicate combined trims across trims + trimsByYear for search indexing
  const allTrimsSet = new Set<string>(r.trims);
  if (r.trimsByYear) {
    for (const grp of r.trimsByYear) {
      for (const tr of grp.trims) {
        allTrimsSet.add(tr);
      }
    }
  }

  return {
    id: `${r.make}-${r.model}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    make: r.make,
    model: r.model,
    category: r.category,
    bodyStyle: r.bodyStyle,
    yearStart: r.yearStart,
    yearEnd: r.yearEnd,
    trims: Array.from(allTrimsSet),
    trimsByYear: r.trimsByYear,
    oemTireSize: r.oem,
    winterTireSize: r.winter,
    supportedTireSizes: r.tires,
    supportedRimSizes: r.rims,
    boltPattern: r.pcd,
    centerBore: r.cb,
    offsetRange: r.offset,
    lugTorque: r.torque,
    threadSize: r.thread,
    tpmsFrequency: r.tpms || '315 MHz',
    brakeNotes:
      r.brakes ||
      (isTruck
        ? `Confirm heavy-duty front caliper clearance when stepping down to ${r.winter.split('R')[1] || '17'}" winter wheels; hub-centric rings required if aftermarket bore exceeds ${r.cb}.`
        : `Verify front brake rotor clearance when sizing down to ${r.winter.split('R')[1] || '16'}" winter steel or alloy wheels; match ${r.cb} hub bore with hub-centric rings.`),
    rustProofingNote:
      r.rust ||
      (isTruck
        ? 'High-priority Ontario brine protection recommended for boxed frame rails, rear differential, brake lines, rocker panels, and bed crossmembers before November.'
        : 'Annual oil-based undercar rust proofing strongly recommended in Durham Region to protect rocker panels, rear subframe, wheel arches, and brake/fuel lines from Highway 401 road salt.'),
    trimOverrides: r.trimOverrides,
  };
}
