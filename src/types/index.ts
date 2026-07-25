export type Role = "owner" | "crew" | "kasir";

export interface Tenant {
  id: string;
  businessName: string;
  businessType: string;
  createdAt: string;
}

export interface User {
  id: string;
  tenantId: string;
  name: string;
  username: string;
  role: Role;
  pin: string;
  email?: string;
  phone?: string;
}

export interface Category {
  id: string;
  tenantId: string;
  name: string;
}

export interface Product {
  id: string;
  tenantId: string;
  name: string;
  categoryId: string;
  price: number;
  cost: number;
  stock: number;
  sku?: string;
  image?: string;
  active: boolean;
  recipe: RecipeItem[];
}

export interface RecipeItem {
  ingredientId: string;
  qty: number; // kebutuhan per 1 porsi produk
}

export interface Ingredient {
  id: string;
  tenantId: string;
  name: string;
  unit: string; // satuan, mis. pcs, gr, ml, liter
  stock: number;
  cost: number; // harga beli per unit
  lowStock: number; // ambang batas stok menipis
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
  note?: string;
}

export type PaymentMethod = "cash" | "card" | "ewallet" | "qris";

export interface Payment {
  method: PaymentMethod;
  amount: number;
}

export type OrderStatus = "open" | "paid" | "void";

export type CashTransactionType = "kas_awal" | "pemasukan" | "pengeluaran";

export interface CashTransaction {
  id: string;
  tenantId: string;
  type: CashTransactionType;
  amount: number;
  description: string;
  userId: string;
  createdAt: string;
}

export interface Order {
  id: string;
  tenantId: string;
  number: string;
  items: CartItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  payments: Payment[];
  status: OrderStatus;
  cashierId: string;
  createdAt: string;
}

export const BUSINESS_TYPES = [
  "Food & Beverage",
  "Retail / Toko",
  "Kafe / Coffee Shop",
  "Restoran",
  "Jasa",
  "Lainnya",
];

export interface TenantSettings {
  tenantId: string;
  // Profil usaha
  businessName: string;
  businessType: string;
  address: string;
  phone: string;
  email: string;
  logo: string; // data URL, boleh kosong
  // Transaksi
  currencySymbol: string;
  taxEnabled: boolean;
  taxRate: number; // persen, mis. 11
  taxInclusive: boolean;
  // Metode bayar aktif
  paymentMethods: Record<PaymentMethod, boolean>;
  // Struk
  receiptHeader: string;
  receiptFooter: string;
  showLogoOnReceipt: boolean;
  // Tampilan
  themeColor: string; // hex brand
}

export const THEME_PRESETS: { name: string; color: string }[] = [
  { name: "Hijau Tua", color: "#15803d" },
  { name: "Hijau Hutan", color: "#0f5132" },
  { name: "Toska", color: "#0f766e" },
  { name: "Biru Laut", color: "#0369a1" },
  { name: "Ungu", color: "#6d28d9" },
  { name: "Merah", color: "#b91c1c" },
  { name: "Oranye", color: "#c2410c" },
  { name: "Coklat", color: "#78350f" },
];

export function defaultSettings(
  tenantId: string,
  businessName: string,
  businessType: string
): TenantSettings {
  return {
    tenantId,
    businessName,
    businessType,
    address: "",
    phone: "",
    email: "",
    logo: "",
    currencySymbol: "Rp",
    taxEnabled: false,
    taxRate: 11,
    taxInclusive: false,
    paymentMethods: { cash: true, qris: true, card: true, ewallet: true },
    receiptHeader: businessName,
    receiptFooter: "Terima kasih atas kunjungan Anda!",
    showLogoOnReceipt: true,
    themeColor: "#15803d",
  };
}
