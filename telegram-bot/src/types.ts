export type ProductCategory = 'tool_mmo' | 'mod_game' | 'script_auto' | 'utility';
export type ToolStatus = 'undetected' | 'updating' | 'maintenance';
export type DepositStatus = 'pending' | 'approved' | 'rejected';

export interface BotShopSettings {
  readonly brandName: string;
  readonly bankCode: string;
  readonly bankName: string;
  readonly accountNo: string;
  readonly accountName: string;
  readonly transferPrefix: string;
  readonly supportTelegram: string;
  readonly supportDiscord: string;
}

export interface BotProduct {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly shortDescription: string;
  readonly category: ProductCategory;
  readonly platform: string;
  readonly targetName: string;
  readonly price: number;
  readonly originalPrice?: number;
  readonly status: ToolStatus;
  readonly statusNote?: string;
  readonly currentVersion: string;
  readonly features: readonly string[];
  readonly updatedAt: string;
}

export interface BotRelease {
  readonly id: string;
  readonly productId: string;
  readonly version: string;
  readonly releaseNotes: string;
  readonly fileName: string;
  readonly fileSize: string;
  readonly sha256: string;
  readonly releasedAt: string;
}

export interface BotCoupon {
  readonly code: string;
  readonly description: string;
  readonly discountType: 'percent' | 'fixed';
  readonly discountValue: number;
  readonly minOrderAmount: number;
  readonly maxDiscountAmount?: number;
  readonly expiresAt: string;
  readonly isActive: boolean;
}

export interface BotUserProfile {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly role: 'admin' | 'user';
  readonly status: 'active' | 'banned';
  readonly balance: number;
  readonly telegramChatId?: number;
}

export interface BotOrderSummary {
  readonly id: string;
  readonly orderCode: string;
  readonly userId: string;
  readonly userEmail: string;
  readonly userName: string;
  readonly totalAmount: number;
  readonly discountAmount: number;
  readonly couponCode?: string;
  readonly status: 'completed' | 'refunded';
  readonly items: readonly { productName: string; versionAtPurchase: string }[];
  readonly createdAt: string;
}

export interface BotDeposit {
  readonly id: string;
  readonly depositCode: string;
  readonly userId: string;
  readonly userEmail: string;
  readonly userName: string;
  readonly userTelegramChatId?: number;
  readonly amount: number;
  readonly bankCode: string;
  readonly accountNo: string;
  readonly transferContent: string;
  readonly status: DepositStatus;
  readonly note?: string;
  readonly createdAt: string;
}

export interface SupportTicket {
  readonly id: string;
  readonly ticketCode: string;
  readonly telegramChatId: number;
  readonly telegramUsername: string;
  readonly message: string;
  readonly status: 'open' | 'answered';
  readonly createdAt: string;
}

export interface AdminDashboardStats {
  readonly totalRevenue: number;
  readonly totalApprovedDeposits: number;
  readonly completedOrders: number;
  readonly pendingDepositsCount: number;
  readonly pendingDepositsAmount: number;
  readonly totalUsers: number;
  readonly undetectedCount: number;
  readonly updatingCount: number;
  readonly maintenanceCount: number;
}

export type BotActionResult<T = undefined> =
  | (T extends undefined ? { readonly ok: true } : { readonly ok: true; readonly data: T })
  | { readonly ok: false; readonly message: string };

