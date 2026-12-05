export type ModuleKey =
  | 'dashboard'
  | 'farmers'
  | 'crops'
  | 'procurement'
  | 'sales'
  | 'support'
  | 'reports';

export type IrrigationType = 'Canal' | 'Borewell' | 'Drip' | 'Rainfed';
export type SoilType = 'Black Cotton' | 'Alluvial' | 'Loamy' | 'Red';
export type FarmerStatus = 'Active' | 'Pending KYC' | 'Inactive';

export interface Farmer {
  id: string;
  fullName: string;
  fatherOrSpouseName: string;
  phone: string;
  village: string;
  block: string;
  district: string;
  landAcres: number;
  irrigationType: IrrigationType;
  soilType: SoilType;
  kisanCardNo: string;
  membershipStatus: FarmerStatus;
  shareCapitalPaid: number;
  joinedDate: string; // YYYY-MM-DD
}

export type CropSeason = 'Kharif 2026' | 'Rabi 2025-26' | 'Zaid 2026';
export type CropStage = 'Sowing' | 'Vegetative' | 'Flowering' | 'Maturity' | 'Harvested';
export type CropHealth = 'Healthy' | 'Needs Attention' | 'Pest Alert';

export interface CropRecord {
  id: string;
  farmerId: string;
  cropName: string;
  variety: string;
  season: CropSeason;
  acreage: number;
  sowingDate: string;
  expectedHarvestDate: string;
  expectedYieldQtl: number;
  actualYieldQtl: number;
  stage: CropStage;
  healthStatus: CropHealth;
  notes: string;
}

export type InputCategory = 'Seeds' | 'Fertilizer' | 'Pesticide' | 'Bio-Input' | 'Equipment';
export type ProcurementStatus = 'Requested' | 'Ordered' | 'Delivered' | 'Cancelled';
export type PaymentMode = 'Cash' | 'UPI' | 'FPO Credit' | 'Subsidy Adjusted';

export interface ProcurementOrder {
  id: string;
  farmerId: string;
  cropId: string;
  supplierName: string;
  category: InputCategory;
  itemName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalAmount: number;
  orderDate: string;
  deliveryStatus: ProcurementStatus;
  paymentMode: PaymentMode;
}

export type BuyerType = 'Processor' | 'Retail Chain' | 'Mandi Trader' | 'Exporter' | 'Institutional';
export type BuyerStatus = 'Active' | 'On Hold';

export interface Buyer {
  id: string;
  companyName: string;
  contactPerson: string;
  phone: string;
  city: string;
  buyerType: BuyerType;
  gstNumber: string;
  creditLimit: number;
  status: BuyerStatus;
}

export type OrderStatus = 'Draft' | 'Confirmed' | 'Dispatched' | 'Delivered' | 'Cancelled';
export type PaymentStatus = 'Unpaid' | 'Partial' | 'Paid';

export interface SalesOrder {
  id: string;
  buyerId: string;
  farmerId: string;
  cropId: string;
  cropName: string;
  quantityQtl: number;
  ratePerQtl: number;
  totalValue: number;
  orderDate: string;
  dispatchDate: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
}

export type SupportCategory =
  | 'Pest & Disease'
  | 'Soil Testing'
  | 'Irrigation'
  | 'Input Credit'
  | 'Mandi Price Advisory'
  | 'Insurance / PMFBY';
export type SupportPriority = 'Low' | 'Medium' | 'High' | 'Urgent';
export type SupportStatus = 'Open' | 'In Progress' | 'Resolved' | 'Closed';

export interface SupportTicket {
  id: string;
  farmerId: string;
  cropId: string;
  category: SupportCategory;
  priority: SupportPriority;
  subject: string;
  description: string;
  assignedOfficer: string;
  createdDate: string;
  status: SupportStatus;
  resolutionNotes: string;
}

export interface CrmData {
  farmers: Farmer[];
  crops: CropRecord[];
  procurements: ProcurementOrder[];
  buyers: Buyer[];
  salesOrders: SalesOrder[];
  supportTickets: SupportTicket[];
}

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'warning';
}
