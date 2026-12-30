-- hartov.ru Auth extensions: nickname selection on signup, pre-signup availability check,
-- and email-or-nickname login resolution.
-- Strictly additive & idempotent: preserves all TrackAdvent profiles columns, constraints, and RLS.

alter table public.profiles add column if not exists nickname_updated_at timestamptz;

create or replace function public.is_reserved_nickname(p_nick text) returns boolean
language sql immutable as $$
  select lower(replace(normalize(coalesce(p_nick, ''), NFC), 'ё', 'е')) = any(array[
    'admin', 'administrator', 'root', 'system', 'sysadmin', 'support', 'help',
    'moderator', 'mod', 'moderation', 'security', 'official',
    'trackadvent', 'track_advent', 'hartov', 'semyonhartov', 'semyon_hartov',
    'supabase', 'auth', 'api', 'bot', 'null', 'undefined', 'none',
    'anon', 'anonymous', 'deleted', 'user', 'profile', 'account', 'settings',
    'mail', 'email', 'info', 'contact', 'privacy', 'terms',
    'админ', 'администратор', 'модератор', 'поддержка', 'система',
    'официальный', 'удаленный', 'профиль', 'аккаунт'
  ])
$$;

grant execute on function public.is_reserved_nickname(text) to anon, authenticated;

-- 1) Pre-signup nickname availability check (never exposes profile rows or emails).
create or replace function public.check_nickname_available(p_nickname text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_nick text := normalize(btrim(coalesce(p_nickname, '')), NFC);
begin
  if char_length(v_nick) not between 3 and 24 then
    return false;
  end if;
  if v_nick !~ '^[A-Za-zА-Яа-яЁё0-9]+(_[A-Za-zА-Яа-яЁё0-9]+)*$' then
    return false;
  end if;
  if v_nick ~* '^(https?|www|ftp|mailto)(_|$)' then
    return false;
  end if;
  if public.is_reserved_nickname(v_nick) then
    return false;
  end if;

  return not exists (
    select 1
    from public.profiles p
    where p.nickname is not null
      and lower(normalize(p.nickname, NFC)) = lower(v_nick)
  );
end $$;

revoke all on function public.check_nickname_available(text) from public;
grant execute on function public.check_nickname_available(text) to anon, authenticated;

-- 2) Resolve email by nickname for password login (supports both strict and legacy underscore nicknames).
create or replace function public.resolve_email_by_nickname(p_nickname text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_nick text := normalize(btrim(coalesce(p_nickname, '')), NFC);
  v_email text;
begin
  if char_length(v_nick) not between 3 and 24 then
    return null;
  end if;
  if v_nick !~ '^[A-Za-zА-Яа-яЁё0-9_]+$' then
    return null;
  end if;

  select u.email::text
  into v_email
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.nickname is not null
    and lower(normalize(p.nickname, NFC)) = lower(v_nick)
    and u.deleted_at is null
  limit 1;

  return v_email;
end $$;

revoke all on function public.resolve_email_by_nickname(text) from public;
grant execute on function public.resolve_email_by_nickname(text) to anon, authenticated;

-- 3) Persist registration nickname from auth.users.raw_user_meta_data safely without ever blocking OAuth/signup.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_raw_nick text := btrim(coalesce(
    new.raw_user_meta_data->>'nickname',
    new.raw_user_meta_data->>'username',
    ''
  ));
  v_nick text;
begin
  insert into public.profiles(id)
  values (new.id)
  on conflict (id) do nothing;

  if v_raw_nick <> '' then
    v_nick := normalize(v_raw_nick, NFC);
    if char_length(v_nick) between 3 and 24
       and v_nick ~ '^[A-Za-zА-Яа-яЁё0-9]+(_[A-Za-zА-Яа-яЁё0-9]+)*$'
       and v_nick !~* '^(https?|www|ftp|mailto)(_|$)'
       and not public.is_reserved_nickname(v_nick)
    then
      begin
        update public.profiles
        set nickname = v_nick,
            nickname_updated_at = now()
        where id = new.id
          and nickname is null;
      exception
        when others then
          -- Never abort auth.users creation on race-condition nickname collisions.
          null;
      end;
    end if;
  end if;

  return new;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'on_auth_user_created'
  ) then
    create trigger on_auth_user_created
      after insert on auth.users
      for each row execute procedure public.handle_new_user();
  end if;
end $$;
