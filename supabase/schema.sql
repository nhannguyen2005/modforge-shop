-- ============================================================================
-- ModForge — Production Supabase PostgreSQL Schema (Hardened & Optimized)
-- Tuân thủ Supabase Postgres Best Practices:
--   • Private schema + SECURITY DEFINER với SET search_path = '' & REVOKE PUBLIC
--   • Scalar subselect (select auth.uid()) & (select private.is_admin()) trong RLS
--   • Đầy đủ B-Tree index cho mọi Foreign Key, Composite Index & Partial Index
--   • Consistent lock ordering (FOR UPDATE ... ORDER BY) chống deadlock
--   • Private Storage Bucket RLS chỉ cho phép người đã mua hoặc Admin tải file
-- ============================================================================

create extension if not exists "pgcrypto";

-- Private schema không expose qua PostgREST API cho các hàm bảo mật nội bộ
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ----------------------------------------------------------------------------
-- 1. PROFILES (1-1 với auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  role text not null default 'user' check (role in ('admin', 'user')),
  status text not null default 'active' check (status in ('active', 'banned')),
  balance bigint not null default 0 check (balance >= 0),
  created_at timestamptz not null default now(),
  last_active_at timestamptz not null default now()
);

create index if not exists idx_profiles_role_status
  on public.profiles (role, status);

-- Trigger tự tạo profile khi user đăng ký mới trên Supabase Auth
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role, status, balance)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)),
    'user', -- Luôn mặc định 'user', không tin tưởng role từ client metadata
    'active',
    0
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure private.handle_new_user();

-- Helper kiểm tra quyền Admin đặt trong private schema (cache 1 lần/query khi bọc trong SELECT)
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
      and status = 'active'
  );
$$;

revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

-- ----------------------------------------------------------------------------
-- 2. PRODUCTS
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  short_description text not null default '',
  description text not null default '',
  category text not null check (category in ('tool_mmo', 'mod_game', 'script_auto', 'utility')),
  platform text not null default 'Windows 10/11 (64-bit)',
  target_name text not null default '',
  price bigint not null check (price >= 0),
  original_price bigint check (original_price is null or original_price >= price),
  status text not null default 'undetected' check (status in ('undetected', 'updating', 'maintenance')),
  status_note text,
  is_featured boolean not null default false,
  is_published boolean not null default true,
  cover_url text not null default '',
  current_version text not null default 'v1.0.0',
  total_downloads integer not null default 0 check (total_downloads >= 0),
  requirements text not null default '',
  features text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Partial index cho storefront chỉ quét sản phẩm đang mở bán
create index if not exists idx_products_published_catalog
  on public.products (category, status, updated_at desc)
  where is_published = true;

-- ----------------------------------------------------------------------------
-- 3. PRODUCT RELEASES
-- ----------------------------------------------------------------------------
create table if not exists public.product_releases (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  version text not null,
  release_notes text not null default '',
  changes jsonb not null default '[]'::jsonb,
  file_name text not null,
  file_size text not null default '',
  file_url text not null,
  sha256 text not null default '',
  is_latest boolean not null default false,
  released_at timestamptz not null default now(),
  unique (product_id, version)
);

-- FK + sort index
create index if not exists idx_product_releases_product_released
  on public.product_releases (product_id, released_at desc);

-- Đảm bảo mỗi sản phẩm chỉ có tối đa 1 bản latest tại một thời điểm
create unique index if not exists idx_product_releases_single_latest
  on public.product_releases (product_id)
  where is_latest = true;

-- ----------------------------------------------------------------------------
-- 4. COUPONS
-- ----------------------------------------------------------------------------
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text not null default '',
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value bigint not null check (discount_value > 0),
  min_order_amount bigint not null default 0 check (min_order_amount >= 0),
  max_discount_amount bigint check (max_discount_amount is null or max_discount_amount > 0),
  max_uses integer not null default 100 check (max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  expires_at timestamptz not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint chk_coupons_percent_range check (
    discount_type <> 'percent' or (discount_value between 1 and 95)
  )
);

