-- TrackAdvent: автоматическое пополнение универсального пула тем (58 тем на 1.5–2 месяца)
-- + обновление функций расписания (`admin_save_day`, `ensure_month_schedule`, `admin_fill_dates`).
--
-- Скрипт идемпотентен и не удаляет существующие темы (ссылки `daily_days.theme_id` сохраняются).
-- Все названия оформлены в формате «Тема», а каждое описание заканчивается точкой.
-- Запускайте в Supabase Dashboard -> SQL Editor.

-- 1) Идемпотентное пополнение пула тем `public.themes` (без создания дубликатов).
with seed_themes(title, description) as (
  values
    -- Повседневные моменты и дорога (10)
    ('«С добрым утром»', 'Трек, который помогает проснуться и настроиться на день.'),
    ('«Ночная дорога»', 'Музыка для поздней поездки или пути домой, когда вокруг уже тихо.'),
    ('«Город в наушниках»', 'Песня для прогулки в одиночестве, под которую обычный маршрут ощущается как кино.'),
    ('«На автопилоте»', 'Музыка, которую приятно включить фоном во время работы, учёбы или домашних дел.'),
    ('«На выход»', 'Трек, под который хочется уверенно закрыть за собой дверь и идти дальше.'),
    ('«Пока никто не видит»', 'Песня, которую включаешь наедине с собой и не сдерживаешь эмоции.'),
    ('«Заряд бодрости»', 'Трек для спорта, спешки или момента, когда срочно нужны силы.'),
    ('«В компании друзей»', 'Музыка, которую смело можно включить на общей встрече или в дороге с друзьями.'),
    ('«Перед сном»', 'Спокойный трек для позднего вечера, когда день уже подошёл к концу.'),
    ('«Под плохую погоду»', 'Песня, которая отлично звучит в дождь, метель или пасмурный день за окном.'),

    -- Настроение и состояние (10)
    ('«Тихая радость»', 'Музыка, от которой становится теплее и спокойнее без особого повода.'),
    ('«Выпустить пар»', 'Громкий или энергичный трек, который помогает сбросить напряжение и злость.'),
    ('«Внутренняя свобода»', 'Песня, дающая чувство уверенности и лёгкости.'),
    ('«Светлая грусть»', 'Меланхоличная музыка, после которой на душе не тяжело, а спокойно.'),
    ('«Я это пережил»', 'Трек, который поддержал в непростой период или напоминает о преодолении трудностей.'),
    ('«Танцы в комнате»', 'Песня, под которую трудно усидеть на месте даже дома.'),
    ('«Полная перезагрузка»', 'Музыка, помогающая переключиться и очистить голову от лишних мыслей.'),
    ('«Слишком много чувств»', 'Трек с мощным эмоциональным накалом от начала и до конца.'),
    ('«Всё пошло не по плану»', 'Бодрая или дерзкая песня для спонтанных решений и лёгкого хаоса.'),
    ('«Ничего лишнего»', 'Простая и честная композиция, которая цепляет без сложных приёмов.'),

    -- Звучание, голос и детали трека (10)
    ('«С первых секунд»', 'Трек, который цепляет с самого вступления и не даёт нажать на пропуск.'),
    ('«Припев на повторе»', 'Песня с настолько ярким припевом, что он потом весь день крутится в голове.'),
    ('«Куплет сильнее припева»', 'Трек, в котором основные куплеты нравятся даже больше, чем припев.'),
    ('«Ради одного момента»', 'Песня, которую слушаешь ради конкретного перехода, дропа, соло или кульминации.'),
    ('«Ритм решает»', 'Композиция, где главную роль играют бит, бас или ударные.'),
    ('«Особенный голос»', 'Трек с необычным, редким или сразу узнаваемым вокалом.'),
    ('«Без слов»', 'Инструментальная композиция, которой не нужен текст, чтобы передать настроение.'),
    ('«Любимая строчка»', 'Песня, запомнившаяся меткой фразой или сильным текстом.'),
    ('«Живой звук»', 'Акустическая версия, концертная запись или трек с ощущением живого выступления.'),
    ('«Дуэтом»', 'Удачный совместный трек двух артистов или песня, которую хочется подпевать вдвоём.'),

    -- Воспоминания и ассоциации (9)
    ('«Будто вчера»', 'Песня, которая мгновенно возвращает в конкретный год или период жизни.'),
    ('«Вкус лета»', 'Трек, ассоциирующийся с теплом, каникулами, отпуском или долгими вечерами.'),
    ('«Песня из детства»', 'Музыка, которую слушали дома, по радио или в ранние школьные годы.'),
    ('«Напоминает о человеке»', 'Композиция, прочно связанная в памяти с кем-то важным.'),
    ('«Саундтрек поездки»', 'Трек, который ассоциируется с путешествием, другим городом или дорогой.'),
    ('«Дежавю»', 'Песня, которая показалась родной и знакомой уже при первом прослушивании.'),
    ('«Ночной город»', 'Музыка с атмосферой огней, пустых улиц и поздних прогулок.'),
    ('«Из другой эпохи»', 'Старый трек прошлых десятилетий, который отлично слушается и сегодня.'),
    ('«Личная ассоциация»', 'Песня, связанная с каким-то вашим случаем, местом или привычкой.'),

    -- Личные привычки и находки (10)
    ('«На повторе сейчас»', 'Трек, который вы особенно часто включаете в последние дни.'),
    ('«Случайная находка»', 'Песня, попавшаяся в рекомендациях, в видео или через распознавание треков.'),
    ('«Не мой жанр, но зацепило»', 'Композиция из непривычного стиля, которая неожиданно попала в избранное.'),
    ('«Стыдно, но нравится»', 'Песня, о которой не всегда говоришь всерьёз, но сам слушаешь с удовольствием.'),
    ('«Проверка временем»', 'Трек, который остаётся в ваших плейлистах уже много лет и не надоедает.'),
    ('«Не с первого раза»', 'Музыка, которую удалось распробовать только после нескольких прослушиваний.'),
    ('«Незаслуженно в тени»', 'Малоизвестный трек или артист, которому хочется подарить больше внимания.'),
    ('«На максимальной громкости»', 'Песня, которую хочется сделать погромче каждый раз, когда она начинается.'),
    ('«Рекомендация друга»', 'Трек, который появился у вас благодаря чужому совету или чужому плейлисту.'),
    ('«Целиком без пропусков»', 'Альбом или мини-альбом, который приятно слушать от первого до последнего трека.'),

    -- Кино, истории и понятный интерактив (9)
    ('«Финальные титры»', 'Песня, которая идеально подошла бы для концовки фильма или завершения важного дня.'),
    ('«Моя заставка»', 'Трек, который звучал бы во вступлении сериала о вашей жизни.'),
    ('«Из кино или игры»', 'Запоминающийся саундтрек из фильма, сериала, аниме или видеоигры.'),
    ('«Кавер или ремикс»', 'Переосмысление чужой песни, которое звучит не хуже или даже интереснее оригинала.'),
    ('«На другом языке»', 'Иностранный трек, который нравится на слух даже без перевода текста.'),
    ('«Музыка для авантюры»', 'Азартная или драйвовая песня для смелых затей и рискованных планов.'),
    ('«Долгий разгон»', 'Композиция, которая начинается спокойно и постепенно вырастает в мощный финал.'),
    ('«Забытый хит»', 'Популярная когда-то песня, которую давно не было слышно, но приятно вспомнить.'),
    ('«Знакомство со мной»', 'Один трек, который хорошо передаёт ваш музыкальный вкус человеку со стороны.')
),
updated_existing as (
  update public.themes t
  set
    title = s.title,
    description = coalesce(nullif(btrim(t.description), ''), s.description),
    is_active = true
  from seed_themes s
  where lower(regexp_replace(btrim(t.title), '^[«"]|[»"]$', '', 'g'))
      = lower(regexp_replace(btrim(s.title), '^[«"]|[»"]$', '', 'g'))
  returning t.id
)
insert into public.themes (title, description, weight, is_active, can_repeat_next_month)
select s.title, s.description, 1, true, false
from seed_themes s
where not exists (
  select 1
  from public.themes t
  where lower(regexp_replace(btrim(t.title), '^[«"]|[»"]$', '', 'g'))
      = lower(regexp_replace(btrim(s.title), '^[«"]|[»"]$', '', 'g'))
);

