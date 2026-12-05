import { InlineKeyboard, type Bot } from 'grammy';
import type { BotConfig } from '../config.js';
import type { BotDataStore } from '../dataStore.js';
import type { KnowledgeBase } from '../knowledge.js';
import { escapeHtml, formatDateTime, formatVND, STATUS_BADGE } from '../formatters.js';
import type { ToolStatus } from '../types.js';

const VALID_STATUSES = new Set<ToolStatus>(['undetected', 'updating', 'maintenance']);

export function registerAdminHandlers(
  bot: Bot,
  store: BotDataStore,
  kbEngine: KnowledgeBase,
  config: BotConfig,
): void {
  const isAdmin = (chatId: number | undefined): boolean =>
    chatId !== undefined && config.adminChatIds.has(chatId);

  // /admin — Dashboard stats snapshot
  bot.command('admin', async (ctx) => {
    if (!isAdmin(ctx.chat.id)) {
      await ctx.reply(
        `⛔ Lệnh này chỉ dành cho Quản trị viên.\nGõ <code>/myid</code> để lấy Chat ID và dán vào <code>TELEGRAM_ADMIN_CHAT_IDS</code> trong <code>telegram-bot/.env</code>.`,
        { parse_mode: 'HTML' },
      );
      return;
    }

    const stats = await store.getAdminStats();
    const kbCount = kbEngine.listEntries().length;
    const unansweredCount = kbEngine.listUnanswered().length;

    const kb = new InlineKeyboard()
      .text(`⏳ Duyệt nạp (${stats.pendingDepositsCount})`, 'adm:pending')
      .text(`🧠 Câu chưa biết (${unansweredCount})`, 'adm:unanswered');
    if (config.hasPublicShopUrl) {
      kb.row().url('🌐 Mở Admin Web', `${config.shopPublicUrl}/admin`);
    }

    const text = [
      '<b>🛡️ BẢNG ĐIỀU KHIỂN QUẢN TRỊ NHANH</b>',
      'Chế độ dữ liệu: <b>Supabase Production</b>',
      '',
      `• Tổng doanh thu: <b>${formatVND(stats.totalRevenue)}</b> (${stats.completedOrders} đơn)`,
      `• Tổng nạp đã duyệt: <b>${formatVND(stats.totalApprovedDeposits)}</b>`,
      `• Chờ duyệt VietQR: <b>${stats.pendingDepositsCount} lệnh</b> (${formatVND(stats.pendingDepositsAmount)})`,
      `• Tổng khách hàng: <b>${stats.totalUsers}</b>`,
      `• Tool: 🟢 ${stats.undetectedCount} | 🟡 ${stats.updatingCount} | 🔴 ${stats.maintenanceCount}`,
      `• Bộ kiến thức đã train: <b>${kbCount} chủ đề</b> (${unansweredCount} câu khách mới chưa khớp)`,
      '',
      '<b>Lệnh vận hành &amp; Tự huấn luyện (Self-Train):</b>',
      '• <code>/pending</code> — Duyệt nạp tiền VietQR',
      '• <code>/status &lt;slug&gt; &lt;undetected|updating|maintenance&gt; [ghi chú]</code>',
      '• <code>/train từ khóa 1, từ khóa 2 | Câu trả lời</code> — Dạy thêm kiến thức mới',
      '• <code>/kienthuc</code> — Xem toàn bộ mẫu đã train',
      '• <code>/chuabiet</code> — Xem câu khách hỏi bot chưa biết để train',
      '• <code>/testbot &lt;câu hỏi&gt;</code> — Kiểm thử độ khớp của bot',
      '• <code>/traloi &lt;chat_id&gt; &lt;nội dung&gt;</code> — Trả lời ticket khách',
      '• <code>/broadcast &lt;nội dung&gt;</code> — Gửi thông báo hàng loạt',
    ].join('\n');

    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: kb });
  });

  async function sendPendingDeposits(chatId: number): Promise<void> {
    const pending = await store.listPendingDeposits();
    if (pending.length === 0) {
      await bot.api.sendMessage(chatId, '✅ Hiện không có lệnh nạp VietQR nào đang chờ duyệt.');
      return;
    }

    await bot.api.sendMessage(
      chatId,
      `<b>⏳ CÓ ${pending.length} LỆNH NẠP VIETQR CHỜ DUYỆT:</b>`,
      { parse_mode: 'HTML' },
    );

    for (const dep of pending) {
      const kb = new InlineKeyboard()
        .text('✅ Duyệt & Cộng ví', `adm_dep:ok:${dep.id}`)
        .text('❌ Từ chối', `adm_dep:no:${dep.id}`);

      const msg = [
        `• Mã: <code>${escapeHtml(dep.depositCode)}</code>`,
        `• Khách: <b>${escapeHtml(dep.userName)}</b> (${escapeHtml(dep.userEmail)})`,
        `• Số tiền: <b>+${formatVND(dep.amount)}</b>`,
        `• Nội dung CK: <code>${escapeHtml(dep.transferContent)}</code>`,
        `• Lúc: ${formatDateTime(dep.createdAt)}`,
      ].join('\n');

      await bot.api.sendMessage(chatId, msg, { parse_mode: 'HTML', reply_markup: kb });
    }
  }

  async function sendUnansweredQueue(chatId: number): Promise<void> {
    const items = kbEngine.listUnanswered();
    if (items.length === 0) {
      await bot.api.sendMessage(
        chatId,
        '✅ Tuyệt vời! Hiện chưa có câu hỏi tồn đọng nào mà bot chưa biết trả lời.',
      );
      return;
    }

    const lines = [
      `<b>🧠 CÁC CÂU HỎI KHÁCH HỎI BOT CHƯA KHỚP (${items.length})</b>`,
      '<i>Dùng lệnh /train để dạy bot ngay lập tức:</i>',
      '',
    ];
    for (const u of items.slice(0, 10)) {
      lines.push(
        `• <b>${escapeHtml(u.username)}</b>: "${escapeHtml(u.text)}"\n` +
          `  ↳ <code>/train ${escapeHtml(u.text.slice(0, 35))} | Câu trả lời của shop...</code>`,
      );
    }
    await bot.api.sendMessage(chatId, lines.join('\n'), { parse_mode: 'HTML' });
  }

  bot.command('pending', async (ctx) => {
    if (!isAdmin(ctx.chat.id)) {
      await ctx.reply('⛔ Không có quyền truy cập.');
      return;
    }
    await sendPendingDeposits(ctx.chat.id);
  });

  bot.callbackQuery('adm:pending', async (ctx) => {
    if (!isAdmin(ctx.chat?.id)) {
      await ctx.answerCallbackQuery({ text: 'Không có quyền Admin', show_alert: true });
      return;
    }
    await ctx.answerCallbackQuery();
    if (ctx.chat?.id) await sendPendingDeposits(ctx.chat.id);
  });

  bot.callbackQuery('adm:unanswered', async (ctx) => {
    if (!isAdmin(ctx.chat?.id)) {
      await ctx.answerCallbackQuery({ text: 'Không có quyền Admin', show_alert: true });
      return;
    }
    await ctx.answerCallbackQuery();
    if (ctx.chat?.id) await sendUnansweredQueue(ctx.chat.id);
  });

  // ---- SELF-TRAINING COMMANDS ----
  bot.command('train', async (ctx) => {
    if (!isAdmin(ctx.chat.id)) {
      await ctx.reply('⛔ Chỉ Quản trị viên mới có quyền huấn luyện bot.');
      return;
    }

    const raw = ctx.match.trim();
    const sep = raw.indexOf('|');
    if (sep === -1) {
      await ctx.reply(
        [
          '<b>🧠 Cú pháp dạy kiến thức mới cho Bot:</b>',
          '<code>/train từ khóa 1, từ khóa 2 | Nội dung câu trả lời</code>',
          '',
          '<b>Ví dụ thực tế:</b>',
          '<code>/train hỗ trợ ultraview, cài đặt giúp | Shop hỗ trợ cài đặt miễn phí qua UltraViewer từ 8h–23h mỗi ngày, bạn chỉ cần nhắn /hotro kèm ID UltraView nhé!</code>',
        ].join('\n'),
        { parse_mode: 'HTML' },
      );
      return;
    }

    const patternsPart = raw.slice(0, sep);
    const answerPart = raw.slice(sep + 1).trim();
    const patterns = patternsPart
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);

    if (patterns.length === 0 || answerPart.length < 4) {
      await ctx.reply('⚠️ Cần ít nhất 1 từ khóa (≥2 ký tự) và câu trả lời hợp lệ sau dấu <code>|</code>.', {
        parse_mode: 'HTML',
      });
      return;
    }

    const created = kbEngine.trainRule({
      patterns,
      answerHtml: escapeHtml(answerPart),
    });

    await ctx.reply(
      [
        `✅ <b>Đã huấn luyện kiến thức mới thành công!</b>`,
        `• ID: <code>${escapeHtml(created.id)}</code>`,
        `• Từ khóa đã học: <code>${escapeHtml(created.patterns.join(', '))}</code>`,
        `• Đã lưu bền vững vào <code>data/knowledge.json</code> và áp dụng ngay lập tức.`,
      ].join('\n'),
      { parse_mode: 'HTML' },
    );
  });

  bot.command('kienthuc', async (ctx) => {
    if (!isAdmin(ctx.chat.id)) {
      await ctx.reply('⛔ Lệnh này chỉ dành cho Quản trị viên.');
      return;
    }

    const list = kbEngine.listEntries();
    const lines = [`<b>📚 KHO KIẾN THỨC ĐÃ HUẤN LUYỆN (${list.length} chủ đề)</b>`, ''];
    for (const item of list.slice(0, 20)) {
      const badge = item.source === 'admin' ? '✨ Admin dạy' : '📘 Mặc định';
      lines.push(
        `• <code>${escapeHtml(item.id)}</code> [${badge}] — <b>${escapeHtml(item.topic)}</b> (${item.hitCount} lượt trả lời)`,
      );
    }
    lines.push('', 'Xóa mẫu bằng: <code>/xoakienthuc &lt;id&gt;</code>');
    await ctx.reply(lines.join('\n'), { parse_mode: 'HTML' });
  });

  bot.command('xoakienthuc', async (ctx) => {
    if (!isAdmin(ctx.chat.id)) {
      await ctx.reply('⛔ Lệnh này chỉ dành cho Quản trị viên.');
      return;
    }

    const id = ctx.match.trim();
    if (!id) {
      await ctx.reply('Nhập ID cần xóa. Ví dụ: <code>/xoakienthuc kb-adm-...</code>', {
        parse_mode: 'HTML',
      });
      return;
    }
    const deleted = kbEngine.deleteRule(id);
    await ctx.reply(deleted ? `✅ Đã xóa kiến thức <code>${escapeHtml(id)}</code>.` : '❌ Không tìm thấy ID này.', {
      parse_mode: 'HTML',
    });
  });

  bot.command('chuabiet', async (ctx) => {
    if (!isAdmin(ctx.chat.id)) {
      await ctx.reply('⛔ Lệnh này chỉ dành cho Quản trị viên.');
      return;
    }
    await sendUnansweredQueue(ctx.chat.id);
  });

  // /testbot <sample question> — inspect matching score & result (Admin-only)
  bot.command('testbot', async (ctx) => {
    if (!isAdmin(ctx.chat.id)) {
      await ctx.reply('⛔ Lệnh này chỉ dành cho Quản trị viên.');
      return;
    }
    const query = ctx.match.trim();
    if (!query) {
      await ctx.reply('Nhập câu hỏi thử nghiệm. Ví dụ: <code>/testbot tool mmo bn tiền</code>', {
        parse_mode: 'HTML',
      });
      return;
    }
    const products = await store.listPublishedProducts();
    const match = kbEngine.match(query, products);
    if (!match) {
      await ctx.reply(
        `🔍 Câu thử: "<i>${escapeHtml(query)}</i>"\n❌ Chưa khớp kiến thức nào (sẽ chuyển sang gợi ý Ticket).`,
        { parse_mode: 'HTML' },
      );
      return;
    }

    const targetName =
      match.kind === 'product'
        ? `Sản phẩm live: ${match.product?.name ?? ''}`
        : `Chủ đề FAQ: ${match.entry?.topic ?? ''} (${match.entry?.id ?? ''})`;

    await ctx.reply(
      `🔍 <b>Kết quả kiểm thử huấn luyện:</b>\n• Câu hỏi: "<i>${escapeHtml(query)}</i>"\n• Khớp: <b>${escapeHtml(targetName)}</b>\n• Điểm tin cậy: <b>${match.score}/100</b>`,
      { parse_mode: 'HTML' },
    );
  });

  // Approve / Reject Deposit inline buttons
  bot.callbackQuery(/^adm_dep:(ok|no):(.+)$/, async (ctx) => {
    if (!isAdmin(ctx.chat?.id)) {
      await ctx.answerCallbackQuery({
        text: 'Chỉ Admin mới được xử lý nạp tiền',
        show_alert: true,
      });
      return;
    }

    const action = ctx.match[1];
    const depositId = ctx.match[2] ?? '';

    const res =
      action === 'ok'
        ? await store.approveDeposit(depositId)
        : await store.rejectDeposit(depositId);

    if (!res.ok) {
      await ctx.answerCallbackQuery({ text: res.message, show_alert: true });
      return;
    }

    const dep = res.data;
    const statusLine =
      action === 'ok'
        ? `✅ <b>ĐÃ DUYỆT &amp; CỘNG ${formatVND(dep.amount)}</b>`
        : `❌ <b>ĐÃ TỪ CHỐI LỆNH NẠP</b>`;

    await ctx.answerCallbackQuery({
      text: action === 'ok' ? 'Đã duyệt thành công!' : 'Đã từ chối.',
    });

    try {
      await ctx.editMessageText(
        [
          statusLine,
          `• Mã lệnh: <code>${escapeHtml(dep.depositCode)}</code>`,
          `• Khách: <b>${escapeHtml(dep.userName)}</b> (${escapeHtml(dep.userEmail)})`,
          `• Nội dung CK: <code>${escapeHtml(dep.transferContent)}</code>`,
        ].join('\n'),
        { parse_mode: 'HTML' },
      );
    } catch {
      // Already edited
    }

    if (dep.userTelegramChatId) {
      const customerNote =
        action === 'ok'
          ? `✅ <b>Nạp ví thành công +${formatVND(dep.amount)}!</b>\nMã lệnh <code>${escapeHtml(dep.depositCode)}</code> đã được Admin duyệt và cộng vào ví của bạn.`
          : `❌ <b>Yêu cầu nạp ${formatVND(dep.amount)} bị từ chối.</b>\nMã lệnh: <code>${escapeHtml(dep.depositCode)}</code>\nLý do: ${escapeHtml(dep.note ?? 'Chưa ghi nhận chuyển khoản')}`;

      try {
        await bot.api.sendMessage(dep.userTelegramChatId, customerNote, { parse_mode: 'HTML' });
      } catch {
        // Ignore blocked user
      }
    }
  });

  // /status <slug> <undetected|updating|maintenance> [note]
  bot.command('status', async (ctx) => {
    if (!isAdmin(ctx.chat.id)) {
      await ctx.reply('⛔ Lệnh này chỉ dành cho Quản trị viên.');
      return;
    }

    const parts = ctx.match.trim().split(/\s+/);
    const slugQuery = parts[0];
    const nextStatus = parts[1]?.toLowerCase() as ToolStatus | undefined;
    const note = parts.slice(2).join(' ').trim() || undefined;

    if (!slugQuery || !nextStatus || !VALID_STATUSES.has(nextStatus)) {
      await ctx.reply(
        'Cú pháp:\n<code>/status &lt;từ_khóa_slug&gt; &lt;undetected|updating|maintenance&gt; [ghi chú]</code>\nVí dụ:\n<code>/status chronos undetected Đã tương thích Windows 24H2</code>',
        { parse_mode: 'HTML' },
      );
      return;
    }

    const res = await store.updateToolStatusBySlug(slugQuery, nextStatus, note);
    if (!res.ok) {
      await ctx.reply(`❌ ${escapeHtml(res.message)}`, { parse_mode: 'HTML' });
      return;
    }

    await ctx.reply(
      `✅ Đã cập nhật <b>${escapeHtml(res.data.name)}</b> → ${STATUS_BADGE[res.data.status]}` +
        (res.data.statusNote ? `\nGhi chú: <i>${escapeHtml(res.data.statusNote)}</i>` : ''),
      { parse_mode: 'HTML' },
    );
  });

  // /traloi <chat_id> <message>
  bot.command('traloi', async (ctx) => {
    if (!isAdmin(ctx.chat.id)) {
      await ctx.reply('⛔ Lệnh này chỉ dành cho Quản trị viên.');
      return;
    }

    const trimmed = ctx.match.trim();
    const firstSpace = trimmed.indexOf(' ');
    if (firstSpace === -1) {
      await ctx.reply('Cú pháp: <code>/traloi &lt;chat_id&gt; &lt;nội dung phản hồi&gt;</code>', {
        parse_mode: 'HTML',
      });
      return;
    }

    const targetChatId = Number(trimmed.slice(0, firstSpace));
    const replyBody = trimmed.slice(firstSpace + 1).trim();

    if (!Number.isInteger(targetChatId) || !replyBody) {
      await ctx.reply('⚠️ Chat ID hoặc nội dung phản hồi không hợp lệ.');
      return;
    }

    try {
      await bot.api.sendMessage(
        targetChatId,
        `<b>💬 PHẢN HỒI TỪ HỖ TRỢ ADMIN:</b>\n\n${escapeHtml(replyBody)}`,
        { parse_mode: 'HTML' },
      );
      await ctx.reply(`✅ Đã gửi phản hồi tới khách hàng (<code>${targetChatId}</code>).`, {
        parse_mode: 'HTML',
      });
    } catch {
      await ctx.reply('❌ Không thể gửi tin nhắn tới khách hàng này (có thể đã chặn bot).');
    }
  });

  // /broadcast <announcement>
  bot.command('broadcast', async (ctx) => {
    if (!isAdmin(ctx.chat.id)) {
      await ctx.reply('⛔ Lệnh này chỉ dành cho Quản trị viên.');
      return;
    }

    const content = ctx.match.trim();
    if (!content) {
      await ctx.reply('Cú pháp: <code>/broadcast Nội dung thông báo phát hành / khuyến mãi...</code>', {
        parse_mode: 'HTML',
      });
      return;
    }

    const recipients = await store.getBroadcastChatIds();
    let delivered = 0;

    for (const chatId of recipients) {
      if (config.adminChatIds.has(chatId)) continue;
      try {
        await bot.api.sendMessage(chatId, `<b>📢 THÔNG BÁO TỪ SHOP:</b>\n\n${escapeHtml(content)}`, {
          parse_mode: 'HTML',
        });
        delivered += 1;
      } catch {
        // Ignore unreachable user
      }
    }

    await ctx.reply(`✅ Đã gửi thông báo tới <b>${delivered}</b> khách hàng.`, {
      parse_mode: 'HTML',
    });
  });
}