-- Partial index cho tra cứu nhanh coupon đang kích hoạt khi checkout
create index if not exists idx_coupons_active_code
  on public.coupons (upper(code))
  where is_active = true;

-- ----------------------------------------------------------------------------
-- 5. ORDERS & ORDER ITEMS
-- ----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  user_id uuid not null references public.profiles(id) on delete restrict,
  subtotal bigint not null check (subtotal >= 0),
  discount_amount bigint not null default 0 check (discount_amount >= 0),
  total_amount bigint not null check (total_amount >= 0),
  coupon_code text,
  status text not null default 'completed' check (status in ('completed', 'refunded')),
  created_at timestamptz not null default now()
);

-- FK + timeline composite index (tăng tốc RLS & lịch sử đơn hàng)
create index if not exists idx_orders_user_created
  on public.orders (user_id, created_at desc);

create index if not exists idx_orders_completed_created
  on public.orders (created_at desc)
  where status = 'completed';

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  product_name text not null,
  product_slug text not null,
  category text not null,
  price_at_purchase bigint not null check (price_at_purchase >= 0),
  version_at_purchase text not null
);

-- Đầy đủ FK indexes trên order_items
create index if not exists idx_order_items_order_id on public.order_items (order_id);
create index if not exists idx_order_items_product_id on public.order_items (product_id);

-- ----------------------------------------------------------------------------
-- 6. USER LIBRARY
-- ----------------------------------------------------------------------------
create table if not exists public.user_library (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  unique (user_id, product_id)
);

-- FK indexes (user_id đã đứng đầu trong unique(user_id, product_id))
create index if not exists idx_user_library_product_id on public.user_library (product_id);
create index if not exists idx_user_library_order_id on public.user_library (order_id);

-- ----------------------------------------------------------------------------
-- 7. DEPOSIT REQUESTS
-- ----------------------------------------------------------------------------
create table if not exists public.deposit_requests (
  id uuid primary key default gen_random_uuid(),
  deposit_code text not null unique,
  user_id uuid not null references public.profiles(id) on delete restrict,
  amount bigint not null check (amount >= 10000 and amount <= 500000000),
  bank_code text not null,
  account_no text not null,
  transfer_content text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text,
  processed_by uuid references public.profiles(id) on delete set null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_deposit_requests_user_created
  on public.deposit_requests (user_id, created_at desc);

create index if not exists idx_deposit_requests_processed_by
  on public.deposit_requests (processed_by)
  where processed_by is not null;

-- Partial index cho hàng đợi Admin duyệt nạp tiền
create index if not exists idx_deposit_requests_pending
  on public.deposit_requests (created_at desc)
  where status = 'pending';

-- Chống tạo trùng lệnh nạp chờ duyệt cùng nội dung chuyển khoản
create unique index if not exists idx_deposit_requests_pending_transfer
  on public.deposit_requests (transfer_content)
  where status = 'pending';

-- ----------------------------------------------------------------------------
-- 8. WALLET TRANSACTIONS (Sổ cái bất biến — không cho sửa/xóa trực tiếp)
-- ----------------------------------------------------------------------------
create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  type text not null check (type in ('deposit', 'purchase', 'refund', 'admin_credit', 'admin_debit')),
  amount bigint not null,
  balance_before bigint not null check (balance_before >= 0),
  balance_after bigint not null check (balance_after >= 0),
  reference_code text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_wallet_transactions_user_created
  on public.wallet_transactions (user_id, created_at desc);

create index if not exists idx_wallet_transactions_type_created
  on public.wallet_transactions (type, created_at desc);

-- ----------------------------------------------------------------------------
-- 9. SHOP SETTINGS (Singleton)
-- ----------------------------------------------------------------------------
create table if not exists public.shop_settings (
  id integer primary key default 1 check (id = 1),
  brand_name text not null default 'ModForge',
  tagline text not null default 'Nền tảng phân phối Tool MMO & Mod Game theo phiên bản',
  bank_code text not null default 'MB',
  bank_name text not null default 'MB Bank (Ngân hàng Quân Đội)',
  account_no text not null default '098765432100',
  account_name text not null default 'NGUYEN MINH KHOA',
  transfer_prefix text not null default 'MFNAP',
  support_telegram text not null default 'https://t.me/modforge_support',
  support_discord text not null default 'https://discord.gg/modforge',
  announcement text not null default ''
);

insert into public.shop_settings (id) values (1) on conflict (id) do nothing;

-- ============================================================================
-- ROW LEVEL SECURITY (Optimized with (select auth.uid()) & explicit roles)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.product_releases enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.user_library enable row level security;
alter table public.deposit_requests enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.shop_settings enable row level security;

-- Profiles
drop policy if exists "Users view own profile or admin views all" on public.profiles;
create policy "Users view own profile or admin views all"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id or (select private.is_admin()));

drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles"
  on public.profiles for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Products & Releases (tách riêng anon/authenticated để anon không gọi private.is_admin())
drop policy if exists "Public read published products" on public.products;
drop policy if exists "Anon read published products" on public.products;
create policy "Anon read published products"
  on public.products for select
  to anon
  using (is_published = true);

drop policy if exists "Authenticated read published products or admin" on public.products;
create policy "Authenticated read published products or admin"
  on public.products for select
  to authenticated
  using (is_published = true or (select private.is_admin()));

drop policy if exists "Admin manage products" on public.products;
drop policy if exists "Admin insert products" on public.products;
create policy "Admin insert products"
  on public.products for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy if exists "Admin update products" on public.products;
create policy "Admin update products"
  on public.products for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "Admin delete products" on public.products;
create policy "Admin delete products"
  on public.products for delete
  to authenticated
  using ((select private.is_admin()));

drop policy if exists "Public read releases of published products" on public.product_releases;
drop policy if exists "Anon read releases of published products" on public.product_releases;
create policy "Anon read releases of published products"
  on public.product_releases for select
  to anon
  using (
    exists (
      select 1
      from public.products p
      where p.id = product_id
        and p.is_published = true
    )
  );

drop policy if exists "Authenticated read releases or admin" on public.product_releases;
create policy "Authenticated read releases or admin"
  on public.product_releases for select
  to authenticated
  using (
    exists (
      select 1
      from public.products p
      where p.id = product_id
        and (p.is_published = true or (select private.is_admin()))
    )
  );

drop policy if exists "Admin manage releases" on public.product_releases;
drop policy if exists "Admin insert releases" on public.product_releases;
create policy "Admin insert releases"
  on public.product_releases for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy if exists "Admin update releases" on public.product_releases;
create policy "Admin update releases"
  on public.product_releases for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "Admin delete releases" on public.product_releases;
create policy "Admin delete releases"
  on public.product_releases for delete
  to authenticated
  using ((select private.is_admin()));

-- Coupons
drop policy if exists "Authenticated read active coupons" on public.coupons;
create policy "Authenticated read active coupons"
  on public.coupons for select
  to authenticated
  using (is_active = true or (select private.is_admin()));

drop policy if exists "Admin manage coupons" on public.coupons;
drop policy if exists "Admin insert coupons" on public.coupons;
create policy "Admin insert coupons"
  on public.coupons for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy if exists "Admin update coupons" on public.coupons;
create policy "Admin update coupons"
  on public.coupons for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "Admin delete coupons" on public.coupons;
create policy "Admin delete coupons"
  on public.coupons for delete
  to authenticated
  using ((select private.is_admin()));

-- Orders & Order Items
drop policy if exists "Users view own orders or admin views all" on public.orders;
create policy "Users view own orders or admin views all"
  on public.orders for select
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));

drop policy if exists "Users view own order items or admin views all" on public.order_items;
create policy "Users view own order items or admin views all"
  on public.order_items for select
  to authenticated
  using (
    exists (
      select 1
      from public.orders o
      where o.id = order_id
        and (o.user_id = (select auth.uid()) or (select private.is_admin()))
    )
  );

-- User Library
drop policy if exists "Users view own library or admin views all" on public.user_library;
create policy "Users view own library or admin views all"
  on public.user_library for select
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));

