import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const bundlePath = new URL('../node_modules/.cache-ui-suite.mjs', import.meta.url).pathname
await build({
  stdin: {
    contents: `
      export {
        groupTracksByAuthor,
        highResCoverUrl,
        formatTrackCount,
        formatReleaseDate,
        moveArrayItem,
        applyGroupOrder,
        safeFilenameSlug,
      } from './src/lib/tracks.ts'
      export {
        EXPORT_CARD_WIDTH,
        approximateTextMeasurer,
        wrapTextLines,
        layoutDayCardExport,
        layoutUserGroupExport,
      } from './src/lib/sharePng.ts'
      export { dayTonalSpotStyle, generateTonalSpotPalette } from './src/lib/color.ts'
      export { default as App } from './src/ui/App.tsx'
      export { DayShareCard } from './src/ui/DayShareCard.tsx'
      export { TrackFeed } from './src/ui/TrackFeed.tsx'
      export { Collapsible } from './src/ui/Collapsible.tsx'
      export { Expandable } from './src/ui/Expandable.tsx'
      export { TrackAdder } from './src/ui/TrackAdder.tsx'
      export { CoverLightbox } from './src/ui/CoverLightbox.tsx'
      export { Modal } from './src/ui/Modal.tsx'
      export { ScrollArea } from './src/ui/ScrollArea.tsx'
    `,
    resolveDir: new URL('..', import.meta.url).pathname,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: bundlePath,
  jsx: 'automatic',
  external: ['react', 'react/jsx-runtime', '@supabase/supabase-js'],
  logLevel: 'silent',
})

const {
  groupTracksByAuthor,
  highResCoverUrl,
  formatTrackCount,
  formatReleaseDate,
  moveArrayItem,
  applyGroupOrder,
  safeFilenameSlug,
  EXPORT_CARD_WIDTH,
  approximateTextMeasurer,
  wrapTextLines,
  layoutDayCardExport,
  layoutUserGroupExport,
  dayTonalSpotStyle,
  generateTonalSpotPalette,
  DayShareCard,
  TrackFeed,
  Collapsible,
  Expandable,
  TrackAdder,
  CoverLightbox,
  Modal,
  ScrollArea,
} = await import(bundlePath)

test('groupTracksByAuthor groups by stable user_id, honors custom sort_order within each group, and isolates identical nicknames & delegated entries', () => {
  const entries = [
    { id: 't1', sort_order: 2, user_id: 'u-alex-1', nickname: 'Alex', title: 'Track 1', artist: 'A1', external_url: 'https://music.yandex.ru/track/1', cover_url: null, source: 'yandex_music', like_count: 0, liked: false },
    { id: 't4', sort_order: 1, user_id: 'u-maria', nickname: 'Maria', title: 'Track 4', artist: 'M1', external_url: 'https://music.yandex.ru/track/4', cover_url: null, source: 'yandex_music', like_count: 2, liked: true },
    { id: 't2', sort_order: 1, user_id: 'u-alex-1', nickname: 'Alex', title: 'Track 2', artist: 'A2', external_url: 'https://music.yandex.ru/track/2', cover_url: null, source: 'yandex_music', like_count: 1, liked: false },
    { id: 't-other-alex', sort_order: 1, user_id: 'u-alex-2', nickname: 'Alex', title: 'Other Alex Song', artist: 'OA', external_url: 'https://music.yandex.ru/track/9', cover_url: null, source: 'yandex_music', like_count: 0, liked: false },
    { id: 't-del-1', sort_order: 2, user_id: 'u-admin', nickname: 'Maria', is_delegated: true, requested_by_nickname: 'Maria', submitted_by_nickname: 'root', title: 'TikTok Request 1', artist: 'TT', external_url: 'https://music.yandex.ru/track/77', cover_url: null, source: 'yandex_music', like_count: 0, liked: false },
    { id: 't-del-2', sort_order: 1, user_id: 'u-admin', nickname: 'Maria', is_delegated: true, requested_by_nickname: 'Maria', submitted_by_nickname: 'root', title: 'TikTok Request 2', artist: 'TT', external_url: 'https://music.yandex.ru/track/78', cover_url: null, source: 'yandex_music', like_count: 0, liked: false },
  ]

  const groups = groupTracksByAuthor(entries)
  assert.equal(groups.length, 4)
  assert.deepEqual(groups[0].entries.map((e) => e.id), ['t2', 't1'])
  assert.deepEqual(groups[1].entries.map((e) => e.id), ['t4'])
  assert.deepEqual(groups[2].entries.map((e) => e.id), ['t-other-alex'])
  assert.deepEqual(groups[3].entries.map((e) => e.id), ['t-del-2', 't-del-1'])
})

test('moveArrayItem, applyGroupOrder, and Cyrillic safeFilenameSlug helpers', () => {
  assert.deepEqual(moveArrayItem(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd'])
  assert.deepEqual(moveArrayItem(['a', 'b', 'c', 'd'], 3, 1), ['a', 'd', 'b', 'c'])
  assert.deepEqual(moveArrayItem(['a', 'b'], -1, 1), ['a', 'b'])

  const reordered = applyGroupOrder(
    [{ id: 'x', sort_order: 1 }, { id: 'y', sort_order: 2 }, { id: 'other', sort_order: 1 }],
    ['y', 'x'],
  )
  assert.equal(reordered.find((t) => t.id === 'y').sort_order, 1)
  assert.equal(reordered.find((t) => t.id === 'x').sort_order, 2)
  assert.equal(reordered.find((t) => t.id === 'other').sort_order, 1)

  assert.equal(safeFilenameSlug('@Мария_Музыка!'), 'Мария_Музыка')
  assert.equal(safeFilenameSlug('   '), 'user')
})

test('cover high-res URL upgrade and album metadata formatters', () => {
  assert.equal(
    highResCoverUrl('https://avatars.yandex.net/get-music-content/113160/abc/400x400'),
    'https://avatars.yandex.net/get-music-content/113160/abc/1000x1000',
  )
  assert.equal(formatTrackCount(1), '1 трек')
  assert.equal(formatTrackCount(3), '3 трека')
  assert.equal(formatTrackCount(9), '9 треков')
  assert.equal(formatTrackCount(12), '12 треков')
  assert.equal(formatTrackCount(21), '21 трек')
  assert.equal(formatReleaseDate('2018'), '2018')
  assert.match(formatReleaseDate('2018-09-07'), /2018/)
})

test('DayShareCard keeps download icon on the same bottom row as description without extra blank row and marks it data-export-ignore', () => {
  const html = renderToStaticMarkup(createElement(DayShareCard, {
    date: '2026-12-16',
    title: '«Дуэтом с кем-то»',
    description: 'Песни, которые так и хочется спеть с кем-либо',
    icon: '👥',
    accentColor: '#c4506f',
    mode: 'dark',
    onNotify() {},
  }))
  assert.match(html, /data-share-card="true"/)
  assert.match(html, /data-accent="#c4506f"/)
  assert.match(html, /class="day-share-bottom"><p class="day-share-desc">Песни, которые так и хочется спеть с кем-либо<\/p><span class="day-share-corner" data-export-ignore="true">/)
  assert.match(html, /aria-label="Скачать карточку дня в PNG"/)
  assert.doesNotMatch(html, />Скачать карточку PNG</)
})

test('TrackFeed uses SVG icon buttons, group PNG export, reorder handle access, and removes functional emojis', () => {
  const sample = [
    {
      id: 'tr-1',
      kind: 'track',
      sort_order: 1,
      user_id: 'u1',
      nickname: 'Alex',
      title: 'Сигарета',
      artist: 'Ручной Рептилоид, Nutakoe',
      external_url: 'https://music.yandex.ru/album/1/track/1',
      cover_url: 'https://avatars.yandex.net/get-music-content/1/400x400',
      source: 'yandex_music',
      like_count: 0,
      liked: false,
    },
    {
      id: 'al-1',
      kind: 'album',
      sort_order: 2,
      user_id: 'u1',
      nickname: 'Alex',
      title: 'Этажи',
      artist: 'Молчат Дома',
      external_url: 'https://music.yandex.ru/album/4980338',
      cover_url: 'https://avatars.yandex.net/get-music-content/1/400x400',
      source: 'yandex_music',
      album_id: '4980338',
      release_date: '2018-09-07',
      track_count: 9,
      album_tracks: [{ title: 'На дне', artist: 'Молчат Дома', external_url: 'https://music.yandex.ru/album/4980338/track/36000333' }],
      like_count: 5,
      liked: true,
    },
  ]

  const html = renderToStaticMarkup(createElement(TrackFeed, {
    date: '2026-12-16',
    dayTitle: '«Дуэтом с кем-то»',
    accentColor: '#c4506f',
    mode: 'dark',
    tracks: sample,
    userId: 'u1',
    isAdmin: false,
    editingId: null,
    removingId: null,
    onLike() {},
    onToggleEdit() {},
    onRemove() {},
    onOpenCover() {},
    async onSaveOrder() {},
  }))

  assert.equal((html.match(/>Alex</g) ?? []).length, 1)
  assert.doesNotMatch(html, />Изменить</)
  assert.doesNotMatch(html, />Удалить</)
  assert.match(html, /aria-label="Изменить трек"/)
  assert.match(html, /aria-label="Удалить трек"/)
  assert.match(html, /aria-label="Скачать подборку Alex в PNG"/)
  assert.match(html, /aria-label="Изменить порядок треков \(Alex\)"/)
  for (const glyph of ['♥', '♡', '♫', '💿', '✦', '⤢', '↗']) {
    assert.ok(!html.includes(glyph), `functional glyph ${glyph} replaced by SVG`)
  }
})

test('Collapsible has single-layer frame (no .card.inset double padding), Modal/ScrollArea use overlay scrollbars, and CSS enforces mobile 4-column calendar & same-row buttons', () => {
  const colHtml = renderToStaticMarkup(createElement(Collapsible, {
    title: 'Добавить трек или альбом',
    subtitle: 'По ссылке или через поиск в Яндекс Музыке',
  }, createElement('div', null, 'Inner')))
  assert.match(colHtml, /^<div class="collapsible">/, 'single-layer collapsible without .card.inset double padding')
  assert.doesNotMatch(colHtml, /card inset/, 'no nested card.inset class on Collapsible')

  const modalHtml = renderToStaticMarkup(createElement(Modal, { label: 'Карточка дня', onClose() {} }, createElement('p', null, 'Body')))
  assert.match(modalHtml, /class="scroll-area modal-scroll"/)
  assert.match(modalHtml, /class="osb-track osb-vertical" data-export-ignore="true"/)

  const saHtml = renderToStaticMarkup(createElement(ScrollArea, { className: 'pick-scroll' }, createElement('div', null, 'Row')))
  assert.match(saHtml, /osb-thumb/)

  const adderHtml = renderToStaticMarkup(createElement(TrackAdder, {
    day: '2026-12-16',
    signedIn: true,
    isAdmin: false,
    profile: { nickname: 'alice' },
    embedded: true,
    onNeedAuth() {},
    onProfile() {},
    onPublished() {},
  }))
  assert.match(adderHtml, /^<div class="adder compact-stack">/, 'embedded TrackAdder adds zero duplicate outer card padding')

  const lbHtml = renderToStaticMarkup(createElement(CoverLightbox, {
    url: 'https://avatars.yandex.net/get-music-content/113160/abc/400x400',
    title: 'Этажи',
    artist: 'Молчат Дома',
    onClose() {},
  }))
  assert.match(lbHtml, /1000x1000/)

  const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8')
  assert.match(css, /--bg:\s*#eff5f8/, 'homepage light theme preserves original global background')
  assert.match(css, /--bg:\s*#16232b/, 'homepage dark theme preserves original global background')
  assert.match(css, /scrollbar-width:\s*none/, 'native scrollbars hidden to prevent layout shift')
  assert.match(css, /--cal-cols-visible:\s*4\.15/, 'mobile calendar displays ~4 day columns at a time')
  assert.match(css, /scroll-snap-type:\s*x proximity/, 'mobile calendar uses touch horizontal scroll snapping')
  assert.doesNotMatch(css, /\.track:not\(\.is-reorder-row\)\s*\.track-actions\s*\{\s*grid-column:\s*1\s*\/\s*-1/, 'track buttons never drop onto a full-width empty row')

  // Scoped day-panel Modal carries isolated MD3 Tonal Spot attributes and custom properties
  const roseStyle = dayTonalSpotStyle('#c4506f', 'dark', '#4f98bf')
  const dayModalHtml = renderToStaticMarkup(createElement(Modal, {
    label: 'Карточка дня',
    className: 'day-panel',
    style: roseStyle,
    dataAccentSeed: '#c4506f',
    onClose() {},
  }, createElement('p', null, 'Day content')))
  assert.match(dayModalHtml, /data-day-theme="tonal-spot"/)
  assert.match(dayModalHtml, /data-accent-seed="#c4506f"/)
  assert.match(dayModalHtml, /--md-surface:#[0-9a-f]{6}/)

  // Global Modal (e.g. AdminThemes / AuthDialog) has NO day-theme attribute
  assert.doesNotMatch(modalHtml, /data-day-theme=/)

  // Smooth Expandable closed vs open states
  const closedExp = renderToStaticMarkup(createElement(Expandable, { open: false }, createElement('p', null, 'Hidden')))
  assert.match(closedExp, /class="expandable is-closed"/)
  assert.match(closedExp, /aria-hidden="true"/)
  assert.doesNotMatch(closedExp, /Hidden/, 'unmountOnExit omits closed dropdown children from initial DOM')

  const openExp = renderToStaticMarkup(createElement(Expandable, { open: true }, createElement('p', null, 'Visible')))
  assert.match(openExp, /class="expandable is-open is-expanded"/)
  assert.match(openExp, /aria-hidden="false"/)
  assert.match(openExp, /Visible/)
})

test('Independent Day Card PNG layout excludes download button, uses full export width for description wrapping, and expands for long descriptions', () => {
  const longDesc = Array.from({ length: 18 }, (_, i) => `Музыкальная история зимнего вечера №${i + 1}, согревающая плейлист друзей`).join(' ')
  const plan = layoutDayCardExport({
    date: '2026-12-16',
    title: '«Дуэтом с кем-то очень близким по духу»',
    description: longDesc,
    icon: null,
    accentColor: '#c4506f',
    mode: 'dark',
  })

  assert.equal(plan.width, EXPORT_CARD_WIDTH)
  assert.equal(plan.palette.primary, generateTonalSpotPalette('#c4506f', 'dark').primary)
  // Both title (when no icon) and description get 100% of export contentWidth — 0px reserved for download button!
  assert.equal(plan.titleMaxWidth, plan.contentWidth)
  assert.equal(plan.descriptionMaxWidth, plan.contentWidth)
  assert.ok(plan.descriptionLines.length >= 6, 'long Cyrillic description wraps across multiple full-width lines')
  for (const line of plan.descriptionLines) {
    assert.ok(
      approximateTextMeasurer(line, plan.descriptionFont, 0) <= plan.descriptionMaxWidth,
      `wrapped description line fits within export content boundary: "${line}"`,
    )
  }
  assert.ok(plan.height > 260, 'card height expands dynamically so long descriptions never clip')
})

test('Independent User Group PNG layout excludes action buttons & external-link icons, uses full track width for wrapping, preserves ordering & delegated badge, and scales to long lists', () => {
  const manyEntries = Array.from({ length: 16 }, (_, idx) => ({
    id: `entry-${idx + 1}`,
    kind: idx === 2 ? 'album' : 'track',
    sort_order: idx + 1,
    user_id: 'u-admin',
    nickname: '@maria_tiktok',
    is_delegated: true,
    requested_by_nickname: '@maria_tiktok',
    submitted_by_nickname: 'semyon',
    title: idx === 0
      ? 'Очень длинное название любимой зимней композиции, которое должно переноситься только у правого края карточки экспорта'
      : `Композиция номер ${idx + 1}`,
    artist: idx === 2 ? 'Молчат Дома' : 'Кино, Юрий Каспарян',
    external_url: `https://music.yandex.ru/track/${idx + 1}`,
    cover_url: 'https://avatars.yandex.net/get-music-content/1/200x200',
    source: 'yandex_music',
    release_date: idx === 2 ? '2018-09-07' : null,
    track_count: idx === 2 ? 9 : null,
    like_count: 42,
    liked: true,
  }))

  const [group] = groupTracksByAuthor(manyEntries)
  const plan = layoutUserGroupExport({
    date: '2026-12-16',
    dayTitle: '«Дуэтом с кем-то»',
    group,
    accentColor: '#4f9a6b',
    mode: 'light',
  })

  assert.equal(plan.width, EXPORT_CARD_WIDTH)
  assert.equal(plan.palette.surfaceContainerLow, generateTonalSpotPalette('#4f9a6b', 'light').surfaceContainerLow)
  assert.ok(plan.delegatedBadge, 'includes delegated attribution badge for admin-submitted user group')
  assert.equal(plan.delegatedBadge.text, 'по заявке')
  assert.equal(plan.items.length, 16, 'all 16 publications included without truncation')

  const firstItem = plan.items[0]
  // Verify track title uses the full remaining inner width of the card (contentWidth - 2*itemPadX - coverSize - coverGap)
  // with ZERO reserved space for external-link icon or right-side action buttons!
  const expectedFullTextWidth = plan.contentWidth - 12 * 2 - 50 - 13
  assert.equal(firstItem.textMaxWidth, expectedFullTextWidth)
  assert.ok(firstItem.titleLines.length >= 2, 'long title wraps naturally across full export width')
  for (const ln of firstItem.titleLines) {
    assert.ok(!ln.includes('↗'), 'no external-link glyph in exported track title')
    assert.ok(
      approximateTextMeasurer(ln, plan.itemsFontTitle, 0) <= firstItem.textMaxWidth,
      `wrapped title line fits export boundary: "${ln}"`,
    )
  }

  const albumItem = plan.items[2]
  assert.equal(albumItem.isAlbum, true)
  assert.equal(albumItem.badgeText, 'АЛЬБОМ')
  assert.ok(plan.height > 1200, 'export height grows dynamically to fit long publication lists without clipping')
})
