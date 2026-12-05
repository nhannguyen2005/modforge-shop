import React, { createContext, use, useCallback, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  createEmptyDatabase,
  fetchSupabaseDatabase,
  triggerReleaseDownload,
  uploadReleaseArchive,
  type UploadedReleaseMetadata,
} from '../services/dataService';
import {
  formatVND,
  isSafeStoragePath,
  MAX_DEPOSIT_AMOUNT,
  MIN_DEPOSIT_AMOUNT,
  randomAlphanumeric,
  sanitizeFileName,
  slugify,
  toSafeAssetUrl,
  toSafeExternalUrl,
} from '../lib/format';
import { useToasts } from './ToastContext';
import type {
  ActionResult,
  AppDatabase,
  ChangelogEntry,
  CouponValidationResult,
  Product,
  ProductCategory,
  ProductRelease,
  ShopSettings,
  ToolStatus,
  UserProfile,
  UserRole,
} from '../types';

export interface ProductFormInput {
  name: string;
  slug?: string;
  shortDescription: string;
  description: string;
  category: ProductCategory;
  platform: string;
  targetName: string;
  price: number;
  originalPrice?: number;
  status: ToolStatus;
  statusNote?: string;
  isFeatured: boolean;
  isPublished: boolean;
  coverUrl: string;
  requirements: string;
  features: string[];
}

export interface ReleaseFormInput {
  version: string;
  releaseNotes: string;
  changes: ChangelogEntry[];
  fileName: string;
  fileSize: string;
  fileUrl: string;
  sha256: string;
}

export interface CouponFormInput {
  code: string;
  description: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number;
  maxUses: number;
  expiresAt: string;
  isActive: boolean;
}

interface CartContextValue {
  readonly cartProductIds: readonly string[];
  readonly cartProductIdSet: ReadonlySet<string>;
  readonly isCartOpen: boolean;
  readonly setCartOpen: (open: boolean) => void;
  readonly addToCart: (productId: string) => void;
  readonly removeFromCart: (productId: string) => void;
  readonly clearCart: () => void;
}

interface AppContextValue {
  readonly db: AppDatabase;
  readonly isConfigured: boolean;
  readonly loading: boolean;
  readonly syncError: string | null;
  readonly currentUser: UserProfile | null;
  readonly ownedProductIds: ReadonlySet<string>;
  readonly productByIdMap: ReadonlyMap<string, Product>;
  readonly releasesByProductIdMap: ReadonlyMap<string, readonly ProductRelease[]>;
  readonly refreshData: () => Promise<void>;

  // Auth
  readonly login: (email: string, password: string) => Promise<ActionResult>;
  readonly register: (
    fullName: string,
    email: string,
    password: string,
  ) => Promise<ActionResult>;
  readonly resetPassword: (email: string) => Promise<ActionResult>;
  readonly logout: () => Promise<void>;

  // Checkout & Coupons
  readonly validateCoupon: (code: string, subtotal: number) => CouponValidationResult;
  readonly checkoutWithWallet: (
    productIds: readonly string[],
    couponCode?: string,
  ) => Promise<ActionResult>;

  // Wallet, Telegram Link & Downloads
  readonly createDepositRequest: (amount: number, transferContent: string) => Promise<ActionResult>;
  readonly generateTelegramLinkCode: () => Promise<
    ActionResult<{ readonly code: string; readonly expiresAt: string }>
  >;
  readonly downloadRelease: (productId: string, releaseId?: string) => Promise<void>;

  // Admin: Products, Releases & Tool Status
  readonly saveProduct: (input: ProductFormInput, existingId?: string) => Promise<ActionResult>;
  readonly deleteProduct: (productId: string) => Promise<void>;
  readonly updateToolStatus: (
    productId: string,
    status: ToolStatus,
    statusNote?: string,
  ) => Promise<void>;
  readonly uploadReleaseFile: (
    productSlug: string,
    version: string,
    file: File,
  ) => Promise<ActionResult<UploadedReleaseMetadata>>;
  readonly publishRelease: (productId: string, input: ReleaseFormInput) => Promise<ActionResult>;
  readonly deleteRelease: (releaseId: string) => Promise<void>;

  // Admin: Deposits & Orders
  readonly approveDeposit: (depositId: string, note?: string) => Promise<ActionResult>;
  readonly rejectDeposit: (depositId: string, reason: string) => Promise<ActionResult>;
  readonly refundOrder: (orderId: string, reason?: string) => Promise<ActionResult>;

  // Admin: Users
  readonly adjustUserBalance: (
    userId: string,
    delta: number,
    note: string,
  ) => Promise<ActionResult>;
  readonly toggleUserBan: (userId: string) => Promise<void>;
  readonly updateUserRole: (userId: string, role: UserRole) => Promise<void>;

  // Admin: Coupons & Settings
  readonly saveCoupon: (input: CouponFormInput, existingId?: string) => Promise<ActionResult>;
  readonly toggleCouponActive: (couponId: string) => Promise<void>;
  readonly deleteCoupon: (couponId: string) => Promise<void>;
  readonly updateSettings: (next: Partial<ShopSettings>) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);
const CartContext = createContext<CartContextValue | null>(null);

const NOT_CONFIGURED_MSG =
  'Hệ thống chưa được kết nối Supabase. Vui lòng thiết lập VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY.';

