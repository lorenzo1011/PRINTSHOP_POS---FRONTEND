import type {
  ActivityLog,
  BackupRecord,
  ChartResponse,
  Customer,
  Id,
  Material,
  MaterialCategory,
  Page,
  Payment,
  PriceCalculation,
  Receipt,
  Refund,
  Role,
  Sale,
  Service,
  ServiceCategory,
  ServiceMaterialUsage,
  ServiceOption,
  StockRequirements,
  StockMovement,
  StoreSettings,
  User,
  VoidRequest,
} from "../types/domain";
import { api } from "./api";

export interface UserWritePayload {
  username: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  role: Role;
  is_active?: boolean;
  password?: string;
  pin?: string;
  confirmation_pin?: string;
}

export const authApi = {
  login: (body: { username: string; password: string }) =>
    api.postWrapped<{ access: string; refresh: string; user: User }, typeof body>("auth/login/", body),
  logout: (refresh: string | null) => api.postWrapped("auth/logout/", { refresh }),
  me: () => api.getWrapped<User>("auth/me/"),
  verifyPin: (pin: string) => api.postWrapped<{ verified: boolean }>("auth/verify-pin/", { pin }),
  changePassword: (body: { current_password: string; new_password: string }) => api.postWrapped("auth/change-password/", body),
};

export const usersApi = {
  list: (params?: Record<string, string | number>) => api.getPage<User>("auth/users/", { params }),
  create: (body: UserWritePayload) => api.postWrapped<User, UserWritePayload>("auth/users/", body),
  update: (id: Id, body: Partial<UserWritePayload>) => api.patchWrapped<User>(`auth/users/${id}/`, body),
  disable: (id: Id, confirmation_pin: string) => api.deleteWrapped(`auth/users/${id}/`, { data: { confirmation_pin } }),
};

export const analyticsApi = {
  summary: (params?: Record<string, string>) => api.getWrapped<Record<string, string | number | null>>("analytics/summary/", { params }),
  chart: (endpoint: string, params?: Record<string, string>) => api.getWrapped<ChartResponse>(`analytics/${endpoint}/`, { params }),
  voidRefundSummary: (params?: Record<string, string>) =>
    api.getWrapped<{
      voids: number;
      refunds: number;
      [key: string]: unknown;
    }>("analytics/void-refund-summary/", { params }),
};

export const servicesApi = {
  categories: (params?: Record<string, string | number>) => api.getPage<ServiceCategory>("services/categories/", { params }),
  createCategory: (body: Partial<ServiceCategory>) => api.postWrapped<ServiceCategory>("services/categories/", body),
  updateCategory: (id: Id, body: Partial<ServiceCategory>) => api.patchWrapped<ServiceCategory>(`services/categories/${id}/`, body),
  deleteCategory: (id: Id) => api.deleteWrapped(`services/categories/${id}/`),
  list: (params?: Record<string, string | number>) => api.getPage<Service>("services/", { params }),
  get: (id: Id) => api.getWrapped<Service>(`services/${id}/`),
  create: (body: Partial<Service>) => api.postWrapped<Service>("services/", body),
  update: (id: Id, body: Partial<Service>) => api.patchWrapped<Service>(`services/${id}/`, body),
  delete: (id: Id) => api.deleteWrapped(`services/${id}/`),
  options: (serviceId: Id) => api.getWrapped<ServiceOption[]>(`services/${serviceId}/options/`),
  createOption: (serviceId: Id, body: Partial<ServiceOption>) => api.postWrapped<ServiceOption>(`services/${serviceId}/options/`, body),
  updateOption: (id: Id, body: Partial<ServiceOption>) => api.patchWrapped<ServiceOption>(`services/options/${id}/`, body),
  deleteOption: (id: Id) => api.deleteWrapped(`services/options/${id}/`),
  configureMaterialOptions: (
    serviceId: Id,
    body: {
      material_category: Id;
      option_name: string;
      option_key?: string;
      print_mode_option_name?: string;
      print_mode_option_key?: string;
      print_modes?: Array<{ label: string; value?: string }>;
      quantity_used_per_unit: string;
      usage_basis: string;
      choices: Array<{ material: Id; price: string; mode_prices?: Array<{ mode: string; price: string }> }>;
    },
  ) => api.postWrapped<Service>(`services/${serviceId}/configure-material-options/`, body),
  materialUsages: (serviceId: Id) => api.getWrapped<ServiceMaterialUsage[]>(`services/${serviceId}/material-usages/`),
  createMaterialUsage: (serviceId: Id, body: Partial<ServiceMaterialUsage>) =>
    api.postWrapped<ServiceMaterialUsage>(`services/${serviceId}/material-usages/`, body),
  updateMaterialUsage: (id: Id, body: Partial<ServiceMaterialUsage>) =>
    api.patchWrapped<ServiceMaterialUsage>(`services/material-usages/${id}/`, body),
  deleteMaterialUsage: (id: Id) => api.deleteWrapped(`services/material-usages/${id}/`),
  calculatePrice: (body: {
    service_id: Id;
    quantity: number;
    options: Record<string, string | number | boolean>;
    discount_type?: string;
    discount_value?: number;
    rush_fee?: number;
    custom_price?: number;
  }) => api.postWrapped<PriceCalculation>("services/calculate-price/", body),
};

