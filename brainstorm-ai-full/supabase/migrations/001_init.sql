create table if not exists boards (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  title text not null default 'My board',
  invite uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now()
);
create table if not exists board_members (
  board_id uuid references boards on delete cascade,
  user_id uuid references auth.users on delete cascade,
  role text not null check (role in ('owner','editor','viewer')),
  joined_at timestamptz not null default now(),
  primary key (board_id, user_id)
);
create table if not exists board_elements (
  board_id uuid references boards on delete cascade,
  id text,
  data jsonb not null,
  primary key (board_id, id)
);
create table if not exists projects (
  board_id uuid primary key references boards on delete cascade,
  data jsonb not null
);
create index if not exists board_members_user_id_idx on board_members (user_id);

create or replace function role_of(b uuid) returns text
language sql stable security definer set search_path = public as
$$ select role from board_members where board_id = b and user_id = auth.uid() $$;

-- Joins the invited board, or returns (creating if needed) your own.
create or replace function open_board(p_invite uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare b uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if p_invite is not null then
    select id into b from boards where invite = p_invite;
    if b is null then raise exception 'Invalid invite'; end if;
    insert into board_members values (b, auth.uid(), 'editor') on conflict do nothing;
    return b;
  end if;
  select id into b from boards where owner = auth.uid() limit 1;
  if b is null then
    insert into boards (owner) values (auth.uid()) returning id into b;
    insert into board_members values (b, auth.uid(), 'owner');
  end if;
  return b;
end $$;

alter table boards enable row level security;
alter table board_members enable row level security;
alter table board_elements enable row level security;
alter table projects enable row level security;

drop policy if exists read_board on boards;
create policy read_board on boards for select using (role_of(id) is not null);
drop policy if exists read_members on board_members;
create policy read_members on board_members for select using (role_of(board_id) is not null);
drop policy if exists owner_manages on board_members;
create policy owner_manages on board_members for update using (role_of(board_id) = 'owner');
drop policy if exists read_elements on board_elements;
create policy read_elements on board_elements for select using (role_of(board_id) is not null);
drop policy if exists write_elements on board_elements;
create policy write_elements on board_elements for all
  using (role_of(board_id) in ('owner','editor')) with check (role_of(board_id) in ('owner','editor'));
drop policy if exists read_projects on projects;
create policy read_projects on projects for select using (role_of(board_id) is not null);
drop policy if exists write_projects on projects;
create policy write_projects on projects for all
  using (role_of(board_id) in ('owner','editor')) with check (role_of(board_id) in ('owner','editor'));

do $$
declare t text;
begin
  foreach t in array array['board_elements','projects'] loop
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- A visible record of who signed up and last logged in.
-- Passwords are NOT copied: Supabase keeps only a hash, inside auth.users.
create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);
create or replace function sync_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, created_at, last_login_at)
  values (new.id, new.email, new.created_at, new.last_sign_in_at)
  on conflict (id) do update set email = excluded.email, last_login_at = excluded.last_login_at;
  return new;
end $$;
drop trigger if exists on_auth_user_change on auth.users;
create trigger on_auth_user_change after insert or update of email, last_sign_in_at on auth.users
  for each row execute function sync_profile();
insert into profiles (id, email, created_at, last_login_at)
  select id, email, created_at, last_sign_in_at from auth.users on conflict (id) do nothing;
alter table profiles enable row level security;
drop policy if exists read_own_profile on profiles;
create policy read_own_profile on profiles for select using (id = auth.uid());

-- Required on new Supabase projects: without these the app gets "permission denied".
grant usage on schema public to authenticated, service_role;
grant select on boards, profiles to authenticated;
grant select, update on board_members to authenticated;
grant select, insert, update, delete on board_elements, projects to authenticated;
grant all on boards, board_members, board_elements, projects, profiles to service_role;
grant execute on function role_of(uuid), open_board(uuid) to authenticated;
