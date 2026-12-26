-- AGENDA (26/12/2026): anotaciones y recordatorios. Tabla aparte: no toca los datos del sistema.
-- La ve y la escribe SOLO quien tiene el permiso `agenda` en user_tab_permissions (ser superadmin no alcanza).
create table if not exists public.agenda_anotaciones (
  id uuid primary key default gen_random_uuid(),
  company text not null default 'General',
  fecha date not null check (fecha between '2015-01-01' and '2100-12-31'),
  titulo text not null check (length(trim(titulo)) > 0),
  detalle text not null default '',
  hecha boolean not null default false,
  autor text not null default '',
  creado_por uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists agenda_anotaciones_fecha on public.agenda_anotaciones (fecha);
alter table public.agenda_anotaciones enable row level security;
revoke all on public.agenda_anotaciones from anon;
revoke all on public.agenda_anotaciones from authenticated;
grant select, delete on public.agenda_anotaciones to authenticated;
grant insert (company, fecha, titulo, detalle, autor) on public.agenda_anotaciones to authenticated;
grant update (company, fecha, titulo, detalle, hecha, updated_at) on public.agenda_anotaciones to authenticated;

create or replace function public.app_ve_agenda() returns boolean
language sql stable security invoker set search_path = '' as $$
  select public.app_is_active_user() and exists (
    select 1 from public.user_tab_permissions p where p.user_id = (select auth.uid()) and p.tab_key = 'agenda'
  );
$$;

create policy agenda_select on public.agenda_anotaciones for select to authenticated using (public.app_ve_agenda());
create policy agenda_insert on public.agenda_anotaciones for insert to authenticated with check (public.app_ve_agenda() and creado_por = (select auth.uid()));
create policy agenda_update on public.agenda_anotaciones for update to authenticated using (public.app_ve_agenda()) with check (public.app_ve_agenda());
-- Borrado protegido: dentro de la hora de cargada; despues, solo el superadmin.
create policy agenda_delete on public.agenda_anotaciones for delete to authenticated
  using (public.app_ve_agenda() and (created_at > now() - interval '1 hour' or public.app_is_superadmin()));

insert into public.app_tabs (key, label, active) values ('agenda', 'Agenda', true) on conflict (key) do nothing;
