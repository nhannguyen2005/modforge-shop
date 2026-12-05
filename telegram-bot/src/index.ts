import { Bot } from 'grammy';
import { loadBotConfig } from './config.js';
import { BotDataStore } from './dataStore.js';
import { KnowledgeBase } from './knowledge.js';
import { registerAdminHandlers } from './handlers/admin.js';
import { registerCustomerHandlers } from './handlers/customer.js';
import { startSupabaseRealtimeBridge } from './realtime.js';

async function bootstrap(): Promise<void> {
  const config = loadBotConfig();

  if (!config.botToken) {
    console.error(
      [
        '[ModForge Bot] Thiếu TELEGRAM_BOT_TOKEN!',
        '1. Tạo bot mới qua @BotFather trên Telegram để lấy token.',
        '2. Điền TELEGRAM_BOT_TOKEN vào telegram-bot/.env',
      ].join('\n'),
    );
    process.exit(1);
  }

  if (!config.isSupabaseEnabled) {
    console.error(
      [
        '[ModForge Bot] Thiếu cấu hình Supabase Production (SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY)!',
        '1. Mở Supabase Dashboard → Settings → API.',
        '2. Điền SUPABASE_URL và SUPABASE_SERVICE_ROLE_KEY vào telegram-bot/.env.',
        '3. Khởi động lại bot: npm run build && npm run start:prod',
      ].join('\n'),
    );
    process.exit(1);
  }

  const bot = new Bot(config.botToken);
  const store = new BotDataStore(config);
  const kbEngine = new KnowledgeBase();

  // Track every interacting chat ID before any handler executes
  bot.use(async (ctx, next) => {
    if (ctx.chat?.id) {
      store.trackChat(ctx.chat.id);
    }
    await next();
  });

  // Register Admin handlers before Customer catch-all text listener
  registerAdminHandlers(bot, store, kbEngine, config);
  registerCustomerHandlers(bot, store, kbEngine, config);

  const me = await bot.api.getMe();

  await bot.api.setMyCommands([
    { command: 'start', description: 'Mở menu hỗ trợ chính' },
    { command: 'sanpham', description: 'Xem danh mục Tool MMO & Mod Game' },
    { command: 'trangthai', description: 'Kiểm tra trạng thái Undetected / Updating' },
    { command: 'nap', description: 'Tạo mã VietQR nạp số dư ví' },
    { command: 'coupon', description: 'Xem mã giảm giá đang hoạt động' },
    { command: 'lienket', description: 'Liên kết tài khoản web bằng mã xác thực 1 lần' },
    { command: 'taikhoan', description: 'Xem số dư ví & Kho Tool đã mua' },
    { command: 'tracuu', description: 'Tra cứu mã đơn hàng (VD: /tracuu ORD-...)' },
    { command: 'hotro', description: 'Gửi yêu cầu hỗ trợ trực tiếp cho Admin' },
    { command: 'myid', description: 'Xem Telegram Chat ID của bạn' },
  ]);

  bot.catch((err) => {
    console.error('[ModForge Bot] Lỗi xử lý bản tin:', err.error);
  });

  startSupabaseRealtimeBridge(bot, store, config);

  const shutdown = () => {
    console.log('\n[ModForge Bot] Đang dừng bot...');
    bot.stop();
    process.exit(0);
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  console.log(
    `[ModForge Bot] Đã kết nối Telegram: @${me.username} (${me.first_name}) | Kiến thức đã train: ${
      kbEngine.listEntries().length
    } chủ đề | Chế độ: Supabase Production`,
  );

  await bot.start();
}

void bootstrap();
