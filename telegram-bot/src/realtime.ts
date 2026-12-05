import type { Bot } from 'grammy';
import type { BotConfig } from './config.js';
import type { BotDataStore } from './dataStore.js';
import { escapeHtml, formatDateTime, formatVND } from './formatters.js';
import { notifyAdminsNewDeposit } from './handlers/customer.js';
import type { BotDeposit } from './types.js';

/**
 * Subscribes to Supabase Realtime INSERT events on `deposit_requests` and `orders`
 * so any web checkout or VietQR deposit immediately triggers an Admin Telegram alert.
 */
export function startSupabaseRealtimeBridge(
  bot: Bot,
  store: BotDataStore,
  config: BotConfig,
): void {
  const client = store.supabase;
  if (config.adminChatIds.size === 0) return;

  client
    .channel('modforge-telegram-ops')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'deposit_requests' },
      async (payload) => {
        const row = payload.new as Record<string, unknown>;
        const userId = String(row.user_id ?? '');
        const { data: profile } = await client
          .from('profiles')
          .select('email,full_name,telegram_chat_id')
          .eq('id', userId)
          .maybeSingle();

        const deposit: BotDeposit = {
          id: String(row.id),
          depositCode: String(row.deposit_code ?? ''),
          userId,
          userEmail: String(profile?.email ?? ''),
          userName: String(profile?.full_name ?? 'Khách hàng'),
          userTelegramChatId:
            profile?.telegram_chat_id != null ? Number(profile.telegram_chat_id) : undefined,
          amount: Number(row.amount ?? 0),
          bankCode: String(row.bank_code ?? ''),
          accountNo: String(row.account_no ?? ''),
          transferContent: String(row.transfer_content ?? ''),
          status: 'pending',
          createdAt: String(row.created_at ?? new Date().toISOString()),
        };

        await notifyAdminsNewDeposit(bot, config, deposit, 'Website');
      },
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'orders' },
      async (payload) => {
        const row = payload.new as Record<string, unknown>;
        const userId = String(row.user_id ?? '');
        const { data: profile } = await client
          .from('profiles')
          .select('email,full_name')
          .eq('id', userId)
          .maybeSingle();

        const text = [
          '<b>🛒 ĐƠN HÀNG MỚI TRÊN WEBSITE</b>',
          `• Mã đơn: <code>${escapeHtml(String(row.order_code ?? ''))}</code>`,
          `• Khách: <b>${escapeHtml(String(profile?.full_name ?? 'Khách hàng'))}</b> (${escapeHtml(String(profile?.email ?? ''))})`,
          `• Thanh toán: <b>${formatVND(Number(row.total_amount ?? 0))}</b>`,
          row.coupon_code ? `• Coupon: <code>${escapeHtml(String(row.coupon_code))}</code>` : '',
          `• Lúc: ${formatDateTime(String(row.created_at ?? new Date().toISOString()))}`,
        ]
          .filter(Boolean)
          .join('\n');

        for (const adminId of config.adminChatIds) {
          try {
            await bot.api.sendMessage(adminId, text, { parse_mode: 'HTML' });
          } catch {
            // ignore
          }
        }
      },
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.log('[ModForge Bot] Đã bật cảnh báo Realtime từ Supabase (deposit_requests, orders).');
      }
    });
}