-- Deposit Requests
drop policy if exists "Users view own deposits or admin views all" on public.deposit_requests;
create policy "Users view own deposits or admin views all"
  on public.deposit_requests for select
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));

drop policy if exists "Users create own deposit request" on public.deposit_requests;
create policy "Users create own deposit request"
  on public.deposit_requests for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'pending'
    and amount >= 10000
    and amount <= 500000000
    and processed_by is null
    and processed_at is null
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.status = 'active'
    )
  );

drop policy if exists "Admin update deposit requests" on public.deposit_requests;
create policy "Admin update deposit requests"
  on public.deposit_requests for update
  to authenticated
  using ((select private.is_admin()) and status = 'pending')
  with check ((select private.is_admin()) and status in ('approved', 'rejected'));

-- Wallet Transactions (Immutable ledger — only mutated inside atomic RPCs)
drop policy if exists "Users view own wallet ledger or admin views all" on public.wallet_transactions;
create policy "Users view own wallet ledger or admin views all"
  on public.wallet_transactions for select
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));

-- Shop Settings
drop policy if exists "Anyone can read shop settings" on public.shop_settings;
create policy "Anyone can read shop settings"
  on public.shop_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin update shop settings" on public.shop_settings;
create policy "Admin update shop settings"
  on public.shop_settings for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- ============================================================================
-- ATOMIC RPC FUNCTIONS (SET search_path = '' & Consistent Lock Ordering)
-- ============================================================================

