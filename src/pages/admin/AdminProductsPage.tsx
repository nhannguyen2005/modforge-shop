import React, { useDeferredValue, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, GitBranch, Upload, FileArchive, EyeOff } from 'lucide-react';
import { useApp, type ProductFormInput } from '../../context/AppContext';
import { CATEGORY_LABELS, formatDateTime, formatNumber, formatVND } from '../../lib/format';
import { Badge, ToolStatusBadge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { FormField, PageHeader, SearchField } from '../../components/ui/Primitives';
import type {
  ChangelogEntry,
  Product,
  ProductCategory,
  ProductRelease,
  ToolStatus,
} from '../../types';

const COVER_PRESETS = [
  { label: 'MMO Workflow', url: '/covers/cover-mmo-farm.jpg' },
  { label: 'Game Mod HUD', url: '/covers/cover-game-mod.jpg' },
  { label: 'Anti-Detect Core', url: '/covers/cover-antidetect.jpg' },
  { label: 'Macro Engine', url: '/covers/cover-macro-engine.jpg' },
  { label: 'Proxy Router', url: '/covers/cover-proxy-router.jpg' },
  { label: 'Mod Loader', url: '/covers/cover-mod-loader.jpg' },
] as const;

const CATEGORY_FILTERS: readonly (ProductCategory | 'all')[] = [
  'all',
  'tool_mmo',
  'mod_game',
  'script_auto',
  'utility',
];

const EMPTY_PRODUCT_FORM: ProductFormInput = {
  name: '',
  slug: '',
  shortDescription: '',
  description: '',
  category: 'tool_mmo',
  platform: 'Windows 10/11 (64-bit)',
  targetName: '',
  price: 290000,
  originalPrice: undefined,
  status: 'undetected',
  statusNote: 'Đã kiểm định hoạt động ổn định',
  isFeatured: false,
  isPublished: true,
  coverUrl: '/covers/cover-mmo-farm.jpg',
  requirements: 'Windows 10/11 64-bit, RAM 8GB',
  features: ['Cập nhật miễn phí trọn đời', 'Kiểm chứng tệp tải SHA-256'],
};

export const AdminProductsPage: React.FC = () => {
  const {
    db,
    releasesByProductIdMap,
    saveProduct,
    deleteProduct,
    uploadReleaseFile,
    publishRelease,
    deleteRelease,
  } = useApp();
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | 'all'>('all');

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [form, setForm] = useState<ProductFormInput>(EMPTY_PRODUCT_FORM);
  const [featuresText, setFeaturesText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [releaseTarget, setReleaseTarget] = useState<Product | null>(null);
  const [relVersion, setRelVersion] = useState('');
  const [relNotes, setRelNotes] = useState('');
  const [relFileName, setRelFileName] = useState('');
  const [relFileSize, setRelFileSize] = useState('');
  const [relFileUrl, setRelFileUrl] = useState('');
  const [relSha, setRelSha] = useState('');
  const [relChangesText, setRelChangesText] = useState('');
  const [relError, setRelError] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [deleteProductTarget, setDeleteProductTarget] = useState<Product | null>(null);
  const [deleteReleaseTarget, setDeleteReleaseTarget] = useState<ProductRelease | null>(null);

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return db.products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.targetName.toLowerCase().includes(q) ||
        p.currentVersion.toLowerCase().includes(q)
      );
    });
  }, [db.products, deferredSearch, categoryFilter]);

  const targetReleases = useMemo(
    () => (releaseTarget ? releasesByProductIdMap.get(releaseTarget.id) ?? [] : []),
    [releasesByProductIdMap, releaseTarget],
  );

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_PRODUCT_FORM);
    setFeaturesText(EMPTY_PRODUCT_FORM.features.join('\n'));
    setFormError(null);
    setProductModalOpen(true);
  };

  const openEditModal = (prod: Product) => {
    setEditingProduct(prod);
    setForm({
      name: prod.name,
      slug: prod.slug,
      shortDescription: prod.shortDescription,
      description: prod.description,
      category: prod.category,
      platform: prod.platform,
      targetName: prod.targetName,
      price: prod.price,
      originalPrice: prod.originalPrice,
      status: prod.status,
      statusNote: prod.statusNote ?? '',
      isFeatured: prod.isFeatured,
      isPublished: prod.isPublished,
      coverUrl: prod.coverUrl,
      requirements: prod.requirements,
      features: [...prod.features],
    });
    setFeaturesText(prod.features.join('\n'));
    setFormError(null);
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const features = featuresText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const res = await saveProduct({ ...form, features }, editingProduct?.id);
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setProductModalOpen(false);
  };

  const openReleaseModal = (prod: Product) => {
    setReleaseTarget(prod);
    setRelVersion('');
    setRelNotes('');
    setRelFileName('');
    setRelFileSize('');
    setRelFileUrl('');
    setRelSha('');
    setRelChangesText(
      'added: Bổ sung tính năng mới\nimproved: Tối ưu hiệu năng\nfixed: Sửa lỗi ổn định',
    );
    setRelError(null);
  };

  const handleReleaseFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !releaseTarget) return;
    setRelError(null);
    setUploadingFile(true);
    const versionTag = relVersion.trim() || 'latest';
    const res = await uploadReleaseFile(releaseTarget.slug, versionTag, file);
    setUploadingFile(false);
    e.target.value = '';
    if (!res.ok) {
      setRelError(res.message);
      return;
    }
    setRelFileUrl(res.data.fileUrl);
    setRelFileName(res.data.fileName);
    setRelFileSize(res.data.fileSize);
    setRelSha(res.data.sha256);
  };

  const handlePublishRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!releaseTarget) return;
    setRelError(null);

    const parsedChanges: ChangelogEntry[] = relChangesText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        if (line.toLowerCase().startsWith('fixed:')) {
          return { type: 'fixed', text: line.slice(6).trim() };
        }
        if (line.toLowerCase().startsWith('improved:')) {
          return { type: 'improved', text: line.slice(9).trim() };
        }
        if (line.toLowerCase().startsWith('added:')) {
          return { type: 'added', text: line.slice(6).trim() };
        }
        return { type: 'improved', text: line };
      });

    const res = await publishRelease(releaseTarget.id, {
      version: relVersion,
      releaseNotes: relNotes,
      changes: parsedChanges,
      fileName: relFileName,
      fileSize: relFileSize,
      fileUrl: relFileUrl,
      sha256: relSha,
    });
    if (!res.ok) {
      setRelError(res.message);
      return;
    }
    setRelVersion('');
    setRelNotes('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quản lý Sản phẩm & Phiên bản tải về"
        subtitle="Thêm/sửa Tool MMO, Mod Game và phát hành bản cập nhật mới kèm lịch sử changelog."
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="btn-aurora inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>Thêm sản phẩm mới</span>
          </button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchField
          value={search}
          onChange={setSearch}
          label="Tìm sản phẩm theo tên hoặc phiên bản"
          placeholder="Tìm theo tên hoặc phiên bản…"
          className="w-full max-w-xs"
        />

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc danh mục sản phẩm">
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={categoryFilter === cat}
              onClick={() => setCategoryFilter(cat)}
              style={categoryFilter === cat ? { background: 'var(--accent-gradient)' } : undefined}
              className={`btn-tactile rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                categoryFilter === cat
                  ? 'border-transparent text-white shadow-xs'
                  : 'border-[var(--border-subtle)] bg-white text-[var(--ink-secondary)] hover:border-[var(--accent-primary-border)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {cat === 'all' ? 'Tất cả' : CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      <div className="aurora-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono-code text-xs font-semibold text-[var(--ink-muted)]">
                <th className="px-5 py-3">Sản phẩm</th>
                <th className="px-4 py-3">Danh mục</th>
                <th className="px-4 py-3">Phiên bản</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Giá bán</th>
                <th className="px-4 py-3 text-right">Lượt tải</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((p) => {
                const releaseCount = releasesByProductIdMap.get(p.id)?.length ?? 0;
                return (
                  <tr key={p.id} className="transition-colors hover:bg-[var(--bg-canvas)]">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.coverUrl}
                          alt={p.name}
                          width={64}
                          height={44}
                          loading="lazy"
                          decoding="async"
                          className="h-11 w-16 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate font-semibold text-[var(--ink-primary)]">
                              {p.name}
                            </p>
                            {!p.isPublished ? (
                              <span
                                title="Đang ẩn khỏi cửa hàng"
                                className="text-[var(--ink-muted)]"
                              >
                                <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
                              </span>
                            ) : null}
                          </div>
                          <p className="truncate text-xs text-[var(--ink-muted)]">{p.targetName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone="neutral">{CATEGORY_LABELS[p.category]}</Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-mono-code text-xs font-semibold text-[var(--accent-primary-text)]">
                        {p.currentVersion}
                      </span>
                      <p className="text-[11px] text-[var(--ink-muted)]">{releaseCount} bản build</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <ToolStatusBadge status={p.status} display="code" />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-code font-bold text-[var(--ink-primary)] tabular-nums">
                      {formatVND(p.price)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-code text-xs font-medium text-[var(--ink-secondary)] tabular-nums">
                      {formatNumber(p.totalDownloads)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openReleaseModal(p)}
                          className="btn-tint inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
                        >
                          <GitBranch aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>Phiên bản</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          aria-label={`Sửa ${p.name}`}
                          className="btn-boutique flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        >
                          <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteProductTarget(p)}
                          aria-label={`Xóa ${p.name}`}
                          className="btn-boutique flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:border-[var(--status-danger-border)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)]"
                        >
                          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Create/Edit Modal */}
      <Modal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={editingProduct ? `Chỉnh sửa: ${editingProduct.name}` : 'Thêm sản phẩm mới'}
        subtitle="Thiết lập thông tin hiển thị, giá bán và trạng thái tương thích."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Tên sản phẩm" required>
              {(props) => (
                <input
                  {...props}
                  name="name"
                  type="text"
                  autoComplete="off"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="aurora-input h-10 w-full px-3 text-sm"
                />
              )}
            </FormField>
            <FormField label="Danh mục">
              {(props) => (
                <select
                  {...props}
                  name="category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as ProductCategory })}
                  className="aurora-input h-10 w-full px-3 text-sm"
                >
                  <option value="tool_mmo">Tool MMO</option>
                  <option value="mod_game">Mod Game</option>
                  <option value="script_auto">Auto Script</option>
                  <option value="utility">Tiện ích hệ thống</option>
                </select>
              )}
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Giá bán (VNĐ)" required>
              {(props) => (
                <input
                  {...props}
                  name="price"
                  type="number"
                  inputMode="numeric"
                  autoComplete="off"
                  min={0}
                  step={1000}
                  required
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                  className="aurora-input h-10 w-full px-3 font-mono-code text-sm tabular-nums"
                />
              )}
            </FormField>
            <FormField label="Giá gốc (tùy chọn)">
              {(props) => (
                <input
                  {...props}
                  name="originalPrice"
                  type="number"
                  inputMode="numeric"
                  autoComplete="off"
                  min={0}
                  step={1000}
                  value={form.originalPrice ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      originalPrice: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  placeholder="Để trống nếu không giảm…"
                  className="aurora-input h-10 w-full px-3 font-mono-code text-sm tabular-nums"
                />
              )}
            </FormField>
            <FormField label="Trạng thái Tool">
              {(props) => (
                <select
                  {...props}
                  name="status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as ToolStatus })}
                  className="aurora-input h-10 w-full px-3 text-sm"
                >
                  <option value="undetected">Undetected (Ổn định)</option>
                  <option value="updating">Updating (Đang cập nhật)</option>
                  <option value="maintenance">Maintenance (Bảo trì)</option>
                </select>
              )}
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Mục tiêu hỗ trợ (Game / Nền tảng MMO)">
              {(props) => (
                <input
                  {...props}
                  type="text"
                  value={form.targetName}
                  onChange={(e) => setForm({ ...form, targetName: e.target.value })}
                  placeholder="VD: Web3 / FPS / MMORPG"
                  className="aurora-input h-10 w-full px-3 text-sm"
                />
              )}
            </FormField>
            <FormField label="Hệ điều hành hỗ trợ">
              {(props) => (
                <input
                  {...props}
                  type="text"
                  value={form.platform}
                  onChange={(e) => setForm({ ...form, platform: e.target.value })}
                  className="aurora-input h-10 w-full px-3 text-sm"
                />
              )}
            </FormField>
          </div>

          <FormField label="Ảnh bìa sản phẩm (chọn mẫu hoặc dán URL)">
            {(props) => (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {COVER_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setForm({ ...form, coverUrl: preset.url })}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        form.coverUrl === preset.url
                          ? 'border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  {...props}
                  name="coverUrl"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={form.coverUrl}
                  onChange={(e) => setForm({ ...form, coverUrl: e.target.value })}
                  className="aurora-input h-10 w-full px-3 font-mono-code text-xs"
                />
              </div>
            )}
          </FormField>

          <FormField label="Mô tả ngắn (hiển thị trên thẻ cửa hàng)" required>
            {(props) => (
              <input
                {...props}
                type="text"
                required
                value={form.shortDescription}
                onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                className="aurora-input h-10 w-full px-3 text-sm"
              />
            )}
          </FormField>

          <FormField label="Mô tả chi tiết">
            {(props) => (
              <textarea
                {...props}
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="aurora-input w-full p-3 text-sm"
              />
            )}
          </FormField>

          <FormField label="Danh sách tính năng (mỗi dòng 1 ý)">
            {(props) => (
              <textarea
                {...props}
                rows={3}
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
                className="aurora-input w-full p-3 text-sm"
              />
            )}
          </FormField>

          <div className="flex flex-wrap items-center gap-5 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--ink-secondary)]">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                className="h-4 w-4 rounded accent-[#4f46e5]"
              />
              <span>Hiển thị mở bán công khai</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--ink-secondary)]">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                className="h-4 w-4 rounded accent-[#4f46e5]"
              />
              <span>Gắn nổi bật</span>
            </label>
          </div>

          {formError ? (
            <p
              role="alert"
              className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger)]"
            >
              {formError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => setProductModalOpen(false)}
              className="btn-boutique h-10 rounded-xl px-4 text-sm font-semibold"
            >
              Hủy
            </button>
            <button type="submit" className="btn-aurora h-10 rounded-xl px-5 text-sm font-semibold">
              {editingProduct ? 'Lưu thay đổi' : 'Tạo sản phẩm'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Release & Changelog Manager Modal */}
      <Modal
        open={Boolean(releaseTarget)}
        onClose={() => setReleaseTarget(null)}
        title={releaseTarget ? `Quản lý phiên bản: ${releaseTarget.name}` : ''}
        subtitle="Phát hành bản build mới tự động cập nhật phiên bản hiện tại cho toàn bộ khách đã mua."
        maxWidthClass="max-w-2xl"
      >
        {releaseTarget ? (
          <div className="space-y-6">
            <form
              onSubmit={handlePublishRelease}
              className="space-y-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                  <Upload aria-hidden="true" className="h-4 w-4 text-[var(--accent-indigo)]" />
                  <span>Phát hành phiên bản mới</span>
                </h4>
                <label className="btn-tint inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold">
                  <Upload aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>
                    {uploadingFile ? 'Đang tải tệp & tính SHA-256…' : 'Tải tệp lên Supabase Storage'}
                  </span>
                  <input
                    type="file"
                    name="releaseArchive"
                    disabled={uploadingFile}
                    onChange={(e) => void handleReleaseFileSelected(e)}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <FormField label="Phiên bản (VD: v3.5.0)" required>
                  {(props) => (
                    <input
                      {...props}
                      name="version"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      required
                      value={relVersion}
                      onChange={(e) => setRelVersion(e.target.value)}
                      placeholder="v3.5.0"
                      className="aurora-input h-9 w-full px-3 font-mono-code text-sm"
                    />
                  )}
                </FormField>
                <FormField label="Tên tệp tải về" required>
                  {(props) => (
                    <input
                      {...props}
                      name="fileName"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      required
                      value={relFileName}
                      onChange={(e) => setRelFileName(e.target.value)}
                      className="aurora-input h-9 w-full px-3 font-mono-code text-xs"
                    />
                  )}
                </FormField>
                <FormField label="Dung lượng">
                  {(props) => (
                    <input
                      {...props}
                      name="fileSize"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      value={relFileSize}
                      onChange={(e) => setRelFileSize(e.target.value)}
                      placeholder="42.5 MB"
                      className="aurora-input h-9 w-full px-3 text-sm"
                    />
                  )}
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField label="Đường dẫn Supabase Storage hoặc Link HTTPS" required>
                  {(props) => (
                    <input
                      {...props}
                      name="fileUrl"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      required
                      value={relFileUrl}
                      onChange={(e) => setRelFileUrl(e.target.value)}
                      placeholder="slug/v1.0.0/ten_file.zip hoặc https://…"
                      className="aurora-input h-9 w-full px-3 font-mono-code text-xs"
                    />
                  )}
                </FormField>
                <FormField label="Mã băm SHA-256 (tự điền khi tải tệp lên)">
                  {(props) => (
                    <input
                      {...props}
                      name="sha256"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      value={relSha}
                      onChange={(e) => setRelSha(e.target.value)}
                      placeholder="64 ký tự hex SHA-256…"
                      className="aurora-input h-9 w-full px-3 font-mono-code text-xs"
                    />
                  )}
                </FormField>
              </div>

              <FormField label="Tóm tắt bản cập nhật" required>
                {(props) => (
                  <input
                    {...props}
                    name="releaseNotes"
                    type="text"
                    autoComplete="off"
                    required
                    value={relNotes}
                    onChange={(e) => setRelNotes(e.target.value)}
                    placeholder="Mô tả ngắn thay đổi chính của phiên bản này…"
                    className="aurora-input h-9 w-full px-3 text-sm"
                  />
                )}
              </FormField>

              <FormField label="Chi tiết Changelog (bắt đầu mỗi dòng bằng added:, improved:, fixed:)">
                {(props) => (
                  <textarea
                    {...props}
                    rows={3}
                    value={relChangesText}
                    onChange={(e) => setRelChangesText(e.target.value)}
                    className="aurora-input w-full p-2.5 font-mono-code text-xs"
                  />
                )}
              </FormField>

              {relError ? (
                <p role="alert" className="text-xs text-[var(--status-danger)]">
                  {relError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={uploadingFile}
                className="btn-aurora h-9 rounded-xl px-4 text-xs font-semibold disabled:opacity-60"
              >
                Phát hành bản cập nhật
              </button>
            </form>

            <div>
              <h4 className="text-sm font-bold text-[var(--ink-primary)]">
                Các phiên bản đã phát hành ({targetReleases.length})
              </h4>
              <div className="mt-3 space-y-2.5">
                {targetReleases.map((rel) => (
                  <div
                    key={rel.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-code text-sm font-bold text-[var(--accent-primary-text)]">
                          {rel.version}
                        </span>
                        {rel.isLatest ? <Badge tone="violet">Hiện tại</Badge> : null}
                        <span className="font-mono-code text-xs text-[var(--ink-muted)]">
                          {formatDateTime(rel.releasedAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--ink-secondary)]">{rel.releaseNotes}</p>
                      <p className="mt-1 flex items-center gap-1.5 font-mono-code text-[11px] text-[var(--ink-muted)]">
                        <FileArchive aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>
                          {rel.fileName} ({rel.fileSize})
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteReleaseTarget(rel)}
                      aria-label={`Xóa bản ${rel.version}`}
                      className="btn-tactile flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)]"
                    >
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Confirm Delete Product Modal */}
      <Modal
        open={Boolean(deleteProductTarget)}
        onClose={() => setDeleteProductTarget(null)}
        title="Xác nhận xóa sản phẩm"
        subtitle="Thao tác này sẽ gỡ sản phẩm và toàn bộ lịch sử phiên bản kèm theo khỏi danh mục."
        maxWidthClass="max-w-md"
      >
        {deleteProductTarget ? (
          <div className="space-y-4">
            <p className="text-sm text-[var(--ink-secondary)]">
              Bạn có chắc chắn muốn xóa sản phẩm{' '}
              <strong className="text-[var(--ink-primary)]">{deleteProductTarget.name}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteProductTarget(null)}
                className="btn-boutique h-9 rounded-xl px-4 text-xs font-semibold"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = deleteProductTarget.id;
                  setDeleteProductTarget(null);
                  void deleteProduct(id);
                }}
                className="btn-tactile h-9 rounded-xl bg-[#e11d48] px-4 text-xs font-semibold text-white hover:bg-[#be123c]"
              >
                Xóa sản phẩm
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Confirm Delete Release Modal */}
      <Modal
        open={Boolean(deleteReleaseTarget)}
        onClose={() => setDeleteReleaseTarget(null)}
        title="Xác nhận xóa bản phát hành"
        subtitle="Bản build bị xóa sẽ không còn hiển thị trong danh sách tải về của khách hàng."
        maxWidthClass="max-w-md"
      >
        {deleteReleaseTarget ? (
          <div className="space-y-4">
            <p className="text-sm text-[var(--ink-secondary)]">
              Xóa phiên bản{' '}
              <strong translate="no" className="font-mono-code text-[var(--ink-primary)]">
                {deleteReleaseTarget.version}
              </strong>{' '}
              ({deleteReleaseTarget.fileName})?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteReleaseTarget(null)}
                className="btn-boutique h-9 rounded-xl px-4 text-xs font-semibold"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = deleteReleaseTarget.id;
                  setDeleteReleaseTarget(null);
                  void deleteRelease(id);
                }}
                className="btn-tactile h-9 rounded-xl bg-[#e11d48] px-4 text-xs font-semibold text-white hover:bg-[#be123c]"
              >
                Xóa phiên bản
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};
