export type Role = "admin" | "manager" | "cashier";
export type Id = number;

export interface User {
  id: Id;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: Role;
  is_active: boolean;
  is_locked: boolean;
}

export interface Page<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Wrapped<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ApiErrorPayload {
  success?: false;
  message?: string;
  errors?: Record<string, string[] | string>;
}

export interface TimeStamped {
  id: Id;
  created_at?: string;
  updated_at?: string;
}

export interface ServiceCategory extends TimeStamped {
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  sort_order: number;
  is_active: boolean;
}

export type PricingType = "fixed" | "per_page" | "per_copy" | "per_piece" | "per_size" | "dynamic" | "custom";
export type OptionType = "select" | "number" | "text" | "boolean";
export type ModifierType = "add_fixed" | "add_per_page" | "add_per_copy" | "multiply" | "override_price" | "none";
export type UsageBasis = "item_quantity" | "pages" | "copies" | "pages_x_copies";

export interface ServiceOptionChoice extends TimeStamped {
  option: Id;
  material?: Id | null;
  material_name?: string;
  material_unit?: string;
  material_stock?: string;
  label: string;
  value: string;
  price_modifier: string;
  modifier_type: ModifierType;
  is_default: boolean;
  sort_order: number;
}

export interface ServiceOption extends TimeStamped {
  service: Id;
  name: string;
  key: string;
  option_type: OptionType;
  is_required: boolean;
  sort_order: number;
  choices: ServiceOptionChoice[];
}

export interface Service extends TimeStamped {
  category: Id;
  material_category?: Id | null;
  material_category_name?: string;
  name: string;
  slug: string;
  description: string;
  base_price: string;
  pricing_type: PricingType;
  cost_estimate: string;
  is_taxable: boolean;
  sort_order: number;
  is_active: boolean;
  options: ServiceOption[];
  material_usages: ServiceMaterialUsage[];
  pricing_variants: ServicePricingVariant[];
}

export interface ServicePricingVariant extends TimeStamped {
  service: Id;
  material?: Id | null;
  material_name?: string;
  material_unit?: string;
  label: string;
  option_conditions: Record<string, string | number | boolean>;
  unit_price: string;
  is_active: boolean;
}

export interface ServiceMaterialUsage extends TimeStamped {
  service: Id;
  material: Id;
  material_name?: string;
  material_unit?: string;
  available_stock?: string;
  quantity_used_per_unit: string;
  usage_basis: UsageBasis;
  option_conditions: Record<string, string | number | boolean>;
  is_active: boolean;
}

export interface PriceBreakdown {
  label?: string;
  amount?: string | number;
  type?: string;
  [key: string]: unknown;
}

export interface PriceCalculation {
  unit_price: string;
  quantity: string;
  subtotal: string;
  discount_amount: string;
  tax_amount: string;
  total: string;
  pricing_units: string;
  breakdown: PriceBreakdown[];
}

export interface Customer extends TimeStamped {
  name: string;
  contact_number: string;
  email: string;
  address: string;
  notes: string;
  total_orders?: number;
  total_spent?: string;
  last_order_date?: string | null;
}

export type SaleStatus = "draft" | "completed" | "voided" | "refunded" | "partially_refunded" | "cancelled";
export type PaymentStatus = "unpaid" | "paid" | "partial" | "refunded";
export type DiscountType = "none" | "fixed" | "percent";
export type PaymentMethod = "cash" | "gcash" | "maya" | "bank_transfer" | "card" | "other" | "split";

export interface SaleItem extends TimeStamped {
  sale: Id;
  service: Id | null;
  service_id?: Id;
  service_name_snapshot: string;
  category_name_snapshot: string;
  description: string;
  selected_options: Record<string, string | number | boolean>;
  selected_option_labels?: Record<string, { name: string; value: string; label: string }>;
  price_breakdown: PriceBreakdown[];
  quantity: string;
  unit_price: string;
  subtotal: string;
  discount_amount: string;
  total_amount: string;
  notes: string;
  status: "active" | "voided" | "refunded";
}