export const AppProvider: React.FC<{ readonly children: React.ReactNode }> = ({ children }) => {
  const { pushToast } = useToasts();
  const [db, setDb] = useState<AppDatabase>(() => createEmptyDatabase());
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [syncError, setSyncError] = useState<string | null>(
    isSupabaseConfigured ? null : NOT_CONFIGURED_MSG,
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [cartProductIds, setCartProductIds] = useState<string[]>([]);
  const [isCartOpen, setCartOpen] = useState(false);

  const syncFromSupabase = useCallback(async (knownUserId?: string | null) => {
    if (!isSupabaseConfigured || !supabase) {
      setSyncError(NOT_CONFIGURED_MSG);
      setLoading(false);
      return;
    }

    let uid = knownUserId;
    if (uid === undefined) {
      const { data: sessionData } = await supabase.auth.getSession();
      uid = sessionData.session?.user?.id ?? null;
    }

    const result = await fetchSupabaseDatabase(Boolean(uid));
    if (result.data) {
      setDb(result.data);
      setCurrentUserId(uid);
      setSyncError(null);
    } else {
      setSyncError(result.error ?? 'Không thể đồng bộ dữ liệu từ máy chủ.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    void syncFromSupabase();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUid = session?.user?.id ?? null;
      setCurrentUserId(nextUid);
      if (!nextUid) {
        setCartProductIds([]);
      }
      void syncFromSupabase(nextUid);
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [syncFromSupabase]);

  const currentUser = useMemo(() => {
    if (!currentUserId) return null;
    return db.users.find((u) => u.id === currentUserId) ?? null;
  }, [db.users, currentUserId]);

  const isActiveAdmin = currentUser?.role === 'admin' && currentUser.status === 'active';

  const ownedProductIds = useMemo<ReadonlySet<string>>(() => {
    if (!currentUser) return new Set<string>();
    return new Set(
      db.library.filter((entry) => entry.userId === currentUser.id).map((entry) => entry.productId),
    );
  }, [db.library, currentUser]);

  const productByIdMap = useMemo<ReadonlyMap<string, Product>>(
    () => new Map(db.products.map((p) => [p.id, p])),
    [db.products],
  );

  const releasesByProductIdMap = useMemo<ReadonlyMap<string, readonly ProductRelease[]>>(() => {
    const grouped = new Map<string, ProductRelease[]>();
    for (const rel of db.releases) {
      const bucket = grouped.get(rel.productId);
      if (bucket) {
        bucket.push(rel);
      } else {
        grouped.set(rel.productId, [rel]);
      }
    }
    for (const list of grouped.values()) {
      list.sort((a, b) => new Date(b.releasedAt).getTime() - new Date(a.releasedAt).getTime());
    }
    return grouped;
  }, [db.releases]);

  const refreshData = useCallback(async () => {
    await syncFromSupabase();
  }, [syncFromSupabase]);

  // Auth
  const login = useCallback(
    async (email: string, password: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase) {
        return { ok: false, message: NOT_CONFIGURED_MSG };
      }
      const normalized = email.trim().toLowerCase();
      if (!normalized || !password) {
        return { ok: false, message: 'Vui lòng nhập đầy đủ email và mật khẩu.' };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalized,
        password,
      });
      if (error || !data.user) {
        return { ok: false, message: error?.message ?? 'Email hoặc mật khẩu không chính xác.' };
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('status')
        .eq('id', data.user.id)
        .maybeSingle<{ status: string }>();

      if (profile?.status === 'banned') {
        await supabase.auth.signOut();
        return { ok: false, message: 'Tài khoản này đã bị quản trị viên khóa.' };
      }

      await syncFromSupabase(data.user.id);
      pushToast({ tone: 'success', title: 'Đăng nhập thành công' });
      return { ok: true };
    },
    [pushToast, syncFromSupabase],
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase) {
        return { ok: false, message: NOT_CONFIGURED_MSG };
      }
      const cleanName = fullName.trim();
      const normalized = email.trim().toLowerCase();
      if (!cleanName || !normalized || password.length < 6) {
        return {
          ok: false,
          message: 'Vui lòng điền họ tên, email hợp lệ và mật khẩu tối thiểu 6 ký tự.',
        };
      }

      const { data, error } = await supabase.auth.signUp({
        email: normalized,
        password,
        options: {
          data: { full_name: cleanName },
          emailRedirectTo: `${window.location.origin}/dang-nhap`,
        },
      });
      if (error) return { ok: false, message: error.message };

      if (data.session?.user) {
        await syncFromSupabase(data.session.user.id);
        pushToast({
          tone: 'success',
          title: 'Tạo tài khoản thành công',
          message: 'Bạn có thể nạp ví VietQR và mua sản phẩm ngay.',
        });
      } else {
        pushToast({
          tone: 'info',
          title: 'Kiểm tra hộp thư xác nhận',
          message: `Đã gửi liên kết xác thực tới ${normalized}. Vui lòng xác nhận email trước khi đăng nhập.`,
        });
      }

      return { ok: true };
    },
    [pushToast, syncFromSupabase],
  );

  const resetPassword = useCallback(
    async (email: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase) {
        return { ok: false, message: NOT_CONFIGURED_MSG };
      }
      const normalized = email.trim().toLowerCase();
      if (!normalized) {
        return { ok: false, message: 'Vui lòng nhập địa chỉ email để khôi phục mật khẩu.' };
      }
      const { error } = await supabase.auth.resetPasswordForEmail(normalized, {
        redirectTo: `${window.location.origin}/dang-nhap`,
      });
      if (error) return { ok: false, message: error.message };
      pushToast({
        tone: 'info',
        title: 'Đã gửi email đặt lại mật khẩu',
        message: 'Kiểm tra hộp thư đến hoặc thư mục Spam để hoàn tất.',
      });
      return { ok: true };
    },
    [pushToast],
  );

  const logout = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setCurrentUserId(null);
    setCartProductIds([]);
    await syncFromSupabase(null);
    pushToast({ tone: 'info', title: 'Đã đăng xuất khỏi phiên làm việc' });
  }, [pushToast, syncFromSupabase]);

  // Cart (isolated context)
  const addToCart = useCallback(
    (productId: string) => {
      const product = productByIdMap.get(productId);
      if (!product) return;
      if (ownedProductIds.has(productId)) {
        pushToast({
          tone: 'info',
          title: 'Bạn đã sở hữu sản phẩm này',
          message: 'Mở Kho Tool đã mua để tải phiên bản mới nhất.',
        });
        return;
      }
      setCartProductIds((prev) => {
        if (prev.includes(productId)) return prev;
        return [...prev, productId];
      });
      setCartOpen(true);
      pushToast({
        tone: 'success',
        title: 'Đã thêm vào giỏ hàng',
        message: `${product.name} (${product.currentVersion})`,
      });
    },
    [ownedProductIds, productByIdMap, pushToast],
  );

  const removeFromCart = useCallback((productId: string) => {
    setCartProductIds((prev) => prev.filter((id) => id !== productId));
  }, []);

  const clearCart = useCallback(() => setCartProductIds([]), []);

  const cartProductIdSet = useMemo<ReadonlySet<string>>(
    () => new Set(cartProductIds),
    [cartProductIds],
  );

  // Coupon preview validation (final enforcement is atomic inside Postgres RPC)
  const validateCoupon = useCallback(
    (rawCode: string, subtotal: number): CouponValidationResult => {
      const code = rawCode.trim().toUpperCase();
      if (!code) {
        return { valid: false, discountAmount: 0, message: 'Nhập mã giảm giá để áp dụng.' };
      }
      if (!currentUser) {
        return {
          valid: false,
          discountAmount: 0,
          message: 'Vui lòng đăng nhập để kiểm tra và áp dụng mã giảm giá.',
        };
      }
      const coupon = db.coupons.find((c) => c.code.toUpperCase() === code);
      if (!coupon) {
        return { valid: false, discountAmount: 0, message: 'Mã giảm giá không tồn tại.' };
      }
      if (!coupon.isActive) {
        return { valid: false, discountAmount: 0, message: 'Mã giảm giá hiện đang tạm ngưng.' };
      }
      if (new Date(coupon.expiresAt).getTime() < Date.now()) {
        return { valid: false, discountAmount: 0, message: 'Mã giảm giá đã hết hạn sử dụng.' };
      }
      if (coupon.usedCount >= coupon.maxUses) {
        return { valid: false, discountAmount: 0, message: 'Mã giảm giá đã hết lượt sử dụng.' };
      }
      if (subtotal < coupon.minOrderAmount) {
        return {
          valid: false,
          discountAmount: 0,
          message: `Đơn tối thiểu ${formatVND(coupon.minOrderAmount)} để dùng mã này.`,
        };
      }

      let discountAmount = 0;
      if (coupon.discountType === 'percent') {
        discountAmount = Math.floor((subtotal * coupon.discountValue) / 100);
        if (coupon.maxDiscountAmount) {
          discountAmount = Math.min(discountAmount, coupon.maxDiscountAmount);
        }
      } else {
        discountAmount = Math.min(subtotal, coupon.discountValue);
      }

      return {
        valid: true,
        coupon,
        discountAmount,
        message: `Áp dụng thành công — giảm ${formatVND(discountAmount)}.`,
      };
    },
    [currentUser, db.coupons],
  );

  const checkoutWithWallet = useCallback(
    async (productIds: readonly string[], couponCode?: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase) {
        return { ok: false, message: NOT_CONFIGURED_MSG };
      }
      if (!currentUser) {
        return { ok: false, message: 'Vui lòng đăng nhập trước khi thanh toán.' };
      }
      if (currentUser.status !== 'active') {
        return { ok: false, message: 'Tài khoản của bạn đang bị khóa.' };
      }

      const idSet = new Set(productIds);
      const itemsToBuy = db.products.filter(
        (p) => idSet.has(p.id) && p.isPublished && !ownedProductIds.has(p.id),
      );
      if (itemsToBuy.length === 0) {
        return { ok: false, message: 'Giỏ hàng không có sản phẩm hợp lệ để thanh toán.' };
      }

      const subtotal = itemsToBuy.reduce((acc, p) => acc + p.price, 0);
      let discountAmount = 0;
      let cleanCouponCode: string | null = null;

      if (couponCode && couponCode.trim()) {
        const res = validateCoupon(couponCode, subtotal);
        if (!res.valid) {
          return { ok: false, message: res.message };
        }
        discountAmount = res.discountAmount;
        cleanCouponCode = res.coupon.code;
      }

      const totalAmount = Math.max(0, subtotal - discountAmount);
      if (currentUser.balance < totalAmount) {
        return {
          ok: false,
          message: `Số dư ví thiếu ${formatVND(totalAmount - currentUser.balance)}. Vui lòng nạp thêm qua VietQR.`,
        };
      }

      const { error } = await supabase.rpc('purchase_products_with_wallet', {
        p_product_ids: itemsToBuy.map((i) => i.id),
        p_coupon_code: cleanCouponCode,
      });
      if (error) return { ok: false, message: error.message };

      setCartProductIds([]);
      setCartOpen(false);
      await syncFromSupabase(currentUser.id);
      pushToast({
        tone: 'success',
        title: 'Thanh toán thành công',
        message: `Đã mở khóa ${itemsToBuy.length} sản phẩm trong Kho Tool của bạn.`,
      });
      return { ok: true };
    },
    [currentUser, db.products, ownedProductIds, pushToast, syncFromSupabase, validateCoupon],
  );

  // Deposits
  const createDepositRequest = useCallback(
    async (amount: number, transferContent: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase) {
        return { ok: false, message: NOT_CONFIGURED_MSG };
      }
      if (!currentUser) {
        return { ok: false, message: 'Vui lòng đăng nhập để nạp tiền vào ví.' };
      }
      if (currentUser.status !== 'active') {
        return { ok: false, message: 'Tài khoản của bạn đang bị khóa, không thể tạo lệnh nạp.' };
      }

      const roundedAmount = Math.round(amount);
      if (!Number.isFinite(roundedAmount) || roundedAmount < MIN_DEPOSIT_AMOUNT) {
        return { ok: false, message: 'Số tiền nạp tối thiểu là 10.000 ₫.' };
      }
      if (roundedAmount > MAX_DEPOSIT_AMOUNT) {
        return {
          ok: false,
          message: `Số tiền nạp tối đa mỗi lệnh là ${formatVND(MAX_DEPOSIT_AMOUNT)}.`,
        };
      }

      const cleanMemo = transferContent.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (cleanMemo.length < 4 || cleanMemo.length > 48) {
        return { ok: false, message: 'Nội dung chuyển khoản không hợp lệ.' };
      }
      if (db.deposits.some((d) => d.status === 'pending' && d.transferContent === cleanMemo)) {
        return {
          ok: false,
          message: `Lệnh nạp với nội dung ${cleanMemo} đã được gửi và đang chờ duyệt.`,
        };
      }

      const depositCode = `DEP-${new Date()
        .toISOString()
        .slice(2, 10)
        .replace(/-/g, '')}-${randomAlphanumeric(4)}`;

      const { error } = await supabase.from('deposit_requests').insert({
        deposit_code: depositCode,
        user_id: currentUser.id,
        amount: roundedAmount,
        bank_code: db.settings.bankCode,
        account_no: db.settings.accountNo,
        transfer_content: cleanMemo,
        status: 'pending',
      });
      if (error) return { ok: false, message: error.message };

      await syncFromSupabase(currentUser.id);
      pushToast({
        tone: 'success',
        title: `Đã gửi lệnh nạp ${depositCode}`,
        message: 'Hệ thống & Admin đang đối soát giao dịch chuyển khoản của bạn.',
      });
      return { ok: true };
    },
    [currentUser, db.deposits, db.settings, pushToast, syncFromSupabase],
  );

  // One-time verification code for Telegram account linking
  const generateTelegramLinkCode = useCallback(async (): Promise<
    ActionResult<{ readonly code: string; readonly expiresAt: string }>
  > => {
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, message: NOT_CONFIGURED_MSG };
    }
    if (!currentUser) {
      return { ok: false, message: 'Vui lòng đăng nhập để tạo mã liên kết Telegram.' };
    }
    if (currentUser.status !== 'active') {
      return { ok: false, message: 'Tài khoản đang bị khóa, không thể liên kết Telegram.' };
    }

    const { data, error } = await supabase.rpc('generate_telegram_link_code');
    if (error || !data || typeof data !== 'object') {
      return {
        ok: false,
        message: error?.message ?? 'Không thể tạo mã xác thực liên kết Telegram.',
      };
    }

    const payload = data as { code?: string; expires_at?: string };
    if (!payload.code || !payload.expires_at) {
      return { ok: false, message: 'Phản hồi mã liên kết không hợp lệ.' };
    }

    pushToast({
      tone: 'success',
      title: 'Đã tạo mã liên kết Telegram',
      message: 'Mã có hiệu lực trong 10 phút và chỉ sử dụng 1 lần.',
    });
    return { ok: true, data: { code: payload.code, expiresAt: payload.expires_at } };
  }, [currentUser, pushToast]);

  // Download release (Signed URL from private Supabase Storage + atomic download counter)
  const downloadRelease = useCallback(
    async (productId: string, releaseId?: string) => {
      if (!isSupabaseConfigured || !supabase) {
        pushToast({ tone: 'error', title: NOT_CONFIGURED_MSG });
        return;
      }
      const product = productByIdMap.get(productId);
      if (!product) return;

      if (!currentUser || currentUser.status !== 'active') {
        pushToast({
          tone: 'error',
          title: 'Không thể tải tệp',
          message: 'Tài khoản chưa đăng nhập hoặc đang bị khóa.',
        });
        return;
      }

      const isAllowed = currentUser.role === 'admin' || ownedProductIds.has(productId);
      if (!isAllowed) {
        pushToast({
          tone: 'warning',
          title: 'Chưa mở khóa sản phẩm',
          message: 'Mua sản phẩm một lần để tải mọi phiên bản trọn đời.',
        });
        return;
      }

      const productReleases = releasesByProductIdMap.get(productId) ?? [];
      const targetRelease = releaseId
        ? productReleases.find((r) => r.id === releaseId)
        : productReleases.find((r) => r.isLatest) ?? productReleases[0];

      if (!targetRelease) {
        pushToast({ tone: 'error', title: 'Chưa có tệp phát hành cho sản phẩm này' });
        return;
      }

      const res = await triggerReleaseDownload(targetRelease);
      if (!res.ok) {
        pushToast({ tone: 'error', title: 'Không thể tải tệp', message: res.message });
        return;
      }

      await supabase.rpc('record_release_download', { p_product_id: productId });
      await syncFromSupabase(currentUser.id);

      pushToast({
        tone: 'success',
        title: `Đang tải ${targetRelease.fileName}`,
        message: `Phiên bản ${targetRelease.version} — Liên kết tải an toàn đã mở.`,
      });
    },
    [
      currentUser,
      ownedProductIds,
      productByIdMap,
      pushToast,
      releasesByProductIdMap,
      syncFromSupabase,
    ],
  );

  // Admin: Products
  const saveProduct = useCallback(
    async (input: ProductFormInput, existingId?: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase) return { ok: false, message: NOT_CONFIGURED_MSG };
      if (!isActiveAdmin) {
        return { ok: false, message: 'Bạn không có quyền quản trị để thực hiện thao tác này.' };
      }

      const cleanName = input.name.trim();
      if (!cleanName) return { ok: false, message: 'Tên sản phẩm không được để trống.' };
      const finalSlug = slugify(input.slug?.trim() || cleanName);
      const safeCoverUrl = toSafeAssetUrl(input.coverUrl);
      const nowIso = new Date().toISOString();

      const payload = {
        slug: finalSlug,
        name: cleanName,
        short_description: input.shortDescription,
        description: input.description,
        category: input.category,
        platform: input.platform,
        target_name: input.targetName,
        price: input.price,
        original_price: input.originalPrice ?? null,
        status: input.status,
        status_note: input.statusNote ?? null,
        is_featured: input.isFeatured,
        is_published: input.isPublished,
        cover_url: safeCoverUrl,
        requirements: input.requirements,
        features: input.features,
        updated_at: nowIso,
      };

      const { error } = existingId
        ? await supabase.from('products').update(payload).eq('id', existingId)
        : await supabase.from('products').insert(payload);

      if (error) return { ok: false, message: error.message };
      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({
        tone: 'success',
        title: existingId ? `Đã cập nhật ${cleanName}` : `Đã tạo sản phẩm ${cleanName}`,
      });
      return { ok: true };
    },
    [currentUser?.id, isActiveAdmin, pushToast, syncFromSupabase],
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (!isSupabaseConfigured || !supabase || !isActiveAdmin) return;
      const { error } = await supabase.from('products').delete().eq('id', productId);
      if (error) {
        pushToast({ tone: 'error', title: 'Không thể xóa sản phẩm', message: error.message });
        return;
      }
      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({ tone: 'info', title: 'Đã xóa sản phẩm khỏi danh mục' });
    },
    [currentUser?.id, isActiveAdmin, pushToast, syncFromSupabase],
  );

  const updateToolStatus = useCallback(
    async (productId: string, status: ToolStatus, statusNote?: string) => {
      if (!isSupabaseConfigured || !supabase || !isActiveAdmin) return;
      const { error } = await supabase
        .from('products')
        .update({ status, status_note: statusNote ?? null, updated_at: new Date().toISOString() })
        .eq('id', productId);

      if (error) {
        pushToast({ tone: 'error', title: 'Cập nhật trạng thái thất bại', message: error.message });
        return;
      }
      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({ tone: 'success', title: 'Đã đồng bộ trạng thái Tool lên cửa hàng' });
    },
    [currentUser?.id, isActiveAdmin, pushToast, syncFromSupabase],
  );

  const uploadReleaseFile = useCallback(
    async (
      productSlug: string,
      version: string,
      file: File,
    ): Promise<ActionResult<UploadedReleaseMetadata>> => {
      if (!isActiveAdmin) {
        return { ok: false, message: 'Bạn không có quyền tải tệp phát hành lên hệ thống.' };
      }
      const res = await uploadReleaseArchive(productSlug, version, file);
      if (res.ok) {
        pushToast({
          tone: 'success',
          title: `Đã tải lên ${res.data.fileName}`,
          message: `Dung lượng ${res.data.fileSize} — đã tự động tính SHA-256.`,
        });
      }
      return res;
    },
    [isActiveAdmin, pushToast],
  );

  const publishRelease = useCallback(
    async (productId: string, input: ReleaseFormInput): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase) return { ok: false, message: NOT_CONFIGURED_MSG };
      if (!isActiveAdmin) {
        return { ok: false, message: 'Bạn không có quyền phát hành phiên bản mới.' };
      }

      const cleanVersion = input.version.trim();
      const cleanFileName = sanitizeFileName(input.fileName.trim());
      if (!cleanVersion || !input.fileName.trim()) {
        return { ok: false, message: 'Vui lòng nhập số phiên bản và tên tệp tải về.' };
      }

      const rawFileUrl = input.fileUrl.trim();
      if (!rawFileUrl) {
        return {
          ok: false,
          message:
            'Vui lòng tải tệp lên Supabase Storage hoặc nhập đường dẫn tệp tải (Storage path / link HTTPS).',
        };
      }

      let safeFileUrl = '';
      const httpsUrl = toSafeExternalUrl(rawFileUrl, '');
      if (httpsUrl) {
        safeFileUrl = httpsUrl;
      } else if (isSafeStoragePath(rawFileUrl)) {
        safeFileUrl = rawFileUrl;
      } else {
        return {
          ok: false,
          message:
            'Đường dẫn tệp không hợp lệ. Chỉ chấp nhận đường dẫn Storage nội bộ (không chứa "..") hoặc link HTTPS.',
        };
      }

      const cleanSha = input.sha256.trim().toLowerCase();
      if (cleanSha && !/^[a-f0-9]{64}$/.test(cleanSha)) {
        return {
          ok: false,
          message: 'Mã băm SHA-256 phải gồm đúng 64 ký tự thập lục phân (0-9, a-f).',
        };
      }

      const nowIso = new Date().toISOString();
      const { error: resetLatestErr } = await supabase
        .from('product_releases')
        .update({ is_latest: false })
        .eq('product_id', productId);
      if (resetLatestErr) return { ok: false, message: resetLatestErr.message };

      const { error: insertErr } = await supabase.from('product_releases').insert({
        product_id: productId,
        version: cleanVersion,
        release_notes: input.releaseNotes.trim(),
        changes: input.changes,
        file_name: cleanFileName,
        file_size: input.fileSize.trim(),
        file_url: safeFileUrl,
        sha256: cleanSha,
        is_latest: true,
        released_at: nowIso,
      });
      if (insertErr) return { ok: false, message: insertErr.message };

      const { error: prodErr } = await supabase
        .from('products')
        .update({ current_version: cleanVersion, updated_at: nowIso })
        .eq('id', productId);
      if (prodErr) return { ok: false, message: prodErr.message };

      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({
        tone: 'success',
        title: `Đã phát hành phiên bản ${cleanVersion}`,
        message: 'Khách hàng đã mua có thể tải bản cập nhật ngay lập tức.',
      });
      return { ok: true };
    },
    [currentUser?.id, isActiveAdmin, pushToast, syncFromSupabase],
  );

  const deleteRelease = useCallback(
    async (releaseId: string) => {
      if (!isSupabaseConfigured || !supabase || !isActiveAdmin) return;
      const { error } = await supabase.from('product_releases').delete().eq('id', releaseId);
      if (error) {
        pushToast({ tone: 'error', title: 'Không thể xóa bản phát hành', message: error.message });
        return;
      }
      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({ tone: 'info', title: 'Đã xóa bản phát hành' });
    },
    [currentUser?.id, isActiveAdmin, pushToast, syncFromSupabase],
  );

  // Admin: Deposits & Orders
  const approveDeposit = useCallback(
    async (depositId: string, note?: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase) return { ok: false, message: NOT_CONFIGURED_MSG };
      if (!isActiveAdmin) {
        return { ok: false, message: 'Không có quyền duyệt yêu cầu nạp tiền.' };
      }

      const target = db.deposits.find((d) => d.id === depositId);
      if (!target || target.status !== 'pending') {
        return { ok: false, message: 'Yêu cầu nạp tiền không ở trạng thái chờ duyệt.' };
      }

      const { error } = await supabase.rpc('approve_deposit', {
        p_deposit_id: depositId,
        p_note: note ?? null,
      });
      if (error) return { ok: false, message: error.message };

      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({ tone: 'success', title: `Đã duyệt lệnh nạp ${target.depositCode}` });
      return { ok: true };
    },
    [currentUser?.id, db.deposits, isActiveAdmin, pushToast, syncFromSupabase],
  );

  const rejectDeposit = useCallback(
    async (depositId: string, reason: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase) return { ok: false, message: NOT_CONFIGURED_MSG };
      if (!isActiveAdmin) {
        return { ok: false, message: 'Không có quyền từ chối yêu cầu nạp tiền.' };
      }

      const target = db.deposits.find((d) => d.id === depositId);
      if (!target || target.status !== 'pending') {
        return { ok: false, message: 'Chỉ có thể từ chối lệnh nạp đang ở trạng thái chờ duyệt.' };
      }

      const cleanReason = reason.trim() || 'Không tìm thấy giao dịch chuyển khoản tương ứng.';
      const { error } = await supabase
        .from('deposit_requests')
        .update({
          status: 'rejected',
          note: cleanReason,
          processed_by: currentUser?.id ?? null,
          processed_at: new Date().toISOString(),
        })
        .eq('id', depositId)
        .eq('status', 'pending');

      if (error) return { ok: false, message: error.message };
      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({ tone: 'info', title: 'Đã từ chối lệnh nạp tiền' });
      return { ok: true };
    },
    [currentUser?.id, db.deposits, isActiveAdmin, pushToast, syncFromSupabase],
  );

  const refundOrder = useCallback(
    async (orderId: string, reason?: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase) return { ok: false, message: NOT_CONFIGURED_MSG };
      if (!isActiveAdmin) {
        return { ok: false, message: 'Không có quyền hoàn tiền đơn hàng.' };
      }

      const order = db.orders.find((o) => o.id === orderId);
      if (!order || order.status === 'refunded') {
        return { ok: false, message: 'Đơn hàng không thể hoàn tiền.' };
      }

      const { error } = await supabase.rpc('refund_order', {
        p_order_id: orderId,
        p_reason: reason ?? null,
      });
      if (error) return { ok: false, message: error.message };

      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({
        tone: 'success',
        title: `Đã hoàn ${formatVND(order.totalAmount)} về ví khách`,
      });
      return { ok: true };
    },
    [currentUser?.id, db.orders, isActiveAdmin, pushToast, syncFromSupabase],
  );

  // Admin: Users
  const adjustUserBalance = useCallback(
    async (userId: string, delta: number, note: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase) return { ok: false, message: NOT_CONFIGURED_MSG };
      if (!isActiveAdmin) {
        return { ok: false, message: 'Không có quyền điều chỉnh số dư.' };
      }
      if (!Number.isFinite(delta) || delta === 0) {
        return { ok: false, message: 'Số tiền điều chỉnh phải khác 0.' };
      }

      const { error } = await supabase.rpc('admin_adjust_balance', {
        p_target_user_id: userId,
        p_delta: delta,
        p_note: note,
      });
      if (error) return { ok: false, message: error.message };

      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({ tone: 'success', title: 'Đã cập nhật số dư khách hàng' });
      return { ok: true };
    },
    [currentUser?.id, isActiveAdmin, pushToast, syncFromSupabase],
  );

  const toggleUserBan = useCallback(
    async (userId: string) => {
      if (!isSupabaseConfigured || !supabase || !isActiveAdmin) return;
      const target = db.users.find((u) => u.id === userId);
      if (!target) return;
      if (target.id === currentUser?.id) {
        pushToast({ tone: 'error', title: 'Không thể tự khóa tài khoản đang đăng nhập' });
        return;
      }

      const nextStatus = target.status === 'active' ? 'banned' : 'active';
      const { error } = await supabase
        .from('profiles')
        .update({ status: nextStatus })
        .eq('id', userId);
      if (error) {
        pushToast({ tone: 'error', title: 'Thao tác thất bại', message: error.message });
        return;
      }

      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({
        tone: nextStatus === 'banned' ? 'warning' : 'success',
        title: nextStatus === 'banned' ? `Đã khóa ${target.fullName}` : `Đã mở khóa ${target.fullName}`,
      });
    },
    [currentUser?.id, db.users, isActiveAdmin, pushToast, syncFromSupabase],
  );

  const updateUserRole = useCallback(
    async (userId: string, role: UserRole) => {
      if (!isSupabaseConfigured || !supabase || !isActiveAdmin) return;
      const target = db.users.find((u) => u.id === userId);
      if (!target) return;
      if (target.id === currentUser?.id && role !== 'admin') {
        pushToast({ tone: 'error', title: 'Không thể tự hạ quyền Admin của chính mình' });
        return;
      }

      const { error } = await supabase.from('profiles').update({ role }).eq('id', userId);
      if (error) {
        pushToast({ tone: 'error', title: 'Cập nhật vai trò thất bại', message: error.message });
        return;
      }

      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({
        tone: 'success',
        title: `Đã đổi vai trò ${target.fullName}`,
        message: role === 'admin' ? 'Đã cấp quyền Quản trị viên.' : 'Đã chuyển về quyền Khách hàng.',
      });
    },
    [currentUser?.id, db.users, isActiveAdmin, pushToast, syncFromSupabase],
  );

  // Admin: Coupons
  const saveCoupon = useCallback(
    async (input: CouponFormInput, existingId?: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase) return { ok: false, message: NOT_CONFIGURED_MSG };
      if (!isActiveAdmin) {
        return { ok: false, message: 'Không có quyền quản lý mã giảm giá.' };
      }

      const code = input.code.trim().toUpperCase().replace(/\s+/g, '');
      if (!code) return { ok: false, message: 'Mã giảm giá không được để trống.' };

      const payload = {
        code,
        description: input.description,
        discount_type: input.discountType,
        discount_value: input.discountValue,
        min_order_amount: input.minOrderAmount,
        max_discount_amount: input.maxDiscountAmount ?? null,
        max_uses: input.maxUses,
        expires_at: input.expiresAt,
        is_active: input.isActive,
      };

      const { error } = existingId
        ? await supabase.from('coupons').update(payload).eq('id', existingId)
        : await supabase.from('coupons').insert(payload);

      if (error) return { ok: false, message: error.message };
      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({ tone: 'success', title: `Đã lưu mã giảm giá ${code}` });
      return { ok: true };
    },
    [currentUser?.id, isActiveAdmin, pushToast, syncFromSupabase],
  );

  const toggleCouponActive = useCallback(
    async (couponId: string) => {
      if (!isSupabaseConfigured || !supabase || !isActiveAdmin) return;
      const target = db.coupons.find((c) => c.id === couponId);
      if (!target) return;
      const nextActive = !target.isActive;
      const { error } = await supabase
        .from('coupons')
        .update({ is_active: nextActive })
        .eq('id', couponId);

      if (error) {
        pushToast({ tone: 'error', title: 'Cập nhật thất bại', message: error.message });
        return;
      }
      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({
        tone: 'info',
        title: nextActive ? `Đã kích hoạt mã ${target.code}` : `Đã tạm ngưng mã ${target.code}`,
      });
    },
    [currentUser?.id, db.coupons, isActiveAdmin, pushToast, syncFromSupabase],
  );

  const deleteCoupon = useCallback(
    async (couponId: string) => {
      if (!isSupabaseConfigured || !supabase || !isActiveAdmin) return;
      const { error } = await supabase.from('coupons').delete().eq('id', couponId);
      if (error) {
        pushToast({ tone: 'error', title: 'Không thể xóa mã giảm giá', message: error.message });
        return;
      }
      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({ tone: 'info', title: 'Đã xóa mã giảm giá' });
    },
    [currentUser?.id, isActiveAdmin, pushToast, syncFromSupabase],
  );

  // Admin: Settings
  const updateSettings = useCallback(
    async (next: Partial<ShopSettings>) => {
      if (!isSupabaseConfigured || !supabase || !isActiveAdmin) return;
      const sanitizedTelegram =
        next.supportTelegram !== undefined
          ? toSafeExternalUrl(next.supportTelegram, db.settings.supportTelegram)
          : undefined;
      const sanitizedDiscord =
        next.supportDiscord !== undefined
          ? toSafeExternalUrl(next.supportDiscord, db.settings.supportDiscord)
          : undefined;

      const { error } = await supabase
        .from('shop_settings')
        .update({
          brand_name: next.brandName,
          tagline: next.tagline,
          bank_code: next.bankCode,
          bank_name: next.bankName,
          account_no: next.accountNo,
          account_name: next.accountName,
          transfer_prefix: next.transferPrefix,
          support_telegram: sanitizedTelegram ?? next.supportTelegram,
          support_discord: sanitizedDiscord ?? next.supportDiscord,
          announcement: next.announcement,
        })
        .eq('id', 1);

      if (error) {
        pushToast({ tone: 'error', title: 'Lưu cấu hình thất bại', message: error.message });
        return;
      }
      await syncFromSupabase(currentUser?.id ?? null);
      pushToast({ tone: 'success', title: 'Đã lưu cấu hình hệ thống & VietQR' });
    },
    [
      currentUser?.id,
      db.settings.supportDiscord,
      db.settings.supportTelegram,
      isActiveAdmin,
      pushToast,
      syncFromSupabase,
    ],
  );

  const appValue = useMemo<AppContextValue>(
    () => ({
      db,
      isConfigured: isSupabaseConfigured,
      loading,
      syncError,
      currentUser,
      ownedProductIds,
      productByIdMap,
      releasesByProductIdMap,
      refreshData,
      login,
      register,
      resetPassword,
      logout,
      validateCoupon,
      checkoutWithWallet,
      createDepositRequest,
      generateTelegramLinkCode,
      downloadRelease,
      saveProduct,
      deleteProduct,
      updateToolStatus,
      uploadReleaseFile,
      publishRelease,
      deleteRelease,
      approveDeposit,
      rejectDeposit,
      refundOrder,
      adjustUserBalance,
      toggleUserBan,
      updateUserRole,
      saveCoupon,
      toggleCouponActive,
      deleteCoupon,
      updateSettings,
    }),
    [
      db,
      loading,
      syncError,
      currentUser,
      ownedProductIds,
      productByIdMap,
      releasesByProductIdMap,
      refreshData,
      login,
      register,
      resetPassword,
      logout,
      validateCoupon,
      checkoutWithWallet,
      createDepositRequest,
      generateTelegramLinkCode,
      downloadRelease,
      saveProduct,
      deleteProduct,
      updateToolStatus,
      uploadReleaseFile,
      publishRelease,
      deleteRelease,
      approveDeposit,
      rejectDeposit,
      refundOrder,
      adjustUserBalance,
      toggleUserBan,
      updateUserRole,
      saveCoupon,
      toggleCouponActive,
      deleteCoupon,
      updateSettings,
    ],
  );

  const cartValue = useMemo<CartContextValue>(
    () => ({
      cartProductIds,
      cartProductIdSet,
      isCartOpen,
      setCartOpen,
      addToCart,
      removeFromCart,
      clearCart,
    }),
    [cartProductIds, cartProductIdSet, isCartOpen, addToCart, removeFromCart, clearCart],
  );

  return (
    <AppContext value={appValue}>
      <CartContext value={cartValue}>{children}</CartContext>
    </AppContext>
  );
};

export function useApp(): AppContextValue {
  const ctx = use(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function useCart(): CartContextValue {
  const ctx = use(CartContext);
  if (!ctx) throw new Error('useCart must be used inside AppProvider');
  return ctx;
}