-- 2) Явный флаг ручной настройки дня `daily_days.is_manual`:
--    отделяет вручную отредактированные дни от сгенерированных дней, у которых старая тема
--    была удалена из пула (`ON DELETE SET NULL` -> `theme_id IS NULL`).
alter table public.daily_days
  add column if not exists is_manual boolean not null default false;

update public.daily_days d
set is_manual = true
where d.special_icon is not null
   or d.accent_color is not null
   or (
     d.theme_id is not null
     and exists (
       select 1 from public.themes t
       where t.id = d.theme_id
         and lower(regexp_replace(btrim(t.title), '^[«"]|[»"]$', '', 'g'))
             <> lower(regexp_replace(btrim(d.theme_title), '^[«"]|[»"]$', '', 'g'))
     )
   );

-- Ручное сохранение дня: всегда помечает день как `is_manual = true`, чтобы массовое обновление месяца его не затирало.
create or replace function public.admin_save_day(
  p_day_date date,
  p_title text,
  p_description text,
  p_icon text,
  p_color text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_title text := btrim(coalesce(p_title, ''));
  v_icon text := nullif(btrim(coalesce(p_icon, '')), '');
  v_color text := nullif(btrim(coalesce(p_color, '')), '');
  v_desc text := nullif(btrim(coalesce(p_description, '')), '');
  v_existing_theme_id uuid;
  v_pool_title text;
  v_pool_desc text;
  v_next_theme_id uuid := null;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if char_length(v_title) not between 1 and 120 or (v_desc is not null and char_length(v_desc) > 500) then
    raise exception 'invalid text';
  end if;
  if v_icon is not null and char_length(v_icon) > 12 then raise exception 'invalid icon'; end if;
  if v_color is not null and v_color !~ '^#[0-9A-Fa-f]{6}$' then raise exception 'invalid color'; end if;

  select d.theme_id into v_existing_theme_id
  from public.daily_days d
  where d.day_date = p_day_date;

  if v_existing_theme_id is not null then
    select t.title, nullif(btrim(coalesce(t.description, '')), '')
    into v_pool_title, v_pool_desc
    from public.themes t
    where t.id = v_existing_theme_id;

    if found and btrim(v_pool_title) = v_title and v_pool_desc is not distinct from v_desc then
      v_next_theme_id := v_existing_theme_id;
    end if;
  end if;

  insert into public.daily_days(day_date, theme_id, theme_title, theme_description, special_icon, accent_color, is_manual)
  values (p_day_date, v_next_theme_id, v_title, v_desc, v_icon, lower(v_color), true)
  on conflict (day_date) do update set
    theme_id = excluded.theme_id,
    theme_title = excluded.theme_title,
    theme_description = excluded.theme_description,
    special_icon = excluded.special_icon,
    accent_color = excluded.accent_color,
    is_manual = true;
end $$;
grant execute on function public.admin_save_day(date, text, text, text, text) to authenticated;

-- 3) Улучшенный генератор расписания: избегает повторов внутри одного месяца и за последние 30 дней
--    (учитывая флаг `can_repeat_next_month`), с безопасным откатом при малом пуле.
create or replace function public.ensure_month_schedule(p_month date) returns void
language plpgsql security definer set search_path = public as $$
declare
  d date;
  t public.themes%rowtype;
  previous_id uuid;
  start_date date;
  month_start date;
  month_end date;
