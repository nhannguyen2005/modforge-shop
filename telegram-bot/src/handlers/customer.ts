import { randomBytes } from 'node:crypto';
import { InlineKeyboard, type Bot, type Context } from 'grammy';
import { MAX_DEPOSIT_AMOUNT, MIN_DEPOSIT_AMOUNT, type BotConfig } from '../config.js';
import type { BotDataStore } from '../dataStore.js';
import type { KnowledgeBase, QuickActionKind } from '../knowledge.js';
import {
  buildVietQrUrl,
  CATEGORY_LABELS,
  escapeHtml,
  formatDateTime,
  formatVND,
  STATUS_BADGE,
  STATUS_SHORT,
} from '../formatters.js';
import type { BotDeposit, BotProduct } from '../types.js';

const NONCE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TICKET_COOLDOWN_MS = 15_000;
const MAX_TICKET_LENGTH = 1000;

function generateCryptoNonce(length: number): string {
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += NONCE_ALPHABET[bytes[i]! % NONCE_ALPHABET.length];
  }
  return out;
}

export function buildMainMenuKeyboard(config: BotConfig): InlineKeyboard {
  const kb = new InlineKeyboard()
    .text('📦 Danh mục Tool & Mod', 'menu:products')
    .text('🟢 Trạng thái Tool', 'menu:status')
    .row()
    .text('💳 Nạp ví VietQR', 'menu:deposit')
    .text('🎟️ Mã giảm giá', 'menu:coupons')
    .row()
    .text('👤 Ví & Kho đã mua', 'menu:account')
    .text('❓ FAQ nhanh', 'menu:faq')
    .row()
    .text('💬 Gửi hỗ trợ Admin', 'menu:ticket');

  if (config.hasPublicShopUrl) {
    kb.url('🌐 Mở Web Shop', config.shopPublicUrl);
  }
  return kb;
}

function buildQuickActionKeyboard(
  action: QuickActionKind | undefined,
  config: BotConfig,
): InlineKeyboard {
  const kb = new InlineKeyboard();
  if (action === 'deposit') kb.text('💳 Tạo mã VietQR ngay', 'menu:deposit');
  else if (action === 'status') kb.text('🟢 Xem trạng thái Tool', 'menu:status');
  else if (action === 'products') kb.text('📦 Xem danh mục Tool', 'menu:products');
  else if (action === 'coupons') kb.text('🎟️ Xem mã giảm giá', 'menu:coupons');
  else if (action === 'account') kb.text('👤 Xem Ví & Kho tải', 'menu:account');
  else if (action === 'ticket') kb.text('💬 Gửi Ticket hỗ trợ', 'menu:ticket');
  kb.row().text('🏠 Menu chính', 'menu:home');
  if (config.hasPublicShopUrl) {
    kb.url('🌐 Web Shop', config.shopPublicUrl);
  }
  return kb;
}

export async function notifyAdminsNewDeposit(
  bot: Bot,
  config: BotConfig,
  deposit: BotDeposit,
  sourceLabel: string,
): Promise<void> {
  if (config.adminChatIds.size === 0) return;

  const kb = new InlineKeyboard()
    .text('✅ Duyệt & Cộng ví', `adm_dep:ok:${deposit.id}`)
    .text('❌ Từ chối', `adm_dep:no:${deposit.id}`);

  const text = [
    `<b>🔔 YÊU CẦU NẠP VIETQR MỚI (${escapeHtml(sourceLabel)})</b>`,
    '',
    `• Mã lệnh: <code>${escapeHtml(deposit.depositCode)}</code>`,
    `• Khách hàng: <b>${escapeHtml(deposit.userName)}</b> (${escapeHtml(deposit.userEmail)})`,
    `• Số tiền: <b>+${formatVND(deposit.amount)}</b>`,
    `• Nội dung CK: <code>${escapeHtml(deposit.transferContent)}</code>`,
    `• Ngân hàng: ${escapeHtml(deposit.bankCode)} — <code>${escapeHtml(deposit.accountNo)}</code>`,
    `• Thời gian: ${formatDateTime(deposit.createdAt)}`,
  ].join('\n');

  for (const adminId of config.adminChatIds) {
    try {
      await bot.api.sendMessage(adminId, text, { parse_mode: 'HTML', reply_markup: kb });
    } catch {
      // Ignore unreachable admin chat
    }
  }
}

