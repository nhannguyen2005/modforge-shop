export type UserRole = 'admin' | 'user';
export type UserStatus = 'active' | 'banned';

export type ProductCategory = 'tool_mmo' | 'mod_game' | 'script_auto' | 'utility';
export type ToolStatus = 'undetected' | 'updating' | 'maintenance';

export type DepositStatus = 'pending' | 'approved' | 'rejected';
export type OrderStatus = 'completed' | 'refunded';
export type TransactionType =
  | 'deposit'
  | 'purchase'
  | 'refund'
  | 'admin_credit'
  | 'admin_debit';

export type CouponDiscountType = 'percent' | 'fixed';
export type ChangelogKind = 'added' | 'improved' | 'fixed';

/** Discriminated union for async mutations — guarantees type narrowing on `ok`. */
export type ActionResult<T = undefined> =
  | (T extends undefined
      ? { readonly ok: true }
      : { readonly ok: true; readonly data: T })
  | { readonly ok: false; readonly message: string };

/** Exhaustiveness helper for union switches. */
export function assertNever(value: never): never {
  throw new Error(`Unhandled discriminated union case: ${String(value)}`);
}

export interface UserProfile {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly role: UserRole;
  readonly status: UserStatus;
  readonly balance: number;
  readonly createdAt: string;
  readonly lastActiveAt: string;
}

export interface ChangelogEntry {
  readonly type: ChangelogKind;
  readonly text: string;
}

export interface ProductRelease {
  readonly id: string;
  readonly productId: string;
  readonly version: string;
  readonly releaseNotes: string;
  readonly changes: readonly ChangelogEntry[];
  readonly fileName: string;
  readonly fileSize: string;
  readonly fileUrl: string;
  readonly sha256: string;
  readonly isLatest: boolean;
  readonly releasedAt: string;
}

export interface Product {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly shortDescription: string;
  readonly description: string;
  readonly category: ProductCategory;
  readonly platform: string;
  readonly targetName: string;
  readonly price: number;
  readonly originalPrice?: number;
  readonly status: ToolStatus;
  readonly statusNote?: string;
  readonly isFeatured: boolean;
  readonly isPublished: boolean;
  readonly coverUrl: string;
  readonly currentVersion: string;
  readonly totalDownloads: number;
  readonly requirements: string;
  readonly features: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface Coupon {
  readonly id: string;
  readonly code: string;
  readonly description: string;
  readonly discountType: CouponDiscountType;
  readonly discountValue: number;
  readonly minOrderAmount: number;
  readonly maxDiscountAmount?: number;
  readonly maxUses: number;
  readonly usedCount: number;
  readonly expiresAt: string;
  readonly isActive: boolean;
  readonly createdAt: string;
}

export interface OrderItem {
  readonly id: string;
  readonly productId: string;
  readonly productName: string;
  readonly productSlug: string;
  readonly category: ProductCategory;
  readonly priceAtPurchase: number;
  readonly versionAtPurchase: string;
}

export interface Order {
  readonly id: string;
  readonly orderCode: string;
  readonly userId: string;
  readonly userEmail: string;
  readonly userName: string;
  readonly subtotal: number;
  readonly discountAmount: number;
  readonly totalAmount: number;
  readonly couponCode?: string;
  readonly status: OrderStatus;
  readonly items: readonly OrderItem[];
  readonly createdAt: string;
}

export interface LibraryEntry {
  readonly id: string;
  readonly userId: string;
  readonly productId: string;
  readonly orderId: string;
  readonly unlockedAt: string;
}

export interface DepositRequest {
  readonly id: string;
  readonly depositCode: string;
  readonly userId: string;
  readonly userEmail: string;
  readonly userName: string;
  readonly amount: number;
  readonly bankCode: string;
  readonly accountNo: string;
  readonly transferContent: string;
  readonly status: DepositStatus;
  readonly note?: string;
  readonly processedBy?: string;
  readonly processedAt?: string;
  readonly createdAt: string;
}

export interface WalletTransaction {
  readonly id: string;
  readonly userId: string;
  readonly userEmail: string;
  readonly userName: string;
  readonly type: TransactionType;
  readonly amount: number;
  readonly balanceBefore: number;
  readonly balanceAfter: number;
  readonly referenceCode: string;
  readonly note: string;
  readonly createdAt: string;
}

export interface ShopSettings {
  readonly brandName: string;
  readonly tagline: string;
  readonly bankCode: string;
  readonly bankName: string;
  readonly accountNo: string;
  readonly accountName: string;
  readonly transferPrefix: string;
  readonly supportTelegram: string;
  readonly supportDiscord: string;
  readonly announcement: string;
}

export interface AppDatabase {
  readonly users: readonly UserProfile[];
  readonly products: readonly Product[];
  readonly releases: readonly ProductRelease[];
  readonly coupons: readonly Coupon[];
  readonly orders: readonly Order[];
  readonly library: readonly LibraryEntry[];
  readonly deposits: readonly DepositRequest[];
  readonly transactions: readonly WalletTransaction[];
  readonly settings: ShopSettings;
}

/** Discriminated union for coupon validation results. */
export type CouponValidationResult =
  | {
      readonly valid: true;
      readonly coupon: Coupon;
      readonly discountAmount: number;
      readonly message: string;
    }
  | {
      readonly valid: false;
      readonly discountAmount: 0;
      readonly message: string;
    };
