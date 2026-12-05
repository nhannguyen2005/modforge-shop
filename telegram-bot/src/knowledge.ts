import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BotProduct } from './types.js';

export type QuickActionKind = 'deposit' | 'status' | 'products' | 'coupons' | 'ticket' | 'account';

export interface KnowledgeEntry {
  readonly id: string;
  readonly topic: string;
  readonly patterns: readonly string[];
  readonly answerHtml: string;
  readonly quickAction?: QuickActionKind;
  readonly source: 'pretrained' | 'admin';
  readonly hitCount: number;
  readonly updatedAt: string;
}

export interface UnansweredQuestion {
  readonly id: string;
  readonly chatId: number;
  readonly username: string;
  readonly text: string;
  readonly askedAt: string;
}

interface PersistedKnowledgeFile {
  readonly version: 1;
  readonly entries: KnowledgeEntry[];
  readonly unanswered: UnansweredQuestion[];
}

export interface KnowledgeMatchResult {
  readonly kind: 'product' | 'faq';
  readonly score: number;
  readonly entry?: KnowledgeEntry;
  readonly product?: BotProduct;
}

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const KNOWLEDGE_PATH = resolve(CURRENT_DIR, '../data/knowledge.json');

const VIETNAMESE_STOPWORDS = new Set([
  'la', 'gi', 'co', 'khong', 'ko', 'k', 'dc', 'duoc', 'cho', 'minh', 'toi', 'em', 'anh',
  'chi', 'shop', 'ad', 'admin', 'bot', 'oi', 'a', 'nha', 'nhe', 'vay', 'the', 'nao', 'sao',
  'voi', 'cua', 'thi', 'va', 'hay', 'hoac', 'bi', 'ma', 'da', 'dang', 'se', 'tren', 'trong',
  'nay', 'kia', 'do', 'day', 'mot', 'cac', 'nhung', 'tu', 'den', 've', 'giup', 'hoi',
]);

// Common Vietnamese chat abbreviations & teencode normalized before matching
const SLANG_NORMALIZATION: readonly [RegExp, string][] = [
  [/\bko\b|\bk\b|\bkh\b/g, 'khong'],
  [/\bdc\b|\bđc\b/g, 'duoc'],
  [/\bbn\b|\bbnhiu\b|\bbao nhiu\b/g, 'bao nhieu'],
  [/\bck\b/g, 'chuyen khoan'],
  [/\bstk\b/g, 'so tai khoan'],
  [/\bnd\b/g, 'noi dung'],
  [/\btk\b/g, 'tai khoan'],
  [/\bsdt\b/g, 'so dien thoai'],
  [/\bacc\b/g, 'tai khoan'],
  [/\bpass\b/g, 'mat khau'],
  [/\bwin\b/g, 'windows'],
  [/\bvv\b/g, 'vinh vien'],
  [/\bctv\b/g, 'cong tac vien'],
  [/\bqr\b/g, 'vietqr'],
];

/**
 * Strips Vietnamese diacritics, lowercases, expands chat slang, and collapses whitespace.
 */
export function normalizeVietnamese(input: string): string {
  let out = input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  for (const [pattern, replacement] of SLANG_NORMALIZATION) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s+/g, ' ').trim();
}

function tokenize(normalized: string): string[] {
  return normalized
    .split(' ')
    .filter((tok) => tok.length >= 2 && !VIETNAMESE_STOPWORDS.has(tok));
}