export function registerCustomerHandlers(
  bot: Bot,
  store: BotDataStore,
  kbEngine: KnowledgeBase,
  config: BotConfig,
): void {
  const awaitingTicketChats = new Set<number>();
  const lastTicketTimestamp = new Map<number, number>();

  async function sendProductDetailCard(ctx: Context, product: BotProduct): Promise<void> {
    const found = await store.getProductBySlug(product.slug);
    const latestRelease = found?.latestRelease;

    const lines = [
      `<b>📦 ${escapeHtml(product.name)}</b>`,
      `• Danh mục: ${CATEGORY_LABELS[product.category]} | Nền tảng: ${escapeHtml(product.platform)}`,
      `• Phiên bản mới nhất: <code>${escapeHtml(product.currentVersion)}</code>`,
      `• Trạng thái: ${STATUS_BADGE[product.status]}`,
      `• Giá mua 1 lần (tải trọn đời): <b>${formatVND(product.price)}</b>` +
        (product.originalPrice && product.originalPrice > product.price
          ? ` <s>${formatVND(product.originalPrice)}</s>`
          : ''),
      '',
      escapeHtml(product.shortDescription),
    ];

    if (product.statusNote) {
      lines.push('', `ℹ️ <i>${escapeHtml(product.statusNote)}</i>`);
    }

    if (latestRelease) {
      lines.push(
        '',
        `<b>Gói phát hành ${escapeHtml(latestRelease.version)}:</b>`,
        `• Tệp: <code>${escapeHtml(latestRelease.fileName)}</code> (${escapeHtml(latestRelease.fileSize)})`,
        `• Changelog: ${escapeHtml(latestRelease.releaseNotes)}`,
      );
    }

    const kb = new InlineKeyboard();
    if (config.hasPublicShopUrl) {
      kb.url('🛒 Mua / Xem chi tiết trên Web', `${config.shopPublicUrl}/san-pham/${product.slug}`).row();
    }
    kb.text('💳 Nạp ví VietQR', 'menu:deposit').text('⬅️ Danh mục', 'menu:products');

    await ctx.reply(lines.join('\n'), { parse_mode: 'HTML', reply_markup: kb });
  }

  async function sendProductsList(ctx: Context): Promise<void> {
    const products = await store.listPublishedProducts();
    if (products.length === 0) {
      await ctx.reply('Hiện chưa có sản phẩm nào đang mở bán.');
      return;
    }

    const lines = ['<b>📦 DANH MỤC TOOL MMO &amp; MOD GAME</b>', ''];
    const kb = new InlineKeyboard();

    for (const p of products) {
      lines.push(
        `• <b>${escapeHtml(p.name)}</b> (<code>${escapeHtml(p.currentVersion)}</code>)\n` +
          `  ${CATEGORY_LABELS[p.category]} | ${STATUS_SHORT[p.status]} | <b>${formatVND(p.price)}</b>`,
      );
      kb.text(`${p.name.slice(0, 26)} (${p.currentVersion})`, `prod:${p.slug}`).row();
    }
    kb.text('⬅️ Menu chính', 'menu:home');

    await ctx.reply(lines.join('\n'), { parse_mode: 'HTML', reply_markup: kb });
  }

  async function sendStatusBoard(ctx: Context): Promise<void> {
    const products = await store.listPublishedProducts();
    const lines = ['<b>🛡️ BẢNG TRẠNG THÁI TOOL TRỰC TIẾP</b>', ''];

    for (const p of products) {
      lines.push(
        `${STATUS_SHORT[p.status]} — <b>${escapeHtml(p.name)}</b> (<code>${escapeHtml(p.currentVersion)}</code>)` +
          (p.statusNote ? `\n  <i>${escapeHtml(p.statusNote)}</i>` : ''),
      );
    }

    const kb = new InlineKeyboard().text('🔄 Làm mới trạng thái', 'menu:status');
    if (config.hasPublicShopUrl) {
      kb.url('🌐 Xem trên Web', `${config.shopPublicUrl}/trang-thai`);
    }
    kb.row().text('⬅️ Menu chính', 'menu:home');

    await ctx.reply(lines.join('\n'), { parse_mode: 'HTML', reply_markup: kb });
  }

  async function sendCouponsList(ctx: Context): Promise<void> {
    const coupons = await store.listActiveCoupons();
    if (coupons.length === 0) {
      await ctx.reply('Hiện chưa có mã giảm giá nào đang hoạt động.');
      return;
    }

    const lines = ['<b>🎟️ MÃ GIẢM GIÁ ĐANG HOẠT ĐỘNG</b>', ''];
    for (const c of coupons) {
      const valueText =
        c.discountType === 'percent' ? `${c.discountValue}%` : formatVND(c.discountValue);
      lines.push(
        `• Mã: <code>${escapeHtml(c.code)}</code> — Giảm <b>${valueText}</b>\n` +
          `  ${escapeHtml(c.description)}\n` +
          `  Đơn tối thiểu: ${formatVND(c.minOrderAmount)}`,
      );
    }

    const kb = new InlineKeyboard()
      .text('📦 Xem sản phẩm', 'menu:products')
      .text('⬅️ Menu chính', 'menu:home');

    await ctx.reply(lines.join('\n'), { parse_mode: 'HTML', reply_markup: kb });
  }

  async function sendDepositAmountPicker(ctx: Context): Promise<void> {
    const kb = new InlineKeyboard()
      .text('100.000 ₫', 'dep_amt:100000')
      .text('200.000 ₫', 'dep_amt:200000')
      .row()
      .text('500.000 ₫', 'dep_amt:500000')
      .text('1.000.000 ₫', 'dep_amt:1000000')
      .row();
    if (config.hasPublicShopUrl) {
      kb.url('🌐 Nạp trên Website', `${config.shopPublicUrl}/vi`);
    }
    kb.text('⬅️ Menu chính', 'menu:home');

    await ctx.reply(
      [
        '<b>💳 NẠP SỐ DƯ VÍ QUA VIETQR</b>',
        '',
        'Chọn mệnh giá nạp nhanh bên dưới hoặc gõ lệnh:',
        '<code>/nap 300000</code> (từ 10.000 ₫ đến 500.000.000 ₫)',
        '',
        '<i>Mẹo: Lấy mã xác thực 1 lần tại trang Ví (/vi) trên web rồi chạy</i> <code>/lienket MÃ_LIÊN_KẾT</code> <i>để lệnh nạp tự gắn vào ví của bạn.</i>',
      ].join('\n'),
      { parse_mode: 'HTML', reply_markup: kb },
    );
  }

  async function sendVietQrCard(ctx: Context, amount: number): Promise<void> {
    if (!Number.isFinite(amount) || amount < MIN_DEPOSIT_AMOUNT || amount > MAX_DEPOSIT_AMOUNT) {
      await ctx.reply(
        '⚠️ Số tiền nạp hợp lệ từ 10.000 ₫ đến 500.000.000 ₫. Ví dụ: <code>/nap 200000</code>',
        {
          parse_mode: 'HTML',
        },
      );
      return;
    }

    const chatId = ctx.chat?.id;
    const settings = await store.getSettings();
    const linkedUser = chatId ? await store.getUserByTelegramChatId(chatId) : null;
    const nonce = generateCryptoNonce(4);
    const suffix = linkedUser ? linkedUser.id.slice(-3).toUpperCase() : 'TG';
    const memo = `${settings.transferPrefix}${nonce}${suffix}`;

    const qrUrl = buildVietQrUrl({
      bankCode: settings.bankCode,
      accountNo: settings.accountNo,
      accountName: settings.accountName,
      amount,
      addInfo: memo,
    });

    const caption = [
      `<b>💳 MÃ VIETQR NẠP ${formatVND(amount)}</b>`,
      '',
      `• Ngân hàng: <b>${escapeHtml(settings.bankName)}</b>`,
      `• Số tài khoản: <code>${escapeHtml(settings.accountNo)}</code>`,
      `• Chủ tài khoản: <b>${escapeHtml(settings.accountName)}</b>`,
      `• Số tiền: <b>${formatVND(amount)}</b>`,
      `• Nội dung CK: <code>${escapeHtml(memo)}</code>`,
      '',
      linkedUser
        ? `👤 Tài khoản nhận: <b>${escapeHtml(linkedUser.email)}</b>`
        : '⚠️ <i>Chưa liên kết tài khoản — tạo mã 1 lần ở trang Ví (/vi) rồi chạy</i> <code>/lienket MÃ_LIÊN_KẾT</code> <i>trước khi bấm xác nhận.</i>',
    ].join('\n');

    const kb = new InlineKeyboard()
      .text('✅ Tôi đã chuyển khoản', `dep_confirm:${Math.round(amount)}:${memo}`)
      .row()
      .text('⬅️ Chọn mệnh giá khác', 'menu:deposit');

    try {
      await ctx.replyWithPhoto(qrUrl, {
        caption,
        parse_mode: 'HTML',
        reply_markup: kb,
      });
    } catch {
      await ctx.reply(caption, { parse_mode: 'HTML', reply_markup: kb });
    }
  }

  async function sendAccountSummary(ctx: Context): Promise<void> {
    const chatId = ctx.chat?.id;
    if (!chatId) return;

    const user = await store.getUserByTelegramChatId(chatId);
    if (!user) {
      await ctx.reply(
        [
          '<b>👤 TÀI KHOẢN CHƯA ĐƯỢC LIÊN KẾT</b>',
          '',
          'Để bảo mật tài khoản, hãy đăng nhập website → mở mục <b>Ví (/vi)</b> → bấm <b>Tạo mã liên kết 1 lần</b> rồi gửi lệnh:',
          '<code>/lienket MF-XXXXXXXX</code>',
        ].join('\n'),
        { parse_mode: 'HTML' },
      );
      return;
    }

    const [owned, orders] = await Promise.all([
      store.getUserLibrary(user.id),
      store.getUserOrders(user.id),
    ]);

    const lines = [
      `<b>👤 THÔNG TIN TÀI KHOẢN</b>`,
      `• Họ tên: <b>${escapeHtml(user.fullName)}</b>`,
      `• Email: <code>${escapeHtml(user.email)}</code>`,
      `• Số dư ví: <b>${formatVND(user.balance)}</b>`,
      `• Tool đã mở khóa: <b>${owned.length}</b>`,
      `• Đơn hàng gần đây: <b>${orders.length}</b>`,
    ];

    if (owned.length > 0) {
      lines.push('', '<b>📦 Kho Tool của bạn:</b>');
      for (const p of owned) {
        lines.push(
          `• ${escapeHtml(p.name)} — <code>${escapeHtml(p.currentVersion)}</code> (${STATUS_SHORT[p.status]})`,
        );
      }
    }

    const kb = new InlineKeyboard().text('💳 Nạp thêm VietQR', 'menu:deposit');
    if (config.hasPublicShopUrl) {
      kb.url('📥 Mở Kho tải Web', `${config.shopPublicUrl}/kho-tool`);
    }
    kb.row().text('⬅️ Menu chính', 'menu:home');

    await ctx.reply(lines.join('\n'), { parse_mode: 'HTML', reply_markup: kb });
  }

  async function createAndForwardTicket(ctx: Context, messageText: string): Promise<void> {
    const chatId = ctx.chat?.id;
    if (!chatId) return;

    const clean = messageText.trim();
    if (clean.length < 4) {
      await ctx.reply('Vui lòng mô tả chi tiết hơn vấn đề cần hỗ trợ (tối thiểu 4 ký tự).');
      return;
    }
    if (clean.length > MAX_TICKET_LENGTH) {
      await ctx.reply(`Nội dung hỗ trợ tối đa ${MAX_TICKET_LENGTH} ký tự. Vui lòng rút gọn và gửi lại.`);
      return;
    }

    const nowMs = Date.now();
    const prevMs = lastTicketTimestamp.get(chatId) ?? 0;
    if (!config.adminChatIds.has(chatId) && nowMs - prevMs < TICKET_COOLDOWN_MS) {
      const waitSec = Math.ceil((TICKET_COOLDOWN_MS - (nowMs - prevMs)) / 1000);
      await ctx.reply(`⏳ Bạn vừa gửi yêu cầu hỗ trợ. Vui lòng chờ ${waitSec} giây trước khi gửi tiếp.`);
      return;
    }
    lastTicketTimestamp.set(chatId, nowMs);

    const username = ctx.from?.username
      ? `@${ctx.from.username}`
      : ctx.from?.first_name ?? `User #${chatId}`;

    const ticket = await store.createSupportTicket({
      telegramChatId: chatId,
      telegramUsername: username,
      message: clean,
    });

    await ctx.reply(
      [
        `✅ <b>Đã tiếp nhận yêu cầu hỗ trợ #${escapeHtml(ticket.ticketCode)}</b>`,
        '',
        'Đội ngũ kỹ thuật đã nhận được tin nhắn và sẽ phản hồi trực tiếp ngay tại đoạn chat này.',
      ].join('\n'),
      { parse_mode: 'HTML', reply_markup: buildMainMenuKeyboard(config) },
    );

    const adminMsg = [
      `<b>📩 TICKET HỖ TRỢ MỚI #${escapeHtml(ticket.ticketCode)}</b>`,
      `• Khách hàng: <b>${escapeHtml(username)}</b> (Chat ID: <code>${chatId}</code>)`,
      `• Nội dung:\n<blockquote>${escapeHtml(clean)}</blockquote>`,
      '',
      `Trả lời nhanh khách này bằng lệnh:\n<code>/traloi ${chatId} Nội dung phản hồi...</code>`,
    ].join('\n');

    for (const adminId of config.adminChatIds) {
      try {
        await bot.api.sendMessage(adminId, adminMsg, { parse_mode: 'HTML' });
      } catch {
        // ignore
      }
    }
  }

  // ---- COMMANDS ----
  bot.command('start', async (ctx) => {
    const settings = await store.getSettings();
    const name = ctx.from?.first_name ? ` ${escapeHtml(ctx.from.first_name)}` : '';
    await ctx.reply(
      [
        `Xin chào<b>${name}</b>! Chào mừng tới trợ lý tự động <b>${escapeHtml(settings.brandName)}</b>.`,
        '',
        'Bạn có thể hỏi tự nhiên bằng tiếng Việt (ví dụ: <i>"tool MMO nào ngon?"</i>, <i>"nạp tiền sao?"</i>, <i>"AirdropFlow giá bao nhiêu?"</i>) hoặc chọn nhanh chức năng bên dưới:',
      ].join('\n'),
      { parse_mode: 'HTML', reply_markup: buildMainMenuKeyboard(config) },
    );
  });

  bot.command('help', async (ctx) => {
    await ctx.reply(
      [
        '<b>📖 DANH SÁCH LỆNH HỖ TRỢ</b>',
        '',
        '• <code>/start</code> — Mở menu tương tác chính',
        '• <code>/sanpham</code> — Xem danh mục Tool MMO &amp; Mod Game',
        '• <code>/trangthai</code> — Kiểm tra trạng thái Undetected / Updating / Maintenance',
        '• <code>/nap 200000</code> — Tạo mã VietQR nạp tiền vào ví',
        '• <code>/coupon</code> — Xem mã giảm giá đang hoạt động',
        '• <code>/lienket MÃ_LIÊN_KẾT</code> — Liên kết tài khoản web bằng mã 1 lần (tạo tại trang Ví)',
        '• <code>/taikhoan</code> hoặc <code>/khotool</code> — Xem ví và danh sách Tool đã mua',
        '• <code>/tracuu ORD-...</code> — Tra cứu trạng thái đơn hàng của bạn',
        '• <code>/hotro Nội dung</code> — Gửi ticket trực tiếp tới Admin',
        '• <code>/myid</code> — Xem Telegram Chat ID của bạn',
      ].join('\n'),
      { parse_mode: 'HTML' },
    );
  });

  bot.command('myid', async (ctx) => {
    await ctx.reply(
      `Telegram Chat ID của bạn là: <code>${ctx.chat.id}</code>\n` +
        `<i>Dán mã này vào biến TELEGRAM_ADMIN_CHAT_IDS trong file telegram-bot/.env rồi khởi động lại bot để mở quyền Admin (duyệt nạp, /train dạy bot, /status...).</i>`,
      { parse_mode: 'HTML' },
    );
  });

  bot.command('sanpham', sendProductsList);
  bot.command('trangthai', sendStatusBoard);
  bot.command('coupon', sendCouponsList);
  bot.command('taikhoan', sendAccountSummary);
  bot.command('khotool', sendAccountSummary);

  bot.command('nap', async (ctx) => {
    const raw = ctx.match.trim().replace(/[^\d]/g, '');
    if (!raw) {
      await sendDepositAmountPicker(ctx);
      return;
    }
    await sendVietQrCard(ctx, Number(raw));
  });

  bot.command('lienket', async (ctx) => {
    const code = ctx.match.trim();
    if (!code) {
      await ctx.reply(
        [
          '🔐 Để liên kết tài khoản an toàn, hãy đăng nhập Website → mục <b>Ví (/vi)</b> → bấm <b>Tạo mã liên kết 1 lần</b>, sau đó gửi:',
          '<code>/lienket MF-XXXXXXXX</code>',
        ].join('\n'),
        { parse_mode: 'HTML' },
      );
      return;
    }
    const res = await store.linkTelegramWithCode(ctx.chat.id, code);
    if (!res.ok) {
      await ctx.reply(`❌ ${escapeHtml(res.message)}`, { parse_mode: 'HTML' });
      return;
    }
    await ctx.reply(
      `✅ Liên kết thành công tài khoản <b>${escapeHtml(res.data.fullName)}</b> (<code>${escapeHtml(res.data.email)}</code>).\nSố dư ví hiện tại: <b>${formatVND(res.data.balance)}</b>`,
      { parse_mode: 'HTML', reply_markup: buildMainMenuKeyboard(config) },
    );
  });

  bot.command('tracuu', async (ctx) => {
    const code = ctx.match.trim();
    if (!code) {
      await ctx.reply('Nhập mã đơn hàng cần tra cứu. Ví dụ: <code>/tracuu ORD-261205-8841A</code>', {
        parse_mode: 'HTML',
      });
      return;
    }
    const isAdminUser = config.adminChatIds.has(ctx.chat.id);
    const linkedUser = isAdminUser ? null : await store.getUserByTelegramChatId(ctx.chat.id);
    if (!isAdminUser && (!linkedUser || linkedUser.status !== 'active')) {
      await ctx.reply(
        '🔒 Vui lòng liên kết tài khoản qua lệnh <code>/lienket MÃ_LIÊN_KẾT</code> (tạo tại trang Ví trên web) trước khi tra cứu đơn hàng của bạn.',
        { parse_mode: 'HTML' },
      );
      return;
    }

    const ord = await store.findOrderByCode(code);
    if (!ord || (!isAdminUser && ord.userId !== linkedUser?.id)) {
      await ctx.reply(
        `Không tìm thấy đơn hàng <code>${escapeHtml(code)}</code> thuộc tài khoản của bạn.`,
        { parse_mode: 'HTML' },
      );
      return;
    }

    const lines = [
      `<b>🧾 CHI TIẾT ĐƠN HÀNG ${escapeHtml(ord.orderCode)}</b>`,
      `• Trạng thái: <b>${ord.status === 'completed' ? '✅ Hoàn tất' : '↩️ Đã hoàn tiền'}</b>`,
      `• Tổng thanh toán: <b>${formatVND(ord.totalAmount)}</b>`,
      ...(ord.couponCode
        ? [
            `• Mã giảm giá: <code>${escapeHtml(ord.couponCode)}</code> (-${formatVND(ord.discountAmount)})`,
          ]
        : []),
      `• Thời gian: ${formatDateTime(ord.createdAt)}`,
      '',
      '<b>Sản phẩm trong đơn:</b>',
      ...ord.items.map(
        (i) => `• ${escapeHtml(i.productName)} (<code>${escapeHtml(i.versionAtPurchase)}</code>)`,
      ),
    ];
    await ctx.reply(lines.join('\n'), { parse_mode: 'HTML' });
  });

  bot.command('hotro', async (ctx) => {
    const msg = ctx.match.trim();
    if (!msg) {
      awaitingTicketChats.add(ctx.chat.id);
      await ctx.reply(
        '💬 Hãy nhắn nội dung cần hỗ trợ (mã đơn, mã nạp hoặc lỗi gặp phải) ngay trong tin nhắn tiếp theo. Gõ <code>/huy</code> để hủy.',
        { parse_mode: 'HTML' },
      );
      return;
    }
    await createAndForwardTicket(ctx, msg);
  });

  bot.command('huy', async (ctx) => {
    awaitingTicketChats.delete(ctx.chat.id);
    await ctx.reply('Đã hủy thao tác đang chờ.', {
      reply_markup: buildMainMenuKeyboard(config),
    });
  });

  // ---- INLINE CALLBACK QUERIES ----
  bot.callbackQuery('menu:home', async (ctx) => {
    await ctx.answerCallbackQuery();
    const settings = await store.getSettings();
    await ctx.reply(`<b>🏠 MENU CHÍNH — ${escapeHtml(settings.brandName)}</b>`, {
      parse_mode: 'HTML',
      reply_markup: buildMainMenuKeyboard(config),
    });
  });

  bot.callbackQuery('menu:products', async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendProductsList(ctx);
  });

  bot.callbackQuery('menu:status', async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendStatusBoard(ctx);
  });

  bot.callbackQuery('menu:coupons', async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendCouponsList(ctx);
  });

  bot.callbackQuery('menu:deposit', async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendDepositAmountPicker(ctx);
  });

  bot.callbackQuery('menu:account', async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendAccountSummary(ctx);
  });

  bot.callbackQuery('menu:faq', async (ctx) => {
    await ctx.answerCallbackQuery();
    const entries = kbEngine.listEntries().filter((e) => e.id !== 'kb-greeting').slice(0, 8);
    const kb = new InlineKeyboard();
    for (const item of entries) {
      kb.text(item.topic.slice(0, 38), `kb:${item.id}`).row();
    }
    kb.text('⬅️ Menu chính', 'menu:home');
    await ctx.reply('<b>❓ CÂU HỎI THƯỜNG GẶP (ĐÃ HUẤN LUYỆN)</b>\nChọn chủ đề bạn quan tâm:', {
      parse_mode: 'HTML',
      reply_markup: kb,
    });
  });

  bot.callbackQuery('menu:ticket', async (ctx) => {
    await ctx.answerCallbackQuery();
    if (ctx.chat?.id) awaitingTicketChats.add(ctx.chat.id);
    await ctx.reply(
      '💬 Hãy nhập nội dung cần hỗ trợ ngay ở tin nhắn tiếp theo — tôi sẽ chuyển trực tiếp cho Admin. Gõ <code>/huy</code> để hủy.',
      { parse_mode: 'HTML' },
    );
  });

  bot.callbackQuery(/^kb:(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const id = ctx.match[1];
    const item = kbEngine.listEntries().find((e) => e.id === id);
    if (!item) return;

    await ctx.reply(item.answerHtml, {
      parse_mode: 'HTML',
      reply_markup: buildQuickActionKeyboard(item.quickAction, config),
    });
  });

  bot.callbackQuery(/^prod:(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const slug = ctx.match[1] ?? '';
    const found = await store.getProductBySlug(slug);
    if (!found) {
      await ctx.reply('Sản phẩm không tồn tại hoặc đã tạm ẩn.');
      return;
    }
    await sendProductDetailCard(ctx, found.product);
  });

  bot.callbackQuery(/^dep_amt:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendVietQrCard(ctx, Number(ctx.match[1]));
  });

  bot.callbackQuery(/^dep_confirm:(\d+):([A-Z0-9_-]{4,48})$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const chatId = ctx.chat?.id;
    if (!chatId) return;

    const amount = Number(ctx.match[1]);
    const memo = ctx.match[2] ?? '';
    if (!Number.isFinite(amount) || amount < MIN_DEPOSIT_AMOUNT || amount > MAX_DEPOSIT_AMOUNT) {
      await ctx.reply('❌ Số tiền nạp nằm ngoài giới hạn hợp lệ (10.000 ₫ – 500.000.000 ₫).');
      return;
    }

    const user = await store.getUserByTelegramChatId(chatId);
    if (!user) {
      await ctx.reply(
        '⚠️ Bạn chưa liên kết tài khoản web. Hãy tạo mã 1 lần ở trang Ví (/vi) rồi chạy <code>/lienket MÃ_LIÊN_KẾT</code> trước khi gửi xác nhận.',
        { parse_mode: 'HTML' },
      );
      return;
    }
    if (user.status !== 'active') {
      await ctx.reply('❌ Tài khoản của bạn đang bị khóa, không thể gửi yêu cầu nạp tiền.');
      return;
    }

    const res = await store.createDepositFromTelegram({
      user,
      amount,
      transferContent: memo,
    });
    if (!res.ok) {
      await ctx.reply(`❌ ${escapeHtml(res.message)}`, { parse_mode: 'HTML' });
      return;
    }

    // Xóa nút xác nhận sau khi đã tạo lệnh thành công để chống bấm lặp nhiều lần
    await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => undefined);

    await ctx.reply(
      [
        `✅ <b>Đã ghi nhận yêu cầu nạp ${formatVND(res.data.amount)}</b>`,
        `• Mã lệnh: <code>${escapeHtml(res.data.depositCode)}</code>`,
        `• Nội dung CK: <code>${escapeHtml(res.data.transferContent)}</code>`,
        '',
        'Admin đã nhận được thông báo và sẽ cộng số dư vào ví của bạn ngay sau khi đối soát.',
      ].join('\n'),
      { parse_mode: 'HTML' },
    );

    await notifyAdminsNewDeposit(bot, config, res.data, 'Telegram Bot');
  });

  // ---- FREE-TEXT SMART KNOWLEDGE & PRODUCT-AWARE AUTO-REPLY ----
  bot.on('message:text', async (ctx) => {
    const text = ctx.message.text.trim();
    if (text.startsWith('/')) return;

    const chatId = ctx.chat.id;
    if (awaitingTicketChats.has(chatId)) {
      awaitingTicketChats.delete(chatId);
      await createAndForwardTicket(ctx, text);
      return;
    }

    // 1. Direct Order Code lookup (requires Admin or owning linked account — prevents IDOR)
    if (/^ORD-[A-Z0-9-]{4,28}$/i.test(text)) {
      const isAdminUser = config.adminChatIds.has(chatId);
      const linkedUser = isAdminUser ? null : await store.getUserByTelegramChatId(chatId);
      if (isAdminUser || (linkedUser && linkedUser.status === 'active')) {
        const ord = await store.findOrderByCode(text);
        if (ord && (isAdminUser || ord.userId === linkedUser?.id)) {
          await ctx.reply(
            `🧾 Đơn <code>${escapeHtml(ord.orderCode)}</code>: <b>${ord.status === 'completed' ? '✅ Hoàn tất' : '↩️ Đã hoàn tiền'}</b> — ${formatVND(ord.totalAmount)}`,
            { parse_mode: 'HTML' },
          );
          return;
        }
      }
      await ctx.reply(
        '🔒 Để bảo vệ quyền riêng tư, bạn cần liên kết tài khoản qua <code>/lienket MÃ_LIÊN_KẾT</code> và chỉ tra cứu được đơn hàng thuộc tài khoản của mình.',
        { parse_mode: 'HTML' },
      );
      return;
    }

    // 2. Hybrid trained Knowledge Engine + Live Product lookup
    const liveProducts = await store.listPublishedProducts();
    const matched = kbEngine.match(text, liveProducts);

    if (matched?.kind === 'product' && matched.product) {
      await sendProductDetailCard(ctx, matched.product);
      return;
    }

    if (matched?.kind === 'faq' && matched.entry) {
      await ctx.reply(matched.entry.answerHtml, {
        parse_mode: 'HTML',
        reply_markup: buildQuickActionKeyboard(matched.entry.quickAction, config),
      });
      return;
    }

    // 3. Record unanswered question for Admin `/chuabiet` self-training loop
    const username = ctx.from?.username
      ? `@${ctx.from.username}`
      : ctx.from?.first_name ?? `User #${chatId}`;
    kbEngine.recordUnanswered(chatId, username, text);

    await ctx.reply(
      '🤖 Câu hỏi này cần kỹ thuật viên kiểm tra kỹ hơn. Bạn có thể chọn nhanh bên dưới hoặc gõ <code>/hotro Nội dung</code> để gửi thẳng cho Admin hỗ trợ ngay:',
      { parse_mode: 'HTML', reply_markup: buildMainMenuKeyboard(config) },
    );
  });
}
