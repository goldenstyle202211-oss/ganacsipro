import {
  Brand, Category, Customer, CustomerGroup, Product, Supplier, Unit, WholesalePackUnit,
} from '@/src/types/store';

export const SEED_CATEGORIES: Category[] = [
  { id: 'cat-groceries', name: 'Groceries', emoji: '🍚', parentId: null },
  { id: 'cat-beverages', name: 'Beverages', emoji: '🥤', parentId: null },
  { id: 'cat-dairy', name: 'Dairy & Chilled', emoji: '🥛', parentId: null },
  { id: 'cat-household', name: 'Household', emoji: '🧼', parentId: null },
  { id: 'cat-personal', name: 'Personal Care', emoji: '🪥', parentId: null },
  { id: 'cat-snacks', name: 'Snacks', emoji: '🍪', parentId: null },
  { id: 'cat-electronics', name: 'Electronics', emoji: '💡', parentId: null },
  { id: 'cat-building', name: 'Building Materials', emoji: '🧱', parentId: null },
];

export const SEED_BRANDS: Brand[] = [
  { id: 'br-house', name: 'House Brand', country: 'Somaliland', status: 'active' },
  { id: 'br-royal', name: 'Royal Pearl', country: 'UAE', status: 'active' },
  { id: 'br-alnoor', name: 'Al-Noor', country: 'Kenya', status: 'active' },
  { id: 'br-tayo', name: 'Tayo Foods', country: 'Somaliland', status: 'active' },
];

export const SEED_UNITS: Unit[] = [
  { id: 'u-pc', name: 'Piece', short: 'pc', factor: 1, unitCategory: 'Count', status: 'active' },
  { id: 'u-kg', name: 'Kilogram', short: 'kg', factor: 1, unitCategory: 'Weight', status: 'active' },
  { id: 'u-g', name: 'Gram', short: 'g', factor: 1, unitCategory: 'Weight', status: 'active' },
  { id: 'u-ltr', name: 'Liter', short: 'ltr', factor: 1, unitCategory: 'Volume', status: 'active' },
  { id: 'u-ml', name: 'Milliliter', short: 'ml', factor: 1, unitCategory: 'Volume', status: 'active' },
  { id: 'u-bag', name: 'Bag', short: 'bag', factor: 1, unitCategory: 'Bulk', status: 'active' },
  { id: 'u-m', name: 'Meter', short: 'm', factor: 1, unitCategory: 'Length', status: 'active' },
];

export const SEED_WHOLESALE_PACK_UNITS: WholesalePackUnit[] = [
  { id: 'wp-ctn', name: 'Carton', short: 'ctn', unitCategory: 'Wholesale Packaging', baseUnitShort: 'pc', factor: 24, status: 'active' },
  { id: 'wp-box', name: 'Box', short: 'box', unitCategory: 'Wholesale Packaging', baseUnitShort: 'pc', factor: 12, status: 'active' },
  { id: 'wp-pack', name: 'Pack', short: 'pack', unitCategory: 'Packaging', baseUnitShort: 'pc', factor: 6, status: 'active' },
  { id: 'wp-dz', name: 'Dozen', short: 'dz', unitCategory: 'Packaging', baseUnitShort: 'pc', factor: 12, status: 'active' },
  { id: 'wp-sack', name: 'Sack', short: 'sack', unitCategory: 'Bulk Packaging', baseUnitShort: 'kg', factor: 50, status: 'active' },
  { id: 'wp-plt', name: 'Pallet', short: 'plt', unitCategory: 'Wholesale Packaging', baseUnitShort: 'pc', factor: 120, status: 'active' },
];

export const SEED_PRODUCTS: Product[] = [];

export const SEED_CUSTOMER_GROUPS: CustomerGroup[] = [
  { id: 'cg-walkin', name: 'Retail Walk-in', discount: 0, color: '#FF5A00' },
  { id: 'cg-vip', name: 'VIP Regular', discount: 5, color: '#16A36A' },
  { id: 'cg-wholesale', name: 'Wholesale & B2B', discount: 10, color: '#0891B2' },
  { id: 'cg-horeca', name: 'Hotels & Restaurants', discount: 8, color: '#F5A209' },
];

export const SEED_CUSTOMERS: Customer[] = [];

export const SEED_SUPPLIERS: Supplier[] = [];