-- A. Duyệt nạp tiền VietQR (Admin)
create or replace function public.approve_deposit(p_deposit_id uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dep record;
  v_before bigint;
  v_after bigint;
begin
  if not (select private.is_admin()) then
    raise exception 'Không có quyền duyệt lệnh nạp tiền';
  end if;

  select * into v_dep
  from public.deposit_requests
  where id = p_deposit_id
  for update;

  if not found then
    raise exception 'Không tìm thấy yêu cầu nạp';
  end if;
  if v_dep.status <> 'pending' then
    raise exception 'Yêu cầu nạp đã được xử lý trước đó';
  end if;
  if v_dep.amount < 10000 or v_dep.amount > 500000000 then
    raise exception 'Số tiền nạp nằm ngoài giới hạn hợp lệ';
  end if;

  select balance into v_before
  from public.profiles
  where id = v_dep.user_id
    and status = 'active'
  for update;

  if not found then
    raise exception 'Tài khoản nhận nạp không tồn tại hoặc đang bị khóa';
  end if;

  v_after := v_before + v_dep.amount;

  update public.profiles
  set balance = v_after
  where id = v_dep.user_id;

  update public.deposit_requests
  set status = 'approved',
      note = coalesce(nullif(trim(p_note), ''), 'Đã xác nhận tiền về tài khoản'),
      processed_by = (select auth.uid()),
      processed_at = now()
  where id = p_deposit_id;

  insert into public.wallet_transactions (
    user_id, type, amount, balance_before, balance_after, reference_code, note
  )
  values (
    v_dep.user_id,
    'deposit',
    v_dep.amount,
    v_before,
    v_after,
    v_dep.deposit_code,
    'Duyệt nạp VietQR: ' || v_dep.transfer_content
  );
end;
$$;

revoke all on function public.approve_deposit(uuid, text) from public, anon;
grant execute on function public.approve_deposit(uuid, text) to authenticated;

-- B. Thanh toán giỏ hàng bằng Ví người dùng (Atomic + Consistent Lock Ordering)
create or replace function public.purchase_products_with_wallet(
  p_product_ids uuid[],
  p_coupon_code text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_user record;
  v_subtotal bigint := 0;
  v_discount bigint := 0;
  v_total bigint := 0;
  v_coupon record;
  v_order_id uuid;
  v_order_code text;
  v_prod record;
begin
  if v_uid is null then
    raise exception 'Vui lòng đăng nhập để thanh toán';
  end if;

  if coalesce(array_length(p_product_ids, 1), 0) = 0 or array_length(p_product_ids, 1) > 50 then
    raise exception 'Danh sách sản phẩm thanh toán không hợp lệ';
  end if;

  select * into v_user
  from public.profiles
  where id = v_uid
  for update;

  if not found or v_user.status <> 'active' then
    raise exception 'Tài khoản không hợp lệ hoặc đang bị khóa';
  end if;

  select coalesce(sum(p.price), 0) into v_subtotal
  from public.products p
  where p.id = any(p_product_ids)
    and p.is_published = true
    and not exists (
      select 1
      from public.user_library ul
      where ul.user_id = v_user.id and ul.product_id = p.id
    );

  if v_subtotal <= 0 then
    raise exception 'Không có sản phẩm hợp lệ để thanh toán';
  end if;

  if p_coupon_code is not null and length(trim(p_coupon_code)) > 0 then
    select * into v_coupon
    from public.coupons
    where upper(code) = upper(trim(p_coupon_code))
      and is_active = true
    for update;

    if not found
      or v_coupon.expires_at < now()
      or v_coupon.used_count >= v_coupon.max_uses
      or v_subtotal < v_coupon.min_order_amount
    then
      raise exception 'Mã giảm giá không hợp lệ hoặc không đủ điều kiện áp dụng';
    end if;

    if v_coupon.discount_type = 'percent' then
      v_discount := floor(v_subtotal * v_coupon.discount_value / 100.0);
      if v_coupon.max_discount_amount is not null then
        v_discount := least(v_discount, v_coupon.max_discount_amount);
      end if;
    else
      v_discount := least(v_subtotal, v_coupon.discount_value);
    end if;

    update public.coupons
    set used_count = used_count + 1
    where id = v_coupon.id;
  end if;

  v_total := greatest(0, v_subtotal - v_discount);
  if v_user.balance < v_total then
    raise exception 'Số dư ví không đủ để thanh toán đơn hàng';
  end if;

  v_order_code := 'ORD-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(gen_random_uuid()::text, 1, 5));

  insert into public.orders (order_code, user_id, subtotal, discount_amount, total_amount, coupon_code, status)
  values (v_order_code, v_user.id, v_subtotal, v_discount, v_total, upper(nullif(trim(p_coupon_code), '')), 'completed')
  returning id into v_order_id;

  -- Khóa và chèn theo thứ tự id ổn định tránh deadlock
  for v_prod in
    select p.*
    from public.products p
    where p.id = any(p_product_ids)
      and p.is_published = true
      and not exists (
        select 1 from public.user_library ul
        where ul.user_id = v_user.id and ul.product_id = p.id
      )
    order by p.id asc
  loop
    insert into public.order_items (
      order_id, product_id, product_name, product_slug, category, price_at_purchase, version_at_purchase
    )
    values (
      v_order_id, v_prod.id, v_prod.name, v_prod.slug, v_prod.category, v_prod.price, v_prod.current_version
    );

    insert into public.user_library (user_id, product_id, order_id)
    values (v_user.id, v_prod.id, v_order_id)
    on conflict (user_id, product_id) do nothing;
  end loop;

  update public.profiles
  set balance = v_user.balance - v_total,
      last_active_at = now()
  where id = v_user.id;

  insert into public.wallet_transactions (
    user_id, type, amount, balance_before, balance_after, reference_code, note
  )
  values (
    v_user.id,
    'purchase',
    -v_total,
    v_user.balance,
    v_user.balance - v_total,
    v_order_code,
    'Thanh toán đơn hàng ' || v_order_code
  );

  return v_order_id;
end;
$$;

revoke all on function public.purchase_products_with_wallet(uuid[], text) from public, anon;
grant execute on function public.purchase_products_with_wallet(uuid[], text) to authenticated;

-- C. Hoàn tiền đơn hàng về ví khách (Admin — Atomic)
create or replace function public.refund_order(p_order_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order record;
  v_before bigint;
  v_after bigint;
begin
  if not (select private.is_admin()) then
    raise exception 'Không có quyền hoàn tiền đơn hàng';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found or v_order.status <> 'completed' then
    raise exception 'Đơn hàng không tồn tại hoặc đã hoàn tiền trước đó';
  end if;

  select balance into v_before
  from public.profiles
  where id = v_order.user_id
  for update;

  v_after := v_before + v_order.total_amount;

  update public.orders
  set status = 'refunded'
  where id = p_order_id;

  delete from public.user_library
  where order_id = p_order_id;

  update public.profiles
  set balance = v_after
  where id = v_order.user_id;

  insert into public.wallet_transactions (
    user_id, type, amount, balance_before, balance_after, reference_code, note
  )
  values (
    v_order.user_id,
    'refund',
    v_order.total_amount,
    v_before,
    v_after,
    v_order.order_code,
    coalesce(nullif(trim(p_reason), ''), 'Hoàn tiền đơn hàng ' || v_order.order_code || ' về ví')
  );
end;
$$;

revoke all on function public.refund_order(uuid, text) from public, anon;
grant execute on function public.refund_order(uuid, text) to authenticated;

-- D. Admin cộng/trừ số dư khách hàng
create or replace function public.admin_adjust_balance(
  p_target_user_id uuid,
  p_delta bigint,
  p_note text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before bigint;
  v_after bigint;
  v_type text;
begin
  if not (select private.is_admin()) then
    raise exception 'Không có quyền điều chỉnh số dư';
  end if;

  if p_delta = 0 then
    raise exception 'Số tiền điều chỉnh phải khác 0';
  end if;

  select balance into v_before
  from public.profiles
  where id = p_target_user_id
  for update;

  if not found then
    raise exception 'Không tìm thấy khách hàng';
  end if;

  v_after := v_before + p_delta;
  if v_after < 0 then
    raise exception 'Số dư sau điều chỉnh không thể âm';
  end if;

  v_type := case when p_delta >= 0 then 'admin_credit' else 'admin_debit' end;

  update public.profiles
  set balance = v_after
  where id = p_target_user_id;

  insert into public.wallet_transactions (
    user_id, type, amount, balance_before, balance_after, reference_code, note
  )
  values (
    p_target_user_id,
    v_type,
    p_delta,
    v_before,
    v_after,
    'ADJ-' || upper(substr(gen_random_uuid()::text, 1, 6)),
    coalesce(nullif(trim(p_note), ''), 'Điều chỉnh số dư bởi Quản trị viên')
  );
end;
$$;

revoke all on function public.admin_adjust_balance(uuid, bigint, text) from public, anon;
grant execute on function public.admin_adjust_balance(uuid, bigint, text) to authenticated;

-- D2. Ghi nhận lượt tải phiên bản đã mua (chỉ chủ sở hữu đang hoạt động hoặc Admin)
create or replace function public.record_release_download(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Vui lòng đăng nhập để tải tệp';
  end if;

  if not (
    (select private.is_admin())
    or exists (
      select 1
      from public.user_library ul
      join public.profiles p on p.id = ul.user_id and p.status = 'active'
      where ul.user_id = v_uid
        and ul.product_id = p_product_id
    )
  ) then
    raise exception 'Bạn chưa sở hữu sản phẩm này hoặc tài khoản đang bị khóa';
  end if;

  update public.products
  set total_downloads = total_downloads + 1
  where id = p_product_id;
end;
$$;

revoke all on function public.record_release_download(uuid) from public, anon;
grant execute on function public.record_release_download(uuid) to authenticated;

-- E. Private Storage Bucket & RLS cho file release (chỉ chủ sở hữu hoặc Admin được đọc)
insert into storage.buckets (id, name, public)
values ('releases', 'releases', false)
on conflict (id) do nothing;

drop policy if exists "Buyers and admins download owned releases" on storage.objects;
create policy "Buyers and admins download owned releases"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'releases'
    and (
      (select private.is_admin())
      or exists (
        select 1
        from public.product_releases pr
        join public.user_library ul on ul.product_id = pr.product_id
        join public.profiles pf on pf.id = ul.user_id and pf.status = 'active'
        where ul.user_id = (select auth.uid())
          and pr.file_url = storage.objects.name
      )
    )
  );

drop policy if exists "Admins upload and manage release files" on storage.objects;
create policy "Admins upload and manage release files"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'releases' and (select private.is_admin()))
  with check (bucket_id = 'releases' and (select private.is_admin()));

-- ============================================================================
-- F. TELEGRAM BOT INTEGRATION (Liên kết tài khoản, Ticket hỗ trợ, Duyệt nạp & Realtime)
-- ============================================================================

-- Liên kết Telegram Chat ID vào hồ sơ người dùng kèm mã xác thực 1 lần (chống chiếm quyền)
alter table public.profiles
  add column if not exists telegram_chat_id bigint unique,
  add column if not exists telegram_link_code text,
  add column if not exists telegram_link_expires_at timestamptz;

create index if not exists idx_profiles_telegram_chat_id
  on public.profiles (telegram_chat_id)
  where telegram_chat_id is not null;

create unique index if not exists idx_profiles_telegram_link_code
  on public.profiles (telegram_link_code)
  where telegram_link_code is not null;

-- Người dùng đã đăng nhập sinh mã xác thực 1 lần (hết hạn sau 10 phút) để gửi /lienket <MÃ> cho Bot
create or replace function public.generate_telegram_link_code()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_status text;
  v_code text;
  v_expires timestamptz := now() + interval '10 minutes';
begin
  if v_uid is null then
    raise exception 'Vui lòng đăng nhập để tạo mã liên kết Telegram';
  end if;

  select status into v_status
  from public.profiles
  where id = v_uid
  for update;

  if not found or v_status <> 'active' then
    raise exception 'Tài khoản không hợp lệ hoặc đang bị khóa';
  end if;

  v_code := 'MF-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  update public.profiles
  set telegram_link_code = v_code,
      telegram_link_expires_at = v_expires
  where id = v_uid;

  return jsonb_build_object(
    'code', v_code,
    'expires_at', v_expires
  );
end;
$$;

revoke all on function public.generate_telegram_link_code() from public, anon;
grant execute on function public.generate_telegram_link_code() to authenticated;

-- Bot server xác thực & tiêu thụ mã liên kết 1 lần một cách nguyên tử (chỉ cấp quyền service_role)
create or replace function public.consume_telegram_link_code(
  p_code text,
  p_chat_id bigint
)
returns table (
  id uuid,
  email text,
  full_name text,
  role text,
  status text,
  balance bigint,
  telegram_chat_id bigint
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean text := upper(trim(coalesce(p_code, '')));
  v_profile record;
begin
  if v_clean = '' or p_chat_id is null then
    raise exception 'Mã xác thực liên kết không hợp lệ';
  end if;

  select * into v_profile
  from public.profiles
  where telegram_link_code = v_clean
  for update;

  if not found then
    raise exception 'Mã liên kết không tồn tại hoặc đã được sử dụng';
  end if;

  if v_profile.status <> 'active' then
    raise exception 'Tài khoản này đang bị khóa, không thể liên kết';
  end if;

  if v_profile.telegram_link_expires_at is null or v_profile.telegram_link_expires_at < now() then
    update public.profiles
    set telegram_link_code = null,
        telegram_link_expires_at = null
    where public.profiles.id = v_profile.id;
    raise exception 'Mã liên kết đã hết hạn, vui lòng tạo mã mới trên trang Ví';
  end if;

  -- Gỡ liên kết chat_id khỏi tài khoản cũ (nếu có) để đảm bảo ánh xạ 1-1
  update public.profiles
  set telegram_chat_id = null
  where public.profiles.telegram_chat_id = p_chat_id
    and public.profiles.id <> v_profile.id;

  update public.profiles
  set telegram_chat_id = p_chat_id,
      telegram_link_code = null,
      telegram_link_expires_at = null
  where public.profiles.id = v_profile.id;

  return query
  select p.id, p.email, p.full_name, p.role, p.status, p.balance, p.telegram_chat_id
  from public.profiles p
  where p.id = v_profile.id;
end;
$$;

revoke all on function public.consume_telegram_link_code(text, bigint) from public, anon, authenticated;
grant execute on function public.consume_telegram_link_code(text, bigint) to service_role;

-- Bảng lưu Ticket hỗ trợ từ Telegram Bot
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_code text not null unique,
  telegram_chat_id bigint not null,
  telegram_username text not null default '',
  message text not null,
  status text not null default 'open' check (status in ('open', 'answered')),
  created_at timestamptz not null default now()
);

create index if not exists idx_support_tickets_status_created
  on public.support_tickets (status, created_at desc);

alter table public.support_tickets enable row level security;

drop policy if exists "Admin manage support tickets" on public.support_tickets;
create policy "Admin manage support tickets"
  on public.support_tickets for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Atomic RPC duyệt nạp tiền dành RIÊNG cho server Telegram Bot (chỉ cấp quyền service_role)
create or replace function public.admin_approve_deposit_service(
  p_deposit_id uuid,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dep record;
  v_before bigint;
  v_after bigint;
begin
  select * into v_dep
  from public.deposit_requests
  where id = p_deposit_id
  for update;

  if not found then
    raise exception 'Không tìm thấy yêu cầu nạp';
  end if;
  if v_dep.status <> 'pending' then
    raise exception 'Yêu cầu nạp đã được xử lý trước đó';
  end if;
  if v_dep.amount < 10000 or v_dep.amount > 500000000 then
    raise exception 'Số tiền nạp nằm ngoài giới hạn hợp lệ';
  end if;

  select balance into v_before
  from public.profiles
  where id = v_dep.user_id
    and status = 'active'
  for update;

  if not found then
    raise exception 'Tài khoản nhận nạp không tồn tại hoặc đang bị khóa';
  end if;

  v_after := v_before + v_dep.amount;

  update public.profiles
  set balance = v_after
  where id = v_dep.user_id;

  update public.deposit_requests
  set status = 'approved',
      note = coalesce(nullif(trim(p_note), ''), 'Admin duyệt qua Telegram Bot'),
      processed_at = now()
  where id = p_deposit_id;

  insert into public.wallet_transactions (
    user_id, type, amount, balance_before, balance_after, reference_code, note
  )
  values (
    v_dep.user_id,
    'deposit',
    v_dep.amount,
    v_before,
    v_after,
    v_dep.deposit_code,
    'Duyệt nạp VietQR (Telegram Bot): ' || v_dep.transfer_content
  );
end;
$$;

revoke all on function public.admin_approve_deposit_service(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_approve_deposit_service(uuid, text) to service_role;

-- Bật Supabase Realtime cho deposit_requests và orders để Bot Telegram cảnh báo tức thời
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'deposit_requests'
  ) then
    alter publication supabase_realtime add table public.deposit_requests;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end
$$;

-- ============================================================================
-- G. PHÂN QUYỀN BẢNG TỐI THIỂU (Least-Privilege Table Grants cho Postgres 17 / Supabase API)
-- ============================================================================
revoke all on table
  public.profiles,
  public.products,
  public.product_releases,
  public.coupons,
  public.orders,
  public.order_items,
  public.user_library,
  public.deposit_requests,
  public.wallet_transactions,
  public.shop_settings,
  public.support_tickets
from public, anon, authenticated;

grant all on table
  public.profiles,
  public.products,
  public.product_releases,
  public.coupons,
  public.orders,
  public.order_items,
  public.user_library,
  public.deposit_requests,
  public.wallet_transactions,
  public.shop_settings,
  public.support_tickets
to service_role;

grant select on table
  public.shop_settings,
  public.products,
  public.product_releases
to anon;

grant select on table
  public.orders,
  public.order_items,
  public.user_library,
  public.wallet_transactions
to authenticated;

grant select, update on table
  public.profiles,
  public.shop_settings
to authenticated;

grant select, insert, update on table
  public.deposit_requests
to authenticated;

grant select, insert, update, delete on table
  public.products,
  public.product_releases,
  public.coupons,
  public.support_tickets
to authenticated;

-- ============================================================================
-- H. KÍCH HOẠT QUẢN TRỊ VIÊN ĐẦU TIÊN (Chạy 1 lần sau khi đăng ký tài khoản Admin trên web)
-- ============================================================================
-- update public.profiles set role = 'admin' where email = 'email_admin_cua_ban@domain.vn';
