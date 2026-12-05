import { SITE_CONFIG } from '../config/site';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { isSafeStoragePath, sanitizeFileName, toSafeExternalUrl } from '../lib/format';
import type { ActionResult, AppDatabase, OrderItem, ProductRelease, ShopSettings } from '../types';
import type {
  CouponRow,
  DepositRequestRow,
  OrderItemRow,
  OrderRow,
  ProductReleaseRow,
  ProductRow,
  ProfileRow,
  ShopSettingsRow,
  UserLibraryRow,
  WalletTransactionRow,
} from '../types/database';

export function createDefaultSettings(): ShopSettings {
  return {
    brandName: SITE_CONFIG.brandName,
    tagline: SITE_CONFIG.tagline,
    bankCode: SITE_CONFIG.defaultBank.bankCode,
    bankName: SITE_CONFIG.defaultBank.bankName,
    accountNo: SITE_CONFIG.defaultBank.accountNo,
    accountName: SITE_CONFIG.defaultBank.accountName,
    transferPrefix: SITE_CONFIG.defaultBank.transferPrefix,
    supportTelegram: SITE_CONFIG.telegramUrl,
    supportDiscord: SITE_CONFIG.discordUrl,
    announcement: '',
  };
}

export function createEmptyDatabase(): AppDatabase {
  return {
    settings: createDefaultSettings(),
    users: [],
    products: [],
    releases: [],
    coupons: [],
    orders: [],
    library: [],
    deposits: [],
    transactions: [],
  };
}

export interface SupabaseFetchResult {
  readonly data: AppDatabase | null;
  readonly error: string | null;
}

/**
 * Hydrates production state from Supabase PostgreSQL using explicit column projections,
 * parallel queries, and O(1) Map indexing.
 * Anonymous visitors only query public catalog tables; authenticated sessions query user/admin tables via RLS.
 */