export const salesApi = {
  list: (params?: Record<string, string | number>) => api.getPage<Sale>("sales/", { params }),
  draft: async () => {
    const page = await api.getPage<Sale>("sales/", { params: { status: "draft", page_size: 1, ordering: "-created_at" } });
    return page.results[0] ?? null;
  },
  get: (id: Id) => api.getWrapped<Sale>(`sales/${id}/`),
  create: (body?: Partial<Sale>) => api.postWrapped<Sale>("sales/", body ?? {}),
  update: (id: Id, body: Partial<Sale>) => api.patchWrapped<Sale>(`sales/${id}/`, body),
  cancel: (id: Id) => api.postWrapped<Sale>(`sales/${id}/cancel/`),
  recalculate: (id: Id) => api.postWrapped<Sale>(`sales/${id}/recalculate/`),
  addItem: (saleId: Id, body: Partial<Sale["items"][number]> & { service_id: Id }) =>
    api.postWrapped<Sale["items"][number]>(`sales/${saleId}/items/`, body),
  updateItem: (saleId: Id, itemId: Id, body: Partial<Sale["items"][number]>) =>
    api.patchWrapped<Sale["items"][number]>(`sales/${saleId}/items/${itemId}/`, body),
  removeItem: (saleId: Id, itemId: Id, reason?: string) =>
    api.deleteWrapped(`sales/${saleId}/items/${itemId}/`, { data: { reason } }),
  itemVoidRequest: (saleId: Id, itemId: Id, body: { reason: string }) =>
    api.postWrapped<VoidRequest>(`sales/${saleId}/items/${itemId}/void-request/`, body),
  addPayment: (saleId: Id, body: Partial<Payment>) => api.postWrapped<Payment>(`sales/${saleId}/payments/`, body),
  complete: (saleId: Id) => api.postWrapped<Sale>(`sales/${saleId}/complete/`),
  stockRequirements: (saleId: Id) => api.getWrapped<StockRequirements>(`sales/${saleId}/stock-requirements/`),
  checkout: (saleId: Id, payments: Array<Partial<Payment>>) => api.postWrapped<Sale>(`sales/${saleId}/checkout/`, { payments }),
  voidRequest: (saleId: Id, body: Partial<VoidRequest>) => api.postWrapped<VoidRequest>(`sales/${saleId}/void-request/`, body),
  refundRequest: (saleId: Id, body: Partial<Refund>) => api.postWrapped<Refund>(`sales/${saleId}/refund-request/`, body),
  receipt: (saleId: Id) => api.getWrapped<Receipt>(`sales/${saleId}/receipt/`),
  reprint: (saleId: Id) => api.postWrapped<Receipt>(`sales/${saleId}/receipt/reprint/`),
  receiptPdfUrl: (saleId: Id) => api.downloadUrl(`sales/${saleId}/receipt/pdf/`),
};

export const customersApi = {
  list: (params?: Record<string, string | number>) => api.getPage<Customer>("customers/", { params }),
  create: (body: Partial<Customer>) => api.postWrapped<Customer>("customers/", body),
  update: (id: Id, body: Partial<Customer>) => api.patchWrapped<Customer>(`customers/${id}/`, body),
  delete: (id: Id) => api.deleteWrapped(`customers/${id}/`),
  sales: (id: Id) => api.getWrapped<Sale[]>(`customers/${id}/sales/`),
};