begin
  select value::date into start_date from public.app_settings where key = 'calendar_start_date';
  if start_date is null then start_date := date '2026-12-01'; end if;
  month_start := date_trunc('month', p_month)::date;
  month_end := (month_start + interval '1 month - 1 day')::date;
  if auth.uid() is not null and not public.is_admin() and month_start > public.moscow_today() then
    raise exception 'forbidden';
  end if;
  if month_end < start_date then return; end if;
  if not exists (select 1 from public.themes where is_active) then raise exception 'No active themes'; end if;

  perform pg_advisory_xact_lock(hashtext('trackadvent_schedule_' || month_start::text));
  select theme_id into previous_id from public.daily_days where day_date = greatest(month_start, start_date) - 1;

  for d in select g::date from generate_series(greatest(month_start, start_date)::timestamp, month_end::timestamp, interval '1 day') g loop
    if exists (select 1 from public.daily_days where day_date = d) then
      select theme_id into previous_id from public.daily_days where day_date = d;
      continue;
    end if;

    select * into t
    from public.themes th
    where th.is_active
      and th.id is distinct from previous_id
      and not exists (
        select 1 from public.daily_days m
        where m.day_date between month_start and month_end and m.day_date <> d and m.theme_id = th.id
      )
      and not exists (
        select 1 from public.daily_days prev
        where prev.day_date between (d - case when th.can_repeat_next_month then 13 else 30 end) and (d - 1)
          and prev.theme_id = th.id
      )
    order by (-ln(greatest(random(), 0.000001)) / th.weight)
    limit 1;

    if not found then
      select * into t
      from public.themes th
      where th.is_active
        and th.id is distinct from previous_id
        and not exists (
          select 1 from public.daily_days prev
          where prev.day_date between d - 13 and d - 1 and prev.theme_id = th.id
        )
      order by (-ln(greatest(random(), 0.000001)) / th.weight)
      limit 1;
    end if;

    if not found then
      select * into t
      from public.themes
      where is_active and id is distinct from previous_id
      order by (-ln(greatest(random(), 0.000001)) / weight)
      limit 1;
    end if;

    if not found then
      select * into t from public.themes where is_active order by (-ln(greatest(random(), 0.000001)) / weight) limit 1;
    end if;
    if not found then raise exception 'No active themes'; end if;

    insert into public.daily_days(day_date, theme_id, theme_title, theme_description, is_manual)
    values (d, t.id, t.title, t.description, false)
    on conflict (day_date) do nothing;
    previous_id := t.id;
  end loop;