export async function fetchSupabaseDatabase(isAuthenticated: boolean): Promise<SupabaseFetchResult> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      data: null,
      error: 'Chưa cấu hình VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY.',
    };
  }

  try {
    const publicQueries = Promise.all([
      supabase
        .from('products')
        .select(
          'id,slug,name,short_description,description,category,platform,target_name,price,original_price,status,status_note,is_featured,is_published,cover_url,current_version,total_downloads,requirements,features,created_at,updated_at',
        )
        .order('created_at', { ascending: false })
        .returns<ProductRow[]>(),
      supabase
        .from('product_releases')
        .select(
          'id,product_id,version,release_notes,changes,file_name,file_size,file_url,sha256,is_latest,released_at',
        )
        .order('released_at', { ascending: false })
        .returns<ProductReleaseRow[]>(),
      supabase
        .from('shop_settings')
        .select(
          'id,brand_name,tagline,bank_code,bank_name,account_no,account_name,transfer_prefix,support_telegram,support_discord,announcement',
        )
        .eq('id', 1)
        .maybeSingle<ShopSettingsRow>(),
    ]);

    const privateQueries = isAuthenticated
      ? Promise.all([
          supabase
            .from('coupons')
            .select(
              'id,code,description,discount_type,discount_value,min_order_amount,max_discount_amount,max_uses,used_count,expires_at,is_active,created_at',
            )
            .order('created_at', { ascending: false })
            .returns<CouponRow[]>(),
          supabase
            .from('profiles')
            .select('id,email,full_name,role,status,balance,created_at,last_active_at')
            .order('created_at', { ascending: false })
            .returns<ProfileRow[]>(),
          supabase
            .from('orders')
            .select('id,order_code,user_id,subtotal,discount_amount,total_amount,coupon_code,status,created_at')
            .order('created_at', { ascending: false })
            .returns<OrderRow[]>(),
          supabase
            .from('order_items')
            .select(
              'id,order_id,product_id,product_name,product_slug,category,price_at_purchase,version_at_purchase',
            )
            .returns<OrderItemRow[]>(),
          supabase
            .from('user_library')
            .select('id,user_id,product_id,order_id,unlocked_at')
            .returns<UserLibraryRow[]>(),
          supabase
            .from('deposit_requests')
            .select(
              'id,deposit_code,user_id,amount,bank_code,account_no,transfer_content,status,note,processed_by,processed_at,created_at',
            )
            .order('created_at', { ascending: false })
            .returns<DepositRequestRow[]>(),
          supabase
            .from('wallet_transactions')
            .select(
              'id,user_id,type,amount,balance_before,balance_after,reference_code,note,created_at',
            )
            .order('created_at', { ascending: false })
            .returns<WalletTransactionRow[]>(),
        ])
      : null;

    const [[productsRes, releasesRes, settingsRes], privateResults] = await Promise.all([
      publicQueries,
      privateQueries,
    ]);

    if (productsRes.error) {
      return { data: null, error: productsRes.error.message };
    }

    const [
      couponsRes,
      profilesRes,
      ordersRes,
      orderItemsRes,
      libraryRes,
      depositsRes,
      transactionsRes,
    ] = privateResults ?? [null, null, null, null, null, null, null];

    const profiles = profilesRes?.data ?? [];
    const profileMap = new Map<string, ProfileRow>(profiles.map((p) => [p.id, p]));

    const itemsByOrderId = new Map<string, OrderItem[]>();
    for (const row of orderItemsRes?.data ?? []) {
      const list = itemsByOrderId.get(row.order_id);
      const item: OrderItem = {
        id: row.id,
        productId: row.product_id,
        productName: row.product_name,
        productSlug: row.product_slug,
        category: row.category,
        priceAtPurchase: Number(row.price_at_purchase),
        versionAtPurchase: row.version_at_purchase,
      };
      if (list) {
        list.push(item);
      } else {
        itemsByOrderId.set(row.order_id, [item]);
      }
    }

    const settingsRow = settingsRes.data;

    return {
      error: null,
      data: {
        settings: settingsRow
          ? {
              brandName: settingsRow.brand_name,
              tagline: settingsRow.tagline,
              bankCode: settingsRow.bank_code,
              bankName: settingsRow.bank_name,
              accountNo: settingsRow.account_no,
              accountName: settingsRow.account_name,
              transferPrefix: settingsRow.transfer_prefix,
              supportTelegram: settingsRow.support_telegram,
              supportDiscord: settingsRow.support_discord,
              announcement: settingsRow.announcement,
            }
          : createDefaultSettings(),
        users: profiles.map((u) => ({
          id: u.id,
          email: u.email,
          fullName: u.full_name,
          role: u.role,
          status: u.status,
          balance: Number(u.balance ?? 0),
          createdAt: u.created_at,
          lastActiveAt: u.last_active_at ?? u.created_at,
        })),
        products: (productsRes.data ?? []).map((p) => ({
          id: p.id,
          slug: p.slug,
          name: p.name,
          shortDescription: p.short_description,
          description: p.description,
          category: p.category,
          platform: p.platform,
          targetName: p.target_name,
          price: Number(p.price),
          originalPrice: p.original_price !== null ? Number(p.original_price) : undefined,
          status: p.status,
          statusNote: p.status_note ?? undefined,
          isFeatured: p.is_featured,
          isPublished: p.is_published,
          coverUrl: p.cover_url,
          currentVersion: p.current_version,
          totalDownloads: p.total_downloads,
          requirements: p.requirements,
          features: Array.isArray(p.features) ? p.features : [],
          createdAt: p.created_at,
          updatedAt: p.updated_at,
        })),
        releases: (releasesRes.data ?? []).map((r) => ({
          id: r.id,
          productId: r.product_id,
          version: r.version,
          releaseNotes: r.release_notes,
          changes: Array.isArray(r.changes) ? r.changes : [],
          fileName: r.file_name,
          fileSize: r.file_size,
          fileUrl: r.file_url,
          sha256: r.sha256,
          isLatest: r.is_latest,
          releasedAt: r.released_at,
        })),
        coupons: (couponsRes?.data ?? []).map((c) => ({
          id: c.id,
          code: c.code,
          description: c.description,
          discountType: c.discount_type,
          discountValue: Number(c.discount_value),
          minOrderAmount: Number(c.min_order_amount ?? 0),
          maxDiscountAmount:
            c.max_discount_amount !== null ? Number(c.max_discount_amount) : undefined,
          maxUses: c.max_uses,
          usedCount: c.used_count,
          expiresAt: c.expires_at,
          isActive: c.is_active,
          createdAt: c.created_at,
        })),
        orders: (ordersRes?.data ?? []).map((o) => {
          const owner = profileMap.get(o.user_id);
          return {
            id: o.id,
            orderCode: o.order_code,
            userId: o.user_id,
            userEmail: owner?.email ?? '',
            userName: owner?.full_name ?? 'Khách hàng',
            subtotal: Number(o.subtotal),
            discountAmount: Number(o.discount_amount ?? 0),
            totalAmount: Number(o.total_amount),
            couponCode: o.coupon_code ?? undefined,
            status: o.status,
            items: itemsByOrderId.get(o.id) ?? [],
            createdAt: o.created_at,
          };
        }),
        library: (libraryRes?.data ?? []).map((l) => ({
          id: l.id,
          userId: l.user_id,
          productId: l.product_id,
          orderId: l.order_id,
          unlockedAt: l.unlocked_at,
        })),
        deposits: (depositsRes?.data ?? []).map((d) => {
          const owner = profileMap.get(d.user_id);
          const processor = d.processed_by ? profileMap.get(d.processed_by) : undefined;
          return {
            id: d.id,
            depositCode: d.deposit_code,
            userId: d.user_id,
            userEmail: owner?.email ?? '',
            userName: owner?.full_name ?? 'Khách hàng',
            amount: Number(d.amount),
            bankCode: d.bank_code,
            accountNo: d.account_no,
            transferContent: d.transfer_content,
            status: d.status,
            note: d.note ?? undefined,
            processedBy: processor?.full_name ?? d.processed_by ?? undefined,
            processedAt: d.processed_at ?? undefined,
            createdAt: d.created_at,
          };
        }),
        transactions: (transactionsRes?.data ?? []).map((t) => {
          const owner = profileMap.get(t.user_id);
          return {
            id: t.id,
            userId: t.user_id,
            userEmail: owner?.email ?? '',
            userName: owner?.full_name ?? 'Khách hàng',
            type: t.type,
            amount: Number(t.amount),
            balanceBefore: Number(t.balance_before),
            balanceAfter: Number(t.balance_after),
            referenceCode: t.reference_code,
            note: t.note,
            createdAt: t.created_at,
          };
        }),
      },
    };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Không thể kết nối tới cơ sở dữ liệu Supabase.',
    };
  }
}