function createPretrainedEntries(): KnowledgeEntry[] {
  const now = new Date().toISOString();
  const base: Omit<KnowledgeEntry, 'source' | 'hitCount' | 'updatedAt'>[] = [
    {
      id: 'kb-greeting',
      topic: 'Chào hỏi & Mở đầu tư vấn',
      patterns: [
        'xin chao',
        'hello',
        'chao shop',
        'chao admin',
        'co ai khong',
        'tu van giup',
        'can tu van',
        'hi',
        'alo',
      ],
      answerHtml: [
        '👋 <b>Xin chào! Trợ lý tự động ModForge sẵn sàng hỗ trợ bạn 24/7.</b>',
        '',
        'Bạn đang quan tâm đến nhóm nào?',
        '• <b>Tool MMO</b> (AirdropFlow, GhostProfile Anti-Detect, NetPulse Proxy)',
        '• <b>Mod Game &amp; Auto Script</b> (Vanguard HUD/FPS, Chronos Macro, Arcadia Loader)',
        '• <b>Nạp ví VietQR</b>, kiểm tra trạng thái hoặc hỗ trợ cài đặt',
        '',
        'Hãy nhắn thẳng câu hỏi (ví dụ: <i>"tool chạy nhiều ví giá bao nhiêu"</i>) hoặc chọn nút bên dưới!',
      ].join('\n'),
      quickAction: 'products',
    },
    {
      id: 'kb-pricing-lifetime',
      topic: 'Chính sách giá & Bản quyền trọn đời',
      patterns: [
        'gia bao nhieu',
        'gia sao',
        'bang gia',
        'mua vinh vien',
        'thue thang',
        'gia han',
        'ban quyen',
        'tra phi hang thang',
        'mua 1 lan',
        'mua mot lan',
      ],
      answerHtml: [
        '<b>💎 Chính sách giá &amp; Bản quyền tại ModForge:</b>',
        '• Tất cả sản phẩm đều bán theo mô hình <b>mua 1 lần, sở hữu vĩnh viễn</b> — KHÔNG thu phí gia hạn hàng tháng.',
        '• Giá hiện dao động từ <b>190.000 ₫ – 890.000 ₫</b> tùy sản phẩm (có giảm thêm khi dùng mã Coupon).',
        '• Sau khi mua, bạn được tải miễn phí mọi bản cập nhật phiên bản mới (v2, v3, v4...) trọn đời trong Kho Tool.',
        '',
        'Bấm <b>Xem danh mục Tool</b> để xem giá chi tiết từng phần mềm!',
      ].join('\n'),
      quickAction: 'products',
    },
    {
      id: 'kb-recommend-mmo',
      topic: 'Tư vấn chọn Tool MMO (Airdrop / Multi-Account / Proxy)',
      patterns: [
        'tool mmo',
        'chay airdrop',
        'lam airdrop',
        'chay nhieu vi',
        'nuoi tai khoan',
        'anti detect',
        'antidetect',
        'trinh duyet sach',
        'check proxy',
        'xoay ip',
        'tu dong hoa trinh duyet',
      ],
      answerHtml: [
        '<b>⚡ Gợi ý bộ Tool MMO tối ưu nhất hiện tại:</b>',
        '',
        '1. <b>AirdropFlow Multi-Wallet Runner (490.000 ₫)</b> — Chạy đa luồng 60+ profile testnet/MMO, xoay proxy tự động, giả lập thao tác người thật.',
        '2. <b>GhostProfile Anti-Detect Core (890.000 ₫)</b> — Tạo không giới hạn hồ sơ trình duyệt sạch Canvas/WebGL/AudioContext, mua 1 lần không tốn phí thuê tháng.',
        '3. <b>NetPulse Proxy Rotator &amp; Checker (190.000 ₫)</b> — Lọc 10.000+ HTTP/SOCKS5 proxy siêu tốc, phát hiện IP bẩn và xuất thẳng cho tool MMO.',
        '',
        '💡 <i>Mẹo tiết kiệm: Mua combo từ 600k nhập mã</i> <code>PRO20</code> <i>được giảm ngay 20% (tối đa 250.000 ₫)!</i>',
      ].join('\n'),
      quickAction: 'products',
    },
    {
      id: 'kb-recommend-game',
      topic: 'Tư vấn chọn Mod Game & Auto Script',
      patterns: [
        'mod game',
        'tang fps',
        'toi uu fps',
        'mod hud',
        'game ban sung',
        'auto farm',
        'auto click',
        'macro game',
        'treo may',
        'nap mod',
        'mmorpg',
      ],
      answerHtml: [
        '<b>🎮 Gợi ý Mod Game &amp; Auto Script nổi bật:</b>',
        '',
        '1. <b>Vanguard Tactical HUD &amp; FPS Pack (290.000 ₫ — 🟢 Undetected)</b> — Tăng ổn định 1% Low FPS, 12 preset HUD chiến thuật, gỡ sạch file gốc 1 nút bấm.',
        '2. <b>Chronos Low-Level Macro Engine (320.000 ₫)</b> — Auto chuột phím độ trễ &lt;1ms, nhận diện ảnh OpenCV tự farm MMORPG, gửi ảnh cảnh báo Telegram.',
        '3. <b>Arcadia UI Overhaul &amp; Mod Loader (240.000 ₫)</b> — Nạp nhiều mod bằng Virtual File System không hỏng thư mục game gốc.',
        '',
        '👉 Kiểm tra bảng trạng thái live trước khi mua bằng nút bên dưới.',
      ].join('\n'),
      quickAction: 'status',
    },
    {
      id: 'kb-deposit-vietqr',
      topic: 'Hướng dẫn nạp ví VietQR & Thanh toán',
      patterns: [
        'nap tien',
        'nap vi',
        'chuyen khoan',
        'vietqr',
        'so tai khoan',
        'thanh toan',
        'cach mua',
        'mua nhu the nao',
        'ngan hang',
        'momo',
      ],
      answerHtml: [
        '<b>💳 Hướng dẫn Nạp ví VietQR &amp; Mua hàng trong 1 phút:</b>',
        '1. Gõ <code>/nap 200000</code> (hoặc bấm nút <b>Tạo mã VietQR</b> bên dưới) để nhận mã QR điền sẵn số tiền &amp; nội dung.',
        '2. Mở app ngân hàng bất kỳ (hỗ trợ Napas 24/7), quét QR và <b>giữ nguyên nội dung chuyển khoản</b>.',
        '3. Bấm nút <b>✅ Tôi đã chuyển khoản</b> — Admin sẽ duyệt cộng số dư ngay lập tức.',
        '4. Vào website shop chọn tool, nhập mã giảm giá và thanh toán bằng số dư ví để mở khóa tải ngay!',
      ].join('\n'),
      quickAction: 'deposit',
    },
    {
      id: 'kb-transfer-issue',
      topic: 'Quên ghi nội dung chuyển khoản / Chưa cộng tiền',
      patterns: [
        'quen ghi noi dung',
        'sai noi dung',
        'chuyen nham',
        'chua thay cong tien',
        'chua cong vi',
        'nap lau qua',
        'chuyen khoan roi',
        'cho duyet lau',
      ],
      answerHtml: [
        '<b>🛟 Xử lý nạp tiền bị sai/quên nội dung chuyển khoản:</b>',
        'Đừng lo, tiền của bạn luôn an toàn 100%!',
        '',
        'Hãy gửi ngay tin nhắn theo mẫu:',
        '<code>/hotro Email tài khoản + Số tiền đã chuyển + Mã giao dịch ngân hàng</code>',
        '',
        'Admin sẽ đối soát sao kê ngân hàng và cộng thủ công vào ví của bạn trong vài phút.',
      ].join('\n'),
      quickAction: 'ticket',
    },
    {
      id: 'kb-download-updates',
      topic: 'Cách tải file, xem Changelog & kiểm định SHA-256',
      patterns: [
        'tai o dau',
        'tai file',
        'link tai',
        'download',
        'cap nhat',
        'ban moi nhat',
        'changelog',
        'sha256',
        'ma bam',
        'kho tool',
      ],
      answerHtml: [
        '<b>📥 Hướng dẫn tải tệp cài đặt &amp; cập nhật phiên bản:</b>',
        '• Đăng nhập website shop và mở mục <b>Kho đã mua (/kho-tool)</b>.',
        '• Bấm <b>Tải phiên bản mới nhất</b> hoặc mở mục <b>Phiên bản</b> để xem changelog và tải các bản build cũ hơn.',
        '• Đối chiếu mã <b>SHA-256</b> bằng lệnh PowerShell: <code>Get-FileHash ten_file.zip</code> để xác thực tệp nguyên vẹn.',
        '• Trên Telegram, vào mục <b>Ví (/vi)</b> lấy mã 1 lần rồi chạy <code>/lienket MÃ_LIÊN_KẾT</code> và gõ <code>/khotool</code> để xem nhanh các tool bạn đang sở hữu.',
      ].join('\n'),
      quickAction: 'account',
    },
    {
      id: 'kb-safety-undetected',
      topic: 'Độ an toàn, Undetected & Trạng thái bảo trì',
      patterns: [
        'undetected',
        'an toan',
        'bi ban',
        'khoa tai khoan game',
        'bao tri',
        'trang thai',
        'con chay duoc khong',
        'co bi phat hien khong',
        'co virus khong',
      ],
      answerHtml: [
        '<b>🛡️ Minh bạch trạng thái &amp; An toàn tệp tin:</b>',
        '• Mọi sản phẩm đều có bảng trạng thái theo thời gian thực: <b>🟢 Undetected</b> (ổn định), <b>🟡 Updating</b> (đang đồng bộ bản vá), <b>🔴 Maintenance</b> (bảo trì).',
        '• Toàn bộ gói phát hành đều công khai mã kiểm định <b>SHA-256</b> và ghi chú thay đổi rõ ràng.',
        '• Khuyến nghị kiểm tra trạng thái <b>🟢 Undetected</b> trước khi dùng bản mod game sau mỗi lần game cập nhật lớn.',
      ].join('\n'),
      quickAction: 'status',
    },
    {
      id: 'kb-troubleshooting',
      topic: 'Khắc phục lỗi không mở được Tool / Windows Defender / .NET',
      patterns: [
        'khong mo duoc',
        'loi cai dat',
        'windows defender',
        'defender chan',
        'bi xoa file',
        'thieu dotnet',
        'loi .net',
        'crash',
        'vang game',
        'man hinh trang',
        'loi proxy',
      ],
      answerHtml: [
        '<b>🛠️ 4 bước khắc phục nhanh 95% lỗi cài đặt trên Windows:</b>',
        '1. <b>Giải nén toàn bộ file .zip</b> ra một thư mục riêng (không chạy trực tiếp trong WinRAR/7-Zip).',
        '2. Cài đủ <b>.NET Desktop Runtime 8.0 (x64)</b> và <b>Visual C++ Redistributable 2015–2022</b>.',
        '3. Nếu Windows Defender báo nhầm với file đóng gói bảo vệ mã nguồn, hãy đối chiếu đúng mã <b>SHA-256</b> từ shop rồi thêm thư mục tool vào danh sách loại trừ.',
        '4. Chuột phải chọn <b>Run as Administrator</b> đối với Macro Engine / Mod Loader.',
        '',
        'Vẫn gặp lỗi? Gõ <code>/hotro [mô tả lỗi + tên tool]</code> để kỹ thuật viên hỗ trợ UltraViewer/AnyDesk!',
      ].join('\n'),
      quickAction: 'ticket',
    },
    {
      id: 'kb-coupons-dealer',
      topic: 'Mã giảm giá (Coupon), Combo & Hợp tác Đại lý',
      patterns: [
        'ma giam gia',
        'coupon',
        'voucher',
        'khuyen mai',
        'giam gia',
        'sale',
        'mua nhieu',
        'dai ly',
        'cong tac vien',
        'reseller',
      ],
      answerHtml: [
        '<b>🎟️ Ưu đãi Coupon &amp; Chính sách Cộng tác viên:</b>',
        '• Khách mới &amp; đơn lẻ có thể nhập mã trực tiếp trong ngăn Giỏ hàng trước khi bấm Thanh toán.',
        '• Đội nhóm MMO / Đại lý mua số lượng hoặc cần bản tùy biến riêng vui lòng gửi <code>/hotro Đăng ký đại lý</code> để nhận chiết khấu riêng.',
        '',
        'Bấm nút bên dưới để xem toàn bộ mã Coupon đang có hiệu lực ngay lúc này!',
      ].join('\n'),
      quickAction: 'coupons',
    },
    {
      id: 'kb-refund-warranty',
      topic: 'Chính sách bảo hành & Hoàn tiền về ví',
      patterns: [
        'hoan tien',
        'refund',
        'bao hanh',
        'doi san pham',
        'khong dung duoc',
        'tra lai',
      ],
      answerHtml: [
        '<b>🔄 Chính sách Bảo hành &amp; Hoàn tiền minh bạch:</b>',
        '• <b>Bảo hành trọn đời bản cập nhật</b> cho các sản phẩm đang duy trì phát triển.',
        '• Hỗ trợ <b>hoàn 100% số tiền về ví shop</b> nếu sản phẩm gặp lỗi kỹ thuật từ phía shop mà kỹ thuật viên không khắc phục được trong 24 giờ.',
        '• Gửi yêu cầu kèm mã đơn hàng bằng lệnh: <code>/hotro Hoàn tiền đơn ORD-... [lý do]</code>.',
      ].join('\n'),
      quickAction: 'ticket',
    },
    {
      id: 'kb-multi-device-os',
      topic: 'Hỗ trợ Windows / macOS & Số lượng máy sử dụng',
      patterns: [
        'macbook',
        'macos',
        'dien thoai',
        'android',
        'ios',
        'vps',
        'may ao',
        'may tinh',
        'dung duoc may may',
        'cau hinh',
      ],
      answerHtml: [
        '<b>💻 Tương thích hệ điều hành &amp; VPS:</b>',
        '• Hầu hết Tool MMO &amp; Mod Game hỗ trợ tốt <b>Windows 10 / 11 (64-bit)</b> và chạy mượt trên <b>VPS Windows</b>.',
        '• Riêng <b>GhostProfile Anti-Detect Core</b> có sẵn bản cho cả <b>Windows &amp; macOS (Apple Silicon)</b>.',
        '• Cấu hình khuyến nghị cho tool đa luồng MMO: RAM tối thiểu 8GB (16GB nếu chạy trên 30 luồng) và ổ SSD.',
      ].join('\n'),
      quickAction: 'products',
    },
  ];

  return base.map((item) => ({
    ...item,
    source: 'pretrained',
    hitCount: 0,
    updatedAt: now,
  }));
}

