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
        firstAvailableUserCover,
        buildUserCoversByDay,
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
  firstAvailableUserCover,
  buildUserCoversByDay,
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

test('firstAvailableUserCover & buildUserCoversByDay strictly isolate covers by authenticated user_id, honor sort_order, album covers, same-user fallback, and deletions', () => {
  assert.equal(firstAvailableUserCover([], 'u1'), null)
  assert.equal(firstAvailableUserCover([], null), null)

  // Another user (u2) posted FIRST globally; u1 posted two tracks with sort_order 2 and 1 (returned out of order)
  const mixedTracks = [
    { id: 'other-1', sort_order: 1, user_id: 'u2', nickname: 'Alex', title: 'Other First', artist: 'O', external_url: 'https://music.yandex.ru/track/0', cover_url: 'https://cdn/other.jpg', source: 'yandex_music', created_at: '2026-12-05T08:00:00Z', like_count: 0, liked: false },
    { id: 'u1-second', sort_order: 2, user_id: 'u1', nickname: 'Alex', title: 'U1 Second', artist: 'A', external_url: 'https://music.yandex.ru/track/2', cover_url: 'https://cdn/u1-second.jpg', source: 'yandex_music', created_at: '2026-12-05T09:05:00Z', like_count: 0, liked: false },
    { id: 'u1-first', sort_order: 1, user_id: 'u1', nickname: 'Alex', title: 'U1 First', artist: 'A', external_url: 'https://music.yandex.ru/track/1', cover_url: 'https://cdn/u1-first.jpg', source: 'yandex_music', created_at: '2026-12-05T09:00:00Z', like_count: 0, liked: false },
  ]
  // Same nickname ('Alex'), different user_id -> strict ID isolation!
  assert.equal(firstAvailableUserCover(mixedTracks, 'u1'), 'https://cdn/u1-first.jpg', 'u1 gets own sort_order=1 cover, ignoring u2 global first')
  assert.equal(firstAvailableUserCover(mixedTracks, 'u2'), 'https://cdn/other.jpg', 'u2 gets u2 cover')
  assert.equal(firstAvailableUserCover(mixedTracks, 'u3'), null, 'user with no publications gets empty-day background')
  assert.equal(firstAvailableUserCover(mixedTracks, null), null, 'logged-out viewer gets no cover')

  // Deleting u1-first promotes u1-second; deleting all of u1's tracks restores null even while u2 remains!
  assert.equal(firstAvailableUserCover(mixedTracks.filter((t) => t.id !== 'u1-first'), 'u1'), 'https://cdn/u1-second.jpg')
  assert.equal(firstAvailableUserCover(mixedTracks.filter((t) => t.user_id !== 'u1'), 'u1'), null)

  // Delegated admin entry (requested_by_nickname) is excluded from admin's own cover
  const delegated = [
    { id: 'del-1', sort_order: 1, user_id: 'admin-1', nickname: '@fan', is_delegated: true, requested_by_nickname: '@fan', title: 'Fan Request', artist: 'F', external_url: 'https://music.yandex.ru/track/8', cover_url: 'https://cdn/fan.jpg', source: 'yandex_music', like_count: 0, liked: false },
  ]
  assert.equal(firstAvailableUserCover(delegated, 'admin-1'), null, 'delegated submission does not become admin own cover')

  // Batched month rows across multiple unopened days (single-query auto-load path)
  const monthRows = [
    { id: 'd1-u2', day_date: '2026-12-01', user_id: 'u2', kind: 'track', cover_url: 'https://cdn/d1-u2.jpg', sort_order: 1, created_at: '2026-12-01T08:00:00Z', requested_by_nickname: null },
    { id: 'd2-alb', day_date: '2026-12-02', user_id: 'u1', kind: 'album', cover_url: 'https://cdn/d2-album.jpg', sort_order: 1, created_at: '2026-12-02T09:00:00Z', requested_by_nickname: null },
    { id: 'd2-tr', day_date: '2026-12-02', user_id: 'u1', kind: 'track', cover_url: 'https://cdn/d2-track.jpg', sort_order: 2, created_at: '2026-12-02T09:05:00Z', requested_by_nickname: null },
    { id: 'd3-null', day_date: '2026-12-03', user_id: 'u1', kind: 'track', cover_url: null, sort_order: 1, created_at: '2026-12-03T09:00:00Z', requested_by_nickname: null },
    { id: 'd3-u2', day_date: '2026-12-03', user_id: 'u2', kind: 'track', cover_url: 'https://cdn/d3-u2.jpg', sort_order: 1, created_at: '2026-12-03T09:01:00Z', requested_by_nickname: null },
    { id: 'd3-u1-2', day_date: '2026-12-03', user_id: 'u1', kind: 'track', cover_url: 'https://cdn/d3-u1-fallback.jpg', sort_order: 2, created_at: '2026-12-03T09:05:00Z', requested_by_nickname: null },
    { id: 'd4-null', day_date: '2026-12-04', user_id: 'u1', kind: 'track', cover_url: null, sort_order: 1, created_at: '2026-12-04T09:00:00Z', requested_by_nickname: null },
    { id: 'd4-u2', day_date: '2026-12-04', user_id: 'u2', kind: 'track', cover_url: 'https://cdn/d4-u2.jpg', sort_order: 1, created_at: '2026-12-04T09:01:00Z', requested_by_nickname: null },
  ]
  const u1Map = buildUserCoversByDay(monthRows, 'u1')
  assert.deepEqual(u1Map, {
    '2026-12-02': 'https://cdn/d2-album.jpg',
    '2026-12-03': 'https://cdn/d3-u1-fallback.jpg',
  }, 'u1 receives album cover on Dec 2, own fallback on Dec 3, and nothing on Dec 1 or Dec 4')

  const u2Map = buildUserCoversByDay(monthRows, 'u2')
  assert.deepEqual(u2Map, {
    '2026-12-01': 'https://cdn/d1-u2.jpg',
    '2026-12-03': 'https://cdn/d3-u2.jpg',
    '2026-12-04': 'https://cdn/d4-u2.jpg',
  }, 'switching to u2 produces strictly u2 covers')

  assert.deepEqual(buildUserCoversByDay(monthRows, null), {}, 'logged-out user produces empty cover map')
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
  assert.doesNotMatch(html, /author-avatar/, 'user avatars completely removed from user group headers')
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
  assert.doesNotMatch(css, /\.author-avatar\b/, 'unused avatar CSS removed cleanly')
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

test('Independent compact User Group PNG layout removes avatars, renders like counts only when > 1 without adding card height, excludes interactive controls, and keeps long lists compact', () => {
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
    // Test 0 likes, 1 like, 2 likes, 5 likes, 12 likes
    like_count: idx === 0 ? 0 : idx === 1 ? 1 : idx === 2 ? 2 : idx === 3 ? 5 : idx === 4 ? 12 : 0,
    liked: idx === 1 || idx === 2,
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
  assert.equal('avatar' in plan, false, 'user group PNG has no avatar')
  assert.equal(plan.nicknameX, plan.padX, 'nickname starts flush left without avatar offset')
  assert.equal(plan.palette.surfaceContainerLow, generateTonalSpotPalette('#4f9a6b', 'light').surfaceContainerLow)
  assert.ok(plan.delegatedBadge, 'includes delegated attribution badge for admin-submitted user group')
  assert.equal(plan.delegatedBadge.text, 'по заявке')
  assert.equal(plan.items.length, 16, 'all 16 publications included without omission or cropping')

  // Like counts: 0 -> omitted, 1 -> omitted, 2/5/12 -> exact static numerical count displayed
  assert.equal(plan.items[0].likeCount, null, '0 likes omitted in PNG')
  assert.equal(plan.items[0].likeBadge, null)
  assert.equal(plan.items[1].likeCount, null, '1 like omitted in PNG')
  assert.equal(plan.items[1].likeBadge, null)
  assert.equal(plan.items[2].likeCount, 2, '2 likes displayed in PNG')
  assert.equal(plan.items[2].likeBadge?.text, '2')
  assert.equal(plan.items[3].likeCount, 5, '5 likes displayed in PNG')
  assert.equal(plan.items[3].likeBadge?.text, '5')
  assert.equal(plan.items[4].likeCount, 12, '12 likes displayed in PNG')
  assert.equal(plan.items[4].likeBadge?.text, '12')

  // Displaying a static like counter does not increase single-line track card height
  assert.equal(plan.items[3].height, plan.items[5].height, 'like count does not increase card height')

  // Zero/one-like item gets full remaining width (contentWidth - 2*itemPadX - coverSize - coverGap)
  const firstItem = plan.items[0]
  const expectedFullTextWidth = plan.contentWidth - 9 * 2 - 36 - 10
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
  assert.ok(albumItem.metaLines.join(' ').includes('9 треков'), 'album metadata preserved')

  // Compact vertical layout: 16 publications fit comfortably under 1000px logical height (previously >1350px)
  assert.ok(plan.height < 1000 && plan.height > 750, `compact 16-item export height (${plan.height}px) without clipping`)
})