export interface Payment extends TimeStamped {
  sale: Id;
  payment_method: PaymentMethod;
  amount: string;
  reference_number: string;
  payment_provider: string;
  received_by: Id | null;
  paid_at: string;
  notes: string;
}

export interface StockRequirementRow {
  sale_item?: Id;
  service_name?: string;
  usage?: Id;
  material: Id;
  material_name: string;
  unit: string;
  required_quantity: string;
  available_stock: string;
  shortage_quantity: string;
  can_fulfill: boolean;
}

export interface StockRequirements {
  can_complete: boolean;
  requirements: StockRequirementRow[];
  materials: StockRequirementRow[];
}

export interface Sale extends TimeStamped {
  receipt_number: string;
  customer: Id | null;
  cashier: Id | null;
  status: SaleStatus;
  subtotal: string;
  discount_type: DiscountType;
  discount_value: string;
  discount_amount: string;
  vat_enabled: boolean;
  vat_rate: string;
  vat_amount: string;
  total_amount: string;
  amount_tendered: string;
  change_amount: string;
  payment_status: PaymentStatus;
  notes: string;
  items: SaleItem[];
  payments?: Payment[];
}

export interface Receipt extends TimeStamped {
  sale: Id;
  receipt_number: string;
  receipt_data_snapshot: {
    sale?: Partial<Sale>;
    items?: Array<Record<string, unknown>>;
    store?: Record<string, string>;
  };
  printed_count: number;
  last_printed_at: string | null;
}

export interface MaterialCategory extends TimeStamped {
  name: string;
  sort_order: number;
}

export interface Material extends TimeStamped {
  category: Id | null;
  name: string;
  sku: string | null;
  unit: string;
  current_stock: string;
  reorder_level: string;
  cost_per_unit: string;
  supplier: string;
  is_active: boolean;
  is_low_stock: boolean;
}

export interface StockMovement extends TimeStamped {
  material: Id;
  sale?: Id | null;
  sale_item?: Id | null;
  material_name: string;
  movement_type: "add" | "remove" | "adjust" | "used" | "return" | "damage";
  quantity: string;
  previous_stock: string;
  new_stock: string;
  reason: string;
  reference: string;
  created_by: Id;
}

export interface VoidRequest extends TimeStamped {
  sale: Id;
  sale_item: Id | null;
  requested_by: Id;
  approved_by: Id | null;
  status: "pending" | "approved" | "denied" | "cancelled";
  void_type: "current_cart_item_remove" | "completed_sale_void" | "completed_item_void" | "full_sale_void";
  reason: string;
  admin_note: string;
  requested_at: string;
  reviewed_at: string | null;
}

export interface Refund extends TimeStamped {
  sale: Id;
  sale_item: Id | null;
  amount: string;
  reason: string;
  processed_by: Id;
  approved_by: Id | null;
  status: "pending" | "approved" | "denied" | "processed";
}

export interface StoreSettings extends TimeStamped {
  store_name: string;
  business_name: string;
  address: string;
  contact_number: string;
  email: string;
  tin_number: string;
  logo: string | null;
  receipt_footer_message: string;
  currency: string;
  timezone: string;
  vat_enabled: boolean;
  vat_rate: string;
  receipt_prefix: string;
  receipt_number_padding: number;
  receipt_size: "58mm" | "80mm" | "A4";
  business_hours: Record<string, unknown>;
  printer_name: string;
  printer_type: "thermal_usb" | "thermal_network" | "normal_printer" | "pdf_only";
}

export interface BackupRecord extends TimeStamped {
  file_name: string;
  database_engine: string;
  file_size: number;
  created_by: Id;
  status: string;
  notes: string;
}

export interface ActivityLog extends TimeStamped {
  user: Id | null;
  username?: string;
  action: string;
  entity_type: string;
  entity_id: string;
  description: string;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  user_agent: string;
}

export interface ChartResponse {
  labels: string[];
  datasets: Array<{ label: string; data: number[] }>;
  table?: Array<Record<string, string | number | null>>;
}