export class KnowledgeBase {
  private entries: KnowledgeEntry[] = [];
  private unanswered: UnansweredQuestion[] = [];

  constructor(private readonly filePath: string = KNOWLEDGE_PATH) {
    this.load();
  }

  private load(): void {
    try {
      if (existsSync(this.filePath)) {
        const raw = readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<PersistedKnowledgeFile>;
        if (Array.isArray(parsed.entries) && parsed.entries.length > 0) {
          this.entries = parsed.entries;
          this.unanswered = Array.isArray(parsed.unanswered) ? parsed.unanswered : [];
          return;
        }
      }
    } catch {
      // Fallback to fresh pre-trained entries
    }

    this.entries = createPretrainedEntries();
    this.unanswered = [];
    this.save();
  }

  private save(): void {
    try {
      const dir = dirname(this.filePath);
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
      const payload: PersistedKnowledgeFile = {
        version: 1,
        entries: this.entries,
        unanswered: this.unanswered.slice(0, 50),
      };
      writeFileSync(this.filePath, JSON.stringify(payload, null, 2), 'utf-8');
    } catch {
      // Ignore write failures silently
    }
  }

  public listEntries(): readonly KnowledgeEntry[] {
    return this.entries;
  }

  public listUnanswered(): readonly UnansweredQuestion[] {
    return this.unanswered;
  }