export async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} B`;
}

export interface UploadedReleaseMetadata {
  readonly fileUrl: string;
  readonly fileName: string;
  readonly fileSize: string;
  readonly sha256: string;
}

/**
 * Computes real SHA-256 checksum and uploads the release archive directly to the
 * private Supabase Storage bucket `releases`.
 */
export async function uploadReleaseArchive(
  productSlug: string,
  version: string,
  file: File,
): Promise<ActionResult<UploadedReleaseMetadata>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Hệ thống chưa kết nối Supabase Storage.' };
  }

  const safeSlug = productSlug.replace(/[^a-zA-Z0-9_-]/g, '') || 'product';
  const safeVersion = version.trim().replace(/[^a-zA-Z0-9._-]/g, '') || 'latest';
  const safeName = sanitizeFileName(file.name);
  const storagePath = `${safeSlug}/${safeVersion}/${safeName}`;

  if (!isSafeStoragePath(storagePath)) {
    return { ok: false, message: 'Tên tệp hoặc phiên bản chứa ký tự không hợp lệ.' };
  }

  try {
    const sha256 = await computeFileSha256(file);
    const { error } = await supabase.storage.from('releases').upload(storagePath, file, {
      upsert: true,
      contentType: file.type || 'application/octet-stream',
    });

    if (error) {
      return { ok: false, message: `Tải tệp lên Storage thất bại: ${error.message}` };
    }

    return {
      ok: true,
      data: {
        fileUrl: storagePath,
        fileName: safeName,
        fileSize: formatFileSize(file.size),
        sha256,
      },
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Không thể xử lý tệp tải lên.',
    };
  }
}

/**
 * Generates a short-lived (60s) signed URL from private Supabase Storage bucket `releases`
 * or opens a validated external HTTPS release URL.
 */
export async function triggerReleaseDownload(release: ProductRelease): Promise<ActionResult> {
  const trimmedUrl = release.fileUrl.trim();

  if (isSupabaseConfigured && supabase && isSafeStoragePath(trimmedUrl)) {
    const { data, error } = await supabase.storage
      .from('releases')
      .createSignedUrl(trimmedUrl, 60, {
        download: sanitizeFileName(release.fileName),
      });

    if (error || !data?.signedUrl) {
      return {
        ok: false,
        message:
          'Không thể tạo liên kết tải an toàn từ Supabase Storage. Vui lòng kiểm tra tệp đã được tải lên bucket "releases" chưa.',
      };
    }

    const safeSigned = toSafeExternalUrl(data.signedUrl, '');
    if (!safeSigned) {
      return { ok: false, message: 'Liên kết tải về trả về không hợp lệ.' };
    }

    window.open(safeSigned, '_blank', 'noopener,noreferrer');
    return { ok: true };
  }

  const safeExternalUrl = toSafeExternalUrl(trimmedUrl, '');
  if (safeExternalUrl) {
    window.open(safeExternalUrl, '_blank', 'noopener,noreferrer');
    return { ok: true };
  }

  return {
    ok: false,
    message: 'Phiên bản này chưa có đường dẫn tệp tải hợp lệ. Vui lòng liên hệ quản trị viên.',
  };
}
