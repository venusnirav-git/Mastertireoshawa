export type RimDesign = 'five' | 'ten' | 'twin' | 'mesh' | 'steel';

export interface RimDesignInfo {
  id: RimDesign;
  label: string;
  blurb: string;
}

export interface RimFinish {
  id: string;
  label: string;
  color: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
}

export const RIM_DESIGNS: RimDesignInfo[] = [
  { id: 'five', label: '5-Spoke', blurb: 'Bold, classic and easy to clean — a sporty everyday favourite.' },
  { id: 'ten', label: '10-Spoke', blurb: 'Slim split spokes for a lighter, more premium look.' },
  { id: 'twin', label: 'Twin-5', blurb: 'Paired spokes — track-inspired strength with a sharp profile.' },
  { id: 'mesh', label: 'Mesh', blurb: 'Fine cross-lattice styling, a staple of luxury & motorsport.' },
  { id: 'steel', label: 'Steel Winter', blurb: 'Tough, affordable and salt-proof — ideal for winter sets.' },
];

export const RIM_FINISHES: RimFinish[] = [
  { id: 'silver', label: 'Machined Silver', color: '#d5d9df', metalness: 1, roughness: 0.22, clearcoat: 0.6 },
  { id: 'bronze', label: 'Satin Bronze', color: '#9a6a34', metalness: 0.95, roughness: 0.3, clearcoat: 0.5 },
  { id: 'black', label: 'Gloss Black', color: '#0c0c0e', metalness: 0.65, roughness: 0.14, clearcoat: 1 },
  { id: 'gunmetal', label: 'Gunmetal', color: '#4a4f57', metalness: 0.95, roughness: 0.27, clearcoat: 0.6 },
  { id: 'yellow', label: 'Masters Yellow', color: '#fce500', metalness: 0.7, roughness: 0.2, clearcoat: 0.9 },
];