end $$;
revoke all on function public.ensure_month_schedule(date) from public;
grant execute on function public.ensure_month_schedule(date) to anon, authenticated;

create or replace function public.admin_fill_dates(p_dates date[]) returns void
language plpgsql security definer set search_path = public as $$
declare
  d date;
  t public.themes%rowtype;
  previous_id uuid;
  m_start date;
  m_end date;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if cardinality(p_dates) > 100 then raise exception 'too many dates'; end if;

  for d in select distinct unnest(p_dates) as day_val order by day_val loop
    m_start := date_trunc('month', d)::date;
    m_end := (m_start + interval '1 month - 1 day')::date;
    select theme_id into previous_id from public.daily_days where day_date = d - 1;

    select * into t
    from public.themes th
    where th.is_active
      and th.id is distinct from previous_id
      and not exists (
        select 1 from public.daily_days x
        where x.day_date between m_start and m_end
          and x.day_date <> d
          and not (x.day_date > d and x.day_date = any(p_dates))
          and x.theme_id = th.id
      )
      and not exists (
        select 1 from public.daily_days prev
        where prev.day_date between (d - case when th.can_repeat_next_month then 13 else 30 end) and (d - 1)
          and prev.theme_id = th.id
      )
    order by (-ln(greatest(random(), 0.000001)) / th.weight)
    limit 1;

    if not found then
      select * into t
      from public.themes th
      where th.is_active
        and th.id is distinct from previous_id
        and not exists (
          select 1 from public.daily_days x
          where x.day_date between d - 13 and d - 1 and x.theme_id = th.id
        )
      order by (-ln(greatest(random(), 0.000001)) / th.weight)
      limit 1;
    end if;

    if not found then
      select * into t
      from public.themes
      where is_active and id is distinct from previous_id
      order by (-ln(greatest(random(), 0.000001)) / weight)
      limit 1;
    end if;

    if not found then
      select * into t from public.themes where is_active order by (-ln(greatest(random(), 0.000001)) / weight) limit 1;
    end if;
    if not found then raise exception 'No active themes'; end if;

    insert into public.daily_days(day_date, theme_id, theme_title, theme_description, is_manual)
    values (d, t.id, t.title, t.description, false)
    on conflict (day_date) do update set
      theme_id = excluded.theme_id,
      theme_title = excluded.theme_title,
      theme_description = excluded.theme_description,
      is_manual = false;
  end loop;
end $$;
grant execute on function public.admin_fill_dates(date[]) to authenticated;

-- Опционально (если хотите оставить активными только темы из нового пула, не удаляя старые ссылки):
-- update public.themes set is_active = false where description is null or btrim(description) = '';
