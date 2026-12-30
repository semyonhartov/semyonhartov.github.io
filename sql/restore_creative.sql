-- Восстановление стартовых материалов раздела «Творчество» (/creative) в public.site_blocks.
-- Безопасно и идемпотентно: сохраняет уже созданные материалы и добавляет только отсутствующие.

with seed_creative (title, sort_order, payload) as (
  values
    (
      'Основной YouTube-канал',
      0,
      jsonb_build_object(
        'category', 'video',
        'description', 'Видеоролики, монтаж и личные эксперименты с форматами на @semyonhartov.',
        'provider', 'YouTube',
        'url', 'https://youtube.com/@semyonhartov',
        'icon', 'smart_display',
        'embedUrl', null
      )
    ),
    (
      'Второй канал hartovcringe',
      1,
      jsonb_build_object(
        'category', 'video',
        'description', 'Свободный щитпост-формат, короткие нарезки и архив без строгих рамок.',
        'provider', 'YouTube',
        'url', 'https://youtube.com/@hartovcringe',
        'icon', 'videocam',
        'embedUrl', null
      )
    ),
    (
      'Плейлист канала @mybgstrat',
      2,
      jsonb_build_object(
        'category', 'playlist',
        'description', 'Собранная музыка, которую я отправлял в Telegram-канал: инди, электроника и находки.',
        'provider', 'Яндекс Музыка',
        'url', 'https://music.yandex.ru/users/semyonhartov/playlists/1044',
        'icon', 'library_music',
        'embedUrl', null
      )
    ),
    (
      'Плейлист «Танцы по винилу»',
      3,
      jsonb_build_object(
        'category', 'playlist',
        'description', 'Отдельная подборка с акцентом на ритмику, тёплое звучание и цельное настроение.',
        'provider', 'Яндекс Музыка',
        'url', 'https://music.yandex.ru/playlists/7826d2cd-e4eb-945f-bc83-426d4f2291d3',
        'icon', 'album',
        'embedUrl', null
      )
    ),
    (
      'Стримы на Twitch',
      4,
      jsonb_build_object(
        'category', 'stream',
        'description', 'Трансляции, живое общение и совместные музыкальные активности.',
        'provider', 'Twitch',
        'url', 'https://twitch.tv/semyonhartov',
        'icon', 'live_tv',
        'embedUrl', null
      )
    ),
    (
      'Короткие видео в TikTok',
      5,
      jsonb_build_object(
        'category', 'music',
        'description', 'Музыкальные заметки и быстрые ролики на @semyonhartov.',
        'provider', 'TikTok',
        'url', 'https://www.tiktok.com/@semyonhartov',
        'icon', 'music_note',
        'embedUrl', null
      )
    )
)
insert into public.site_blocks (section, title, sort_order, payload)
select 'creative', s.title, s.sort_order, s.payload
from seed_creative s
where not exists (
  select 1
  from public.site_blocks b
  where b.section = 'creative'
    and (
      lower(btrim(b.title)) = lower(btrim(s.title))
      or btrim(coalesce(b.payload->>'url', '')) = btrim(coalesce(s.payload->>'url', ''))
    )
);
