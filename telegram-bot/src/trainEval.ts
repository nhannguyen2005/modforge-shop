import { KnowledgeBase } from './knowledge.js';
import type { BotProduct } from './types.js';

interface EvalCase {
  readonly query: string;
  readonly expectedKind: 'product' | 'faq';
  readonly expectedIdOrSlug: string;
}

const EVAL_CATALOG_FIXTURE: readonly BotProduct[] = [
  {
    id: 'eval-airdrop-flow',
    slug: 'airdropflow-multi-wallet-runner',
    name: 'AirdropFlow Multi-Wallet Runner',
    shortDescription: 'Tool MMO đa luồng xoay proxy.',
    category: 'tool_mmo',
    platform: 'Windows 10/11',
    targetName: 'Web3 / Browser Automation',
    price: 490000,
    status: 'undetected',
    currentVersion: 'v3.4.2',
    features: [],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'eval-ghost-profile',
    slug: 'ghostprofile-antidetect-core',
    name: 'GhostProfile Anti-Detect Core',
    shortDescription: 'Trình duyệt Anti-Detect sạch Canvas/WebGL.',
    category: 'tool_mmo',
    platform: 'Windows & macOS',
    targetName: 'Multi-Account',
    price: 890000,
    status: 'undetected',
    currentVersion: 'v4.1.5',
    features: [],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'eval-vanguard-hud',
    slug: 'vanguard-tactical-hud-fps-pack',
    name: 'Vanguard Tactical HUD & FPS Pack',
    shortDescription: 'Mod HUD chiến thuật tối ưu FPS.',
    category: 'mod_game',
    platform: 'Windows 10/11',
    targetName: 'FPS Shooters',
    price: 290000,
    status: 'undetected',
    currentVersion: 'v2.8.0',
    features: [],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'eval-chronos-macro',
    slug: 'chronos-low-level-macro-engine',
    name: 'Chronos Low-Level Macro Engine',
    shortDescription: 'Macro auto chuột phím tích hợp OpenCV.',
    category: 'script_auto',
    platform: 'Windows 10/11',
    targetName: 'MMORPG',
    price: 320000,
    status: 'updating',
    currentVersion: 'v1.9.4',
    features: [],
    updatedAt: new Date().toISOString(),
  },
];

const TEST_CASES: readonly EvalCase[] = [
  { query: 'shop oi tu van giup minh', expectedKind: 'faq', expectedIdOrSlug: 'kb-greeting' },
  { query: 'gia bn vay shop? co phai thue thang ko?', expectedKind: 'faq', expectedIdOrSlug: 'kb-pricing-lifetime' },
  { query: 'co tool mmo chay nhieu vi lam airdrop ko?', expectedKind: 'faq', expectedIdOrSlug: 'kb-recommend-mmo' },
  { query: 'minh can mod game tang fps va auto farm', expectedKind: 'faq', expectedIdOrSlug: 'kb-recommend-game' },
  { query: 'cach nap tien qua qr nhu nao?', expectedKind: 'faq', expectedIdOrSlug: 'kb-deposit-vietqr' },
  { query: 'em ck quen ghi nd gio lam sao ad', expectedKind: 'faq', expectedIdOrSlug: 'kb-transfer-issue' },
  { query: 'mua xong tai file va xem changelog o dau', expectedKind: 'faq', expectedIdOrSlug: 'kb-download-updates' },
  { query: 'tool co undetected ko hay bi ban acc', expectedKind: 'faq', expectedIdOrSlug: 'kb-safety-undetected' },
  { query: 'loi windows defender xoa file khong mo duoc', expectedKind: 'faq', expectedIdOrSlug: 'kb-troubleshooting' },
  { query: 'shop co ma giam gia coupon nao ko', expectedKind: 'faq', expectedIdOrSlug: 'kb-coupons-dealer' },
  { query: 'chinh sach bao hanh hoan tien the nao', expectedKind: 'faq', expectedIdOrSlug: 'kb-refund-warranty' },
  { query: 'tool nay chay tren macbook hay vps dc ko', expectedKind: 'faq', expectedIdOrSlug: 'kb-multi-device-os' },
  { query: 'AirdropFlow giá bao nhiêu vậy shop?', expectedKind: 'product', expectedIdOrSlug: 'airdropflow-multi-wallet-runner' },
  { query: 'GhostProfile còn chạy ổn định không?', expectedKind: 'product', expectedIdOrSlug: 'ghostprofile-antidetect-core' },
  { query: 'Vanguard HUD co ban moi chua', expectedKind: 'product', expectedIdOrSlug: 'vanguard-tactical-hud-fps-pack' },
  { query: 'Chronos macro dang updating a?', expectedKind: 'product', expectedIdOrSlug: 'chronos-low-level-macro-engine' },
];

async function main(): Promise<void> {
  const kb = new KnowledgeBase();

  let passed = 0;
  for (const tc of TEST_CASES) {
    const res = kb.match(tc.query, EVAL_CATALOG_FIXTURE);
    const actualId = res?.kind === 'product' ? res.product?.slug : res?.entry?.id;
    const ok = res?.kind === tc.expectedKind && actualId === tc.expectedIdOrSlug;

    if (ok) {
      passed += 1;
      console.log(`PASS [${res.score}] "${tc.query}" -> ${actualId}`);
    } else {
      console.error(
        `FAIL "${tc.query}" -> expected ${tc.expectedKind}:${tc.expectedIdOrSlug}, got ${res?.kind ?? 'none'}:${actualId ?? 'none'}`,
      );
    }
  }

  console.log(`\nTraining Eval Summary: ${passed}/${TEST_CASES.length} passed (${Math.round((passed / TEST_CASES.length) * 100)}%)`);
  if (passed !== TEST_CASES.length) {
    process.exit(1);
  }
}

void main();
