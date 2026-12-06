-- Accounts and sync, Phase 2 PR 1: tables, security rules and new-account defaults.
-- Mirrors the app's backup file (jars, income, expenses). Balances are never stored;
-- the app calculates them from these entries, as it does today.

-- ---------- Tables ----------
create table public.profiles (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  display_name   text,
  schema_version int  not null default 2,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- Every row carries its owner. Entry ids are the app's own short ids, unique per account,
-- so a backup can be imported into any account without id clashes.
-- deleted_at marks a delete so other devices can sync it; rows are purged after 30 days.
create table public.jars (
  user_id    uuid not null references auth.users (id) on delete cascade,
  id         text not null,
  name       text not null,
  pct        numeric(6,2) not null default 0 check (pct >= 0),
  type       text not null check (type in ('spend', 'accumulate')),
  color      text,
  sort_order int  not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table public.income (
  user_id      uuid not null references auth.users (id) on delete cascade,
  id           text not null,
  date         date not null,
  source       text,
  amount       numeric(12,2) not null,
  earned_start date,
  earned_end   date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  primary key (user_id, id)
);

-- Expenses, refunds (negative amount), deposits (kind = 'deposit') and withdrawals.
-- jar_id has no foreign key on purpose: removing a jar keeps its entries, as the app does today.
create table public.expenses (
  user_id    uuid not null references auth.users (id) on delete cascade,
  id         text not null,
  date       date not null,
  jar_id     text not null,
  amount     numeric(12,2) not null,
  note       text,
  paid_with  text,
  card_name  text,
  kind       text check (kind is null or kind = 'deposit'),
  extra      boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- Sync reads "everything that changed since X" per account.
create index jars_user_updated     on public.jars     (user_id, updated_at);
create index income_user_updated   on public.income   (user_id, updated_at);
create index expenses_user_updated on public.expenses (user_id, updated_at);

-- ---------- updated_at stamps ----------
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger jars_updated_at     before update on public.jars     for each row execute function public.set_updated_at();
create trigger income_updated_at   before update on public.income   for each row execute function public.set_updated_at();
create trigger expenses_updated_at before update on public.expenses for each row execute function public.set_updated_at();

-- ---------- Security: each account sees and changes only its own rows ----------
alter table public.profiles enable row level security;
alter table public.jars     enable row level security;
alter table public.income   enable row level security;
alter table public.expenses enable row level security;

-- Signed-out visitors get no access at all.
revoke all on public.profiles, public.jars, public.income, public.expenses from anon;

create policy "own profile" on public.profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own jars" on public.jars for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own income" on public.income for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own expenses" on public.expenses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- New accounts ----------
-- A new account gets a profile and the six default jars with the suggested split.
-- Keep in step with DEFAULTS in src/calc.js.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id) values (new.id);
  insert into public.jars (user_id, id, name, pct, type, color, sort_order) values
    (new.id, 'ff',   'Financial Freedom', 10, 'accumulate', '#C9A227', 0),
    (new.id, 'lts',  'Long-Term Savings', 10, 'accumulate', '#2A7F7A', 1),
    (new.id, 'edu',  'Education',         10, 'spend',      '#4C5BAE', 2),
    (new.id, 'play', 'Play',              10, 'spend',      '#E0607E', 3),
    (new.id, 'give', 'Give',               5, 'spend',      '#8E6BB0', 4),
    (new.id, 'nec',  'Necessities',       55, 'spend',      '#3E6B8C', 5);
  return new;
end $$;

-- Only the sign-up trigger may run it.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