  public recordUnanswered(chatId: number, username: string, text: string): void {
    const clean = text.trim();
    if (clean.length < 3) return;
    const norm = normalizeVietnamese(clean);
    if (this.unanswered.some((u) => normalizeVietnamese(u.text) === norm)) return;

    this.unanswered.unshift({
      id: `uq-${Date.now().toString(36)}`,
      chatId,
      username,
      text: clean.slice(0, 220),
      askedAt: new Date().toISOString(),
    });
    if (this.unanswered.length > 50) {
      this.unanswered = this.unanswered.slice(0, 50);
    }
    this.save();
  }

  /**
   * Admin self-training API: teaches a new Q&A rule and persists it immediately.
   */
  public trainRule(params: {
    readonly patterns: readonly string[];
    readonly answerHtml: string;
    readonly topic?: string;
    readonly quickAction?: QuickActionKind;
  }): KnowledgeEntry {
    const cleanedPatterns = params.patterns
      .map((p) => normalizeVietnamese(p))
      .filter((p) => p.length >= 2);

    const entry: KnowledgeEntry = {
      id: `kb-adm-${Date.now().toString(36)}`,
      topic: params.topic?.trim() || `Tự huấn luyện: ${params.patterns[0]?.trim() ?? 'Chung'}`,
      patterns: cleanedPatterns,
      answerHtml: params.answerHtml.trim(),
      quickAction: params.quickAction,
      source: 'admin',
      hitCount: 0,
      updatedAt: new Date().toISOString(),
    };

    this.entries.unshift(entry);

    // Clear matching entries from unanswered queue once trained
    this.unanswered = this.unanswered.filter((uq) => {
      const uqNorm = normalizeVietnamese(uq.text);
      return !cleanedPatterns.some((pat) => uqNorm.includes(pat));
    });

    this.save();
    return entry;
  }

