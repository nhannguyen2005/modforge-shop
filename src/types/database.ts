import type {
  ChangelogEntry,
  CouponDiscountType,
  DepositStatus,
  OrderStatus,
  ProductCategory,
  ToolStatus,
  TransactionType,
  UserRole,
  UserStatus,
} from './index';

/**
 * Strongly-typed Supabase PostgreSQL table row shapes matching `supabase/schema.sql`.
 * Eliminates implicit `any` during remote data hydration and write operations.
 */
export interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  status: UserStatus;
  balance: number | string;
  created_at: string;
  last_active_at: string | null;
}

export interface ProductRow {
  id: string;
  slug: string;
  name: string;
  short_description: string;
  description: string;
  category: ProductCategory;
  platform: string;
  target_name: string;
  price: number | string;
  original_price: number | string | null;
  status: ToolStatus;
  status_note: string | null;
  is_featured: boolean;
  is_published: boolean;
  cover_url: string;
  current_version: string;
  total_downloads: number;
  requirements: string;
  features: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface ProductReleaseRow {
  id: string;
  product_id: string;
  version: string;
  release_notes: string;
  changes: ChangelogEntry[] | null;
  file_name: string;
  file_size: string;
  file_url: string;
  sha256: string;
  is_latest: boolean;
  released_at: string;
}

export interface CouponRow {
  id: string;
  code: string;
  description: string;
  discount_type: CouponDiscountType;
  discount_value: number | string;
  min_order_amount: number | string;
  max_discount_amount: number | string | null;
  max_uses: number;
  used_count: number;
  expires_at: string;
  is_active: boolean;
  created_at: string;
}

export interface OrderRow {
  id: string;
  order_code: string;
  user_id: string;
  subtotal: number | string;
  discount_amount: number | string;
  total_amount: number | string;
  coupon_code: string | null;
  status: OrderStatus;
  created_at: string;
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  product_slug: string;
  category: ProductCategory;
  price_at_purchase: number | string;
  version_at_purchase: string;
}

export interface UserLibraryRow {
  id: string;
  user_id: string;
  product_id: string;
  order_id: string;
  unlocked_at: string;
}

export interface DepositRequestRow {
  id: string;
  deposit_code: string;
  user_id: string;
  amount: number | string;
  bank_code: string;
  account_no: string;
  transfer_content: string;
  status: DepositStatus;
  note: string | null;
  processed_by: string | null;
  processed_at: string | null;
  created_at: string;
}

export interface WalletTransactionRow {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: number | string;
  balance_before: number | string;
  balance_after: number | string;
  reference_code: string;
  note: string;
  created_at: string;
}

export interface ShopSettingsRow {
  id: number;
  brand_name: string;
  tagline: string;
  bank_code: string;
  bank_name: string;
  account_no: string;
  account_name: string;
  transfer_prefix: string;
  support_telegram: string;
  support_discord: string;
  announcement: string;
}

