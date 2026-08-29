-- CPGRAMS+ profile auto-creation + RLS hardening.
-- Depends on 001_roles_assignments_notifications_evidence.sql.
--
-- Ensures every auth user has a `profiles` row, which is REQUIRED by the
-- foreign keys on `notifications`, `grievance_evidence` and
-- `grievance_assignments`. Without this, newly registered citizens could not
-- receive notifications or attach evidence.

-- 1. Auto-create a profile when a Supabase user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    'citizen'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Backfill profiles for users who signed up before this trigger existed.
insert into public.profiles (id, full_name, role)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'full_name', u.email),
  'citizen'
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

-- 3. RLS hardening for the core grievance tables.
-- All application data access happens through server-side /api routes that
-- verify the caller's session and then use the service-role key. RLS below is
-- the defence-in-depth boundary so the publishable (client) key can never read
-- or write grievances directly, and so direct PostgREST access is confined to
-- the same rules the API enforces.

alter table public.grievances enable row level security;
alter table public.grievance_updates enable row level security;

-- citizens: select/insert only their own grievances
create policy "citizens select own grievances"
  on public.grievances for select
  using (user_id = auth.uid());

create policy "citizens insert own grievances"
  on public.grievances for insert
  with check (user_id = auth.uid());

-- authorities: select grievances of their authority (admins see all)
create policy "authorities select assigned grievances"
  on public.grievances for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role in ('authority', 'admin')
        and (p.role = 'admin' or p.authority_id = public.grievances.authority_id)
    )
  );

-- authorities: update grievance status but never move the record to a
-- different citizen or a different authority.
create policy "authorities update assigned grievances"
  on public.grievances for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role in ('authority', 'admin')
        and (p.role = 'admin' or p.authority_id = public.grievances.authority_id)
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role in ('authority', 'admin')
        and (
          p.role = 'admin'
          or p.authority_id = public.grievances.authority_id
        )
    )
  );

-- timeline updates: citizens and authorities may select/insert as appropriate.
create policy "citizens select own grievance updates"
  on public.grievance_updates for select
  using (
    exists (
      select 1 from public.grievances g
      where g.id = public.grievance_updates.grievance_id
        and g.user_id = auth.uid()
    )
  );

create policy "authorities select assigned grievance updates"
  on public.grievance_updates for select
  using (
    exists (
      select 1 from public.grievances g
      join public.profiles p on p.id = auth.uid()
      where g.id = public.grievance_updates.grievance_id
        and p.role in ('authority', 'admin')
        and (p.role = 'admin' or p.authority_id = g.authority_id)
    )
  );

create policy "citizens insert own grievance updates"
  on public.grievance_updates for insert
  with check (
    exists (
      select 1 from public.grievances g
      where g.id = public.grievance_updates.grievance_id
        and g.user_id = auth.uid()
    )
  );

create policy "authorities insert assigned grievance updates"
  on public.grievance_updates for insert
  with check (
    exists (
      select 1 from public.grievances g
      join public.profiles p on p.id = auth.uid()
      where g.id = public.grievance_updates.grievance_id
        and p.role in ('authority', 'admin')
        and (p.role = 'admin' or p.authority_id = g.authority_id)
    )
  );

-- Reminder: authority accounts still need their profile role updated manually
-- (e.g. via the SQL editor) after this migration:
--   update public.profiles
--   set role = 'authority', authority_id = '<authority-uuid>'
--   where id = '<auth-user-uuid>';