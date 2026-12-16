export type InventoryCategory =
  | 'new-rims'
  | 'new-tires'
  | 'used-tires'
  | 'used-winter'
  | 'winter-package'
  | 'summer-package';

export type RimStyle = 'split-10' | 'mesh-y' | 'twin-5' | 'forged-5' | 'steelie';

export type VehicleBodyStyle = 'sedan' | 'suv' | 'truck' | 'coupe';

export interface InventoryItem {
  id: string;
  title: string;
  brand: string;
  category: InventoryCategory;
  condition: 'New' | 'Used';
  season: 'Winter' | 'Summer' | 'All-Season' | 'All-Weather';
  size: string;
  boltPattern: string;
  centerBore: string;
  offset: string;
  price: number;
  stockQty: number;
  treadDepth: string;
  rimStyle: RimStyle;
  finishColor: string;
  imageUrl: string;
  description: string;
  featured: boolean;
  updatedBy?: string;
}

export type BookingStatus = 'pending_sms' | 'confirmed' | 'completed' | 'cancelled';

export interface ServiceBooking {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  serviceType: string;
  vehicleInfo: string;
  vin: string;
  tireSize: string;
  preferredDate: string;
  preferredTime: string;
  notes: string;
  status: BookingStatus;
  smsConfirmed: boolean;
  smsReplyText: string;
  confirmationCode: string;
  calendarEventId: string;
  emailSent: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SiteSettings {
  promoHeadline: string;
  phone: string;
  email: string;
  address: string;
  hours: string;
}

export interface VehicleFitmentResult {
  vehicleTitle: string;
  year: string;
  make: string;
  model: string;
  trim: string;
  bodyStyle: VehicleBodyStyle;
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
  source: string;
  availableTrims?: string[];
  sources?: Array<{ title?: string; url: string }>;
}

export type ActiveTab = 'home' | 'fitment' | 'inventory' | 'booking' | 'admin';