export const inventoryApi = {
  categories: (params?: Record<string, string | number>) => api.getPage<MaterialCategory>("inventory/categories/", { params }),
  createCategory: (body: Partial<MaterialCategory>) => api.postWrapped<MaterialCategory>("inventory/categories/", body),
  deleteCategory: (id: Id) => api.deleteWrapped(`inventory/categories/${id}/`),
  materials: (params?: Record<string, string | number>) => api.getPage<Material>("inventory/materials/", { params }),
  createMaterial: (body: Partial<Material>) => api.postWrapped<Material>("inventory/materials/", body),
  updateMaterial: (id: Id, body: Partial<Material>) => api.patchWrapped<Material>(`inventory/materials/${id}/`, body),
  deleteMaterial: (id: Id) => api.deleteWrapped(`inventory/materials/${id}/`),
  stockAction: (id: Id, action: "add-stock" | "remove-stock" | "adjust-stock", body: { quantity: number; reason: string; reference?: string }) =>
    api.postWrapped<StockMovement>(`inventory/materials/${id}/${action}/`, body),
  movements: (params?: Record<string, string | number>) => api.getPage<StockMovement>("inventory/stock-movements/", { params }),
  lowStock: () => api.getPage<Material>("inventory/low-stock/"),
  outOfStock: () => api.getPage<Material>("inventory/out-of-stock/"),
};

export const approvalsApi = {
  voids: (params?: Record<string, string | number>) => api.getPage<VoidRequest>("void-requests/", { params }),
  approveVoid: (id: Id, admin_note: string) => api.postWrapped<VoidRequest>(`void-requests/${id}/approve/`, { admin_note }),
  denyVoid: (id: Id, admin_note: string) => api.postWrapped<VoidRequest>(`void-requests/${id}/deny/`, { admin_note }),
  refunds: (params?: Record<string, string | number>) => api.getPage<Refund>("refunds/", { params }),
  approveRefund: (id: Id) => api.postWrapped<Refund>(`refunds/${id}/approve/`),
  denyRefund: (id: Id) => api.postWrapped<Refund>(`refunds/${id}/deny/`),
};

export const reports = [
  "daily-sales",
  "weekly-sales",
  "monthly-sales",
  "yearly-sales",
  "profit",
  "inventory-usage",
  "top-services",
  "payment-methods",
  "cashier-sales",
  "customers",
  "voids-refunds",
  "discounts",
  "tax",
] as const;

export const reportsApi = {
  get: (report: (typeof reports)[number], params?: Record<string, string>) =>
    api.getWrapped<{ title: string; rows: Array<Array<string | number>> }>(`reports/${report}/`, { params }),
  exportUrl: (report: string, format: "csv" | "xlsx" | "pdf", params?: Record<string, string>) => {
    const query = new URLSearchParams({ ...(params ?? {}), format }).toString();
    return api.downloadUrl(`reports/${report}/?${query}`);
  },
};

export const activityApi = {
  logs: (params?: Record<string, string | number>) => api.getPage<ActivityLog>("activity/logs/", { params }),
};

export const paymentsApi = {
  list: (params?: Record<string, string | number>) => api.getPage<Payment>("payments/", { params }),
};

export const settingsApi = {
  get: () => api.getWrapped<StoreSettings>("store/settings/"),
  update: (body: Partial<StoreSettings> | FormData) =>
    api.patchWrapped<StoreSettings>("store/settings/", body, body instanceof FormData ? { headers: { "Content-Type": "multipart/form-data" } } : undefined),
};

export const backupsApi = {
  list: () => api.getPage<BackupRecord>("backups/"),
  create: () => api.postWrapped<BackupRecord>("backups/create/"),
  restore: (id: Id, confirmation_token: string) => api.postWrapped<BackupRecord>(`backups/${id}/restore/`, { confirmation_token }),
  downloadUrl: (id: Id) => api.downloadUrl(`backups/${id}/download/`),
};

export function pageItems<T>(page: Page<T> | undefined) {
  return page?.results ?? [];
}
