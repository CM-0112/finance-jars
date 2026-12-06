-- Accounts and sync, Phase 2 PR 3: broadcast changes so other signed-in devices update live.
-- Realtime applies the same security rules: a device only receives its own account's rows.
alter publication supabase_realtime add table public.jars, public.income, public.expenses;