  public deleteRule(id: string): boolean {
    const before = this.entries.length;
    this.entries = this.entries.filter((e) => e.id !== id);
    if (this.entries.length !== before) {
      this.save();
      return true;
    }
    return false;
  }

  /**
   * Smart hybrid matcher:
   * 1. Detects direct mentions of live products in the shop catalog (price/status/version queries).
   * 2. Scores all pre-trained & admin-trained knowledge entries using exact phrase + token overlap.
   */
  public match(rawMessage: string, liveProducts: readonly BotProduct[]): KnowledgeMatchResult | null {
    const norm = normalizeVietnamese(rawMessage);
    if (norm.length < 2) return null;
    const msgTokens = new Set(tokenize(norm));

    // Step 1: Check direct specific product mention (e.g., "airdropflow giá bao nhiêu", "ghostprofile")
    let bestProduct: BotProduct | null = null;
    let bestProductScore = 0;

    for (const prod of liveProducts) {
      const nameNorm = normalizeVietnamese(prod.name);
      const slugBrand = normalizeVietnamese(prod.slug.split('-')[0] ?? '');
      const firstWord = nameNorm.split(' ')[0] ?? '';

      let pScore = 0;
      if (nameNorm && norm.includes(nameNorm)) {
        pScore = 100;
      } else if (firstWord.length >= 5 && norm.includes(firstWord)) {
        pScore = 72;
      } else if (slugBrand.length >= 5 && norm.includes(slugBrand)) {
        pScore = 70;
      }

      if (pScore > bestProductScore) {
        bestProductScore = pScore;
        bestProduct = prod;
      }
    }

    if (bestProduct && bestProductScore >= 70) {
      return { kind: 'product', score: bestProductScore, product: bestProduct };
    }

    // Step 2: Score knowledge entries (Admin-trained rules get +8 priority boost)
    let bestEntry: KnowledgeEntry | null = null;
    let bestScore = 0;

    for (const entry of this.entries) {
      let entryScore = 0;

      for (const rawPattern of entry.patterns) {
        const pat = normalizeVietnamese(rawPattern);
        if (!pat) continue;

        // Exact full message match
        if (norm === pat) {
          entryScore = Math.max(entryScore, 95);
          continue;
        }

        // Exact phrase containment (with word boundary for short words like "hi" / "alo")
        if (pat.length <= 3) {
          const escaped = pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`);
          if (re.test(norm)) {
            entryScore = Math.max(entryScore, 55);
          }
          continue;
        }

        if (norm.includes(pat)) {
          const phraseWeight = 50 + Math.min(35, pat.length * 1.8);
          entryScore = Math.max(entryScore, phraseWeight);
          continue;
        }

        // Token-level fuzzy overlap
        const patTokens = tokenize(pat);
        if (patTokens.length > 0 && msgTokens.size > 0) {
          let hits = 0;
          for (const t of patTokens) {
            if (msgTokens.has(t)) hits += 1;
          }
          const coverage = hits / patTokens.length;
          if (hits >= 2 && coverage >= 0.65) {
            entryScore = Math.max(entryScore, Math.round(40 + coverage * 30));
          }
        }
      }

      if (entryScore > 0 && entry.source === 'admin') {
        entryScore += 8;
      }

      if (entryScore > bestScore) {
        bestScore = entryScore;
        bestEntry = entry;
      }
    }

    if (bestEntry && bestScore >= 45) {
      // Increment hit counter and persist
      this.entries = this.entries.map((e) =>
        e.id === bestEntry!.id ? { ...e, hitCount: e.hitCount + 1 } : e,
      );
      this.save();
      return { kind: 'faq', score: bestScore, entry: bestEntry };
    }

    return null;
  }
}

