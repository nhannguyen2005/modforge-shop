import 'dotenv/config';

export const MIN_DEPOSIT_AMOUNT = 10_000;
export const MAX_DEPOSIT_AMOUNT = 500_000_000;

export interface BotConfig {
  readonly botToken: string;
  readonly adminChatIds: ReadonlySet<number>;
  readonly shopPublicUrl: string;
  readonly hasPublicShopUrl: boolean;
  readonly supabaseUrl: string | null;
  readonly supabaseServiceRoleKey: string | null;
  readonly isSupabaseEnabled: boolean;
}

function parseAdminIds(raw: string | undefined): Set<number> {
  const result = new Set<number>();
  if (!raw) return result;
  for (const part of raw.split(',')) {
    const parsed = Number(part.trim());
    if (Number.isInteger(parsed) && parsed > 0) {
      result.add(parsed);
    }
  }
  return result;
}

/**
 * Telegram Bot API strictly rejects localhost/non-HTTPS URLs in InlineKeyboard.url buttons.
 */
function isPublicHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '::1' ||
      host === '[::1]' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return host.includes('.');
  } catch {
    return false;
  }
}

export function loadBotConfig(): BotConfig {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? '';
  const supabaseUrl = process.env.SUPABASE_URL?.trim() || null;
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null;
  const shopPublicUrl = (process.env.SHOP_PUBLIC_URL?.trim() || 'http://localhost:5173').replace(
    /\/+$/,
    '',
  );

  return {
    botToken,
    adminChatIds: parseAdminIds(process.env.TELEGRAM_ADMIN_CHAT_IDS),
    shopPublicUrl,
    hasPublicShopUrl: isPublicHttpsUrl(shopPublicUrl),
    supabaseUrl,
    supabaseServiceRoleKey,
    isSupabaseEnabled: Boolean(supabaseUrl && supabaseServiceRoleKey),
  };
}

