export interface SiteConfig {
  brandName: string;
  tagline: string;
  description: string;
  supportEmail: string;
  telegramUrl: string;
  discordUrl: string;
  currency: 'VND';
  locale: 'vi-VN';
  defaultBank: {
    bankCode: string;
    bankName: string;
    accountNo: string;
    accountName: string;
    transferPrefix: string;
  };
}

/**
 * Thay đổi thông tin thương hiệu, kênh hỗ trợ và tài khoản nhận VietQR mặc định tại đây.
 * Trong Admin Dashboard (/admin/cai-dat), admin cũng có thể cập nhật trực tiếp mà không cần sửa code.
 */
export const SITE_CONFIG: SiteConfig = {
  brandName: 'ModForge',
  tagline: 'Nền tảng phân phối Tool MMO & Mod Game theo phiên bản',
  description:
    'Mua một lần, sở hữu trọn đời file tải trực tiếp kèm lịch sử cập nhật changelog, kiểm định mã băm SHA-256 và bảng trạng thái hoạt động minh bạch.',
  supportEmail: 'support@modforge.vn',
  telegramUrl: 'https://t.me/modforge_support',
  discordUrl: 'https://discord.gg/modforge',
  currency: 'VND',
  locale: 'vi-VN',
  defaultBank: {
    bankCode: 'MB',
    bankName: 'MB Bank (Ngân hàng Quân Đội)',
    accountNo: '098765432100',
    accountName: 'NGUYEN MINH KHOA',
    transferPrefix: 'MFNAP',
  },
};

export const SUPPORTED_BANKS = [
  { code: 'MB', name: 'MB Bank (Ngân hàng Quân Đội)' },
  { code: 'VCB', name: 'Vietcombank' },
  { code: 'TCB', name: 'Techcombank' },
  { code: 'ACB', name: 'ACB (Ngân hàng Á Châu)' },
  { code: 'BIDV', name: 'BIDV' },
  { code: 'VPB', name: 'VPBank' },
  { code: 'TPB', name: 'TPBank' },
  { code: 'ICB', name: 'VietinBank' },
  { code: 'STB', name: 'Sacombank' },
] as const;

