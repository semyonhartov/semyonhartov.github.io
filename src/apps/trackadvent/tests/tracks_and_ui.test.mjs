import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const bundlePath = new URL('../../../../node_modules/.cache-ui-suite.mjs', import.meta.url).pathname
await build({
  stdin: {
    contents: `
      export {
        groupTracksByAuthor,
        firstAvailableUserCover,
        buildUserCoversByDay,
        highResCoverUrl,
        formatTrackCount,
        formatShowAllPublications,
        formatReleaseDate,
        moveArrayItem,
        applyGroupOrder,
        safeFilenameSlug,
        resolveEntryReleaseType,
        isAlbumEntry,
        releaseBadgeLabel,
      } from './src/lib/tracks.ts'
      export { FOOTER_SOCIAL_LINKS } from './src/lib/siteLinks.ts'
      export { validateNicknameClient, RESERVED_NICKNAMES } from './src/lib/nickname.ts'
      export {
        getEmailVerificationState,
        getAuthRedirectUrl,
        translateAuthCallbackError,
      } from './src/lib/auth.ts'
      export {
        areSameDestinationUrl,
        checkMusicUrl,
        deduplicateAdditionalLinks,
        normalizeDestinationUrl,
        parseClientAdditionalLink,
        pickPreferredResultLinks,
        resolveOutboundEntryLinks,
        INTEGRATED_PREFERRED_PROVIDERS,
        filterUnifiedResults,
        summarizeProviderStatuses,
        collectEntryLinks,
        switchPrimaryLink,
        formatDuration,
      } from './src/lib/providers.ts'
      export {
        EXPORT_CARD_WIDTH,
        MIN_DAY_CARD_EXPORT_WIDTH,
        MIN_USER_GROUP_EXPORT_WIDTH,
        MONTH_EXPORT_WIDTH,
        approximateTextMeasurer,
        normalizeExportLikeCount,
        wrapTextLines,
        layoutDayCardExport,
        layoutUserGroupExport,
        layoutMonthCalendarExport,
        drawUserGroupLayoutToContext,
        drawMonthCalendarLayoutToContext,
      } from './src/lib/sharePng.ts'
      export { dayTonalSpotStyle, generateTonalSpotPalette } from './src/lib/color.ts'
      export { default as App } from './src/ui/App.tsx'
      export { AdminThemes } from './src/ui/AdminThemes.tsx'
      export { DayShareCard } from './src/ui/DayShareCard.tsx'
      export { TrackFeed } from './src/ui/TrackFeed.tsx'
      export { Collapsible } from './src/ui/Collapsible.tsx'
      export { Expandable } from './src/ui/Expandable.tsx'
      export { TrackAdder } from './src/ui/TrackAdder.tsx'
      export { CoverLightbox } from './src/ui/CoverLightbox.tsx'
      export { Modal } from './src/ui/Modal.tsx'
      export { ProfileDialog, groupProfileEntriesByDay } from './src/ui/ProfileDialog.tsx'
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
  formatShowAllPublications,
  formatReleaseDate,
  moveArrayItem,
  applyGroupOrder,
  safeFilenameSlug,
  resolveEntryReleaseType,
  isAlbumEntry,
  releaseBadgeLabel,
  FOOTER_SOCIAL_LINKS,
  validateNicknameClient,
  RESERVED_NICKNAMES,
  getEmailVerificationState,
  getAuthRedirectUrl,
  translateAuthCallbackError,
  areSameDestinationUrl,
  checkMusicUrl,
  deduplicateAdditionalLinks,
  normalizeDestinationUrl,
  parseClientAdditionalLink,
  pickPreferredResultLinks,
  resolveOutboundEntryLinks,
  INTEGRATED_PREFERRED_PROVIDERS,
  filterUnifiedResults,
  summarizeProviderStatuses,
  collectEntryLinks,
  switchPrimaryLink,
  formatDuration,
  EXPORT_CARD_WIDTH,
  MIN_DAY_CARD_EXPORT_WIDTH,
  MIN_USER_GROUP_EXPORT_WIDTH,
  MONTH_EXPORT_WIDTH,
  approximateTextMeasurer,
  normalizeExportLikeCount,
  wrapTextLines,
  layoutDayCardExport,
  layoutUserGroupExport,
  layoutMonthCalendarExport,
  drawUserGroupLayoutToContext,
  drawMonthCalendarLayoutToContext,
  dayTonalSpotStyle,
  generateTonalSpotPalette,
  App,
  AdminThemes,
  DayShareCard,
  TrackFeed,
  Collapsible,
  Expandable,
  TrackAdder,
  CoverLightbox,
  Modal,
  ProfileDialog,
  groupProfileEntriesByDay,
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

  assert.equal((html.match(/>От Alex</g) ?? []).length, 1)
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
  assert.match(css, /--shell-max:\s*1560px/, 'desktop shell expands wider than calendar')
  assert.match(css, /--calendar-max:\s*1080px/, 'calendar retains centered desktop max width')
  assert.match(css, /--cal-cols-visible:\s*4\b/, 'mobile calendar exposes exact 4 weekday columns')
  assert.doesNotMatch(css, /--cal-cols-visible:\s*4\.15/, 'no partial 4.15 clipped column')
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

test('Multi-platform client helpers: URL checks, client-side filters, provider status summaries, primary/additional link switching, and TrackFeed multi-link rendering', () => {
  // Multi-platform URL validation
  assert.equal(checkMusicUrl('https://music.yandex.ru/album/4980338/track/36000334'), null)
  assert.equal(checkMusicUrl('https://music.apple.com/us/album/etazhi/1440857781?i=1440857999'), null)
  assert.equal(checkMusicUrl('https://music.apple.com/us/album/etazhi/1440857781'), null)
  assert.equal(checkMusicUrl('https://youtu.be/HR5zpFs7fQg'), null)
  assert.ok(checkMusicUrl('https://www.youtube.com/playlist?list=PL12345'), 'rejects YouTube playlist as album/track')
  assert.ok(checkMusicUrl('https://music.apple.com/us/playlist/top/pl.1'), 'rejects Apple playlist')

  // Parsing additional links (including Spotify & TIDAL extensibility)
  const sp = parseClientAdditionalLink('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT')
  assert.equal('error' in sp, false)
  assert.equal(sp.provider, 'spotify')
  assert.equal(sp.external_id, '4cOdK2wGLETKBW3PvgPWqT')

  assert.equal(formatDuration(222000), '3:42')

  // Client-side zero-API filtering
  const sampleUnified = [
    {
      id: '1', entity_type: 'track', title: 'Судно', artist_name: 'Молчат Дома', album_title: 'Этажи', cover_url: null, duration_ms: 141000, release_date: '2018', track_count: null, isrc: null, musicbrainz_recording_id: null, musicbrainz_release_id: null,
      primary_provider: 'yandex_music', primary_external_id: '1', primary_url: 'https://music.yandex.ru/track/1', link_type: 'track',
      additional_links: [{ provider: 'apple_music', external_id: '2', url: 'https://music.apple.com/us/song/2', link_type: 'track', verification_status: 'matched' }],
      available_links: [
        { provider: 'yandex_music', external_id: '1', url: 'https://music.yandex.ru/track/1', link_type: 'track', verification_status: 'verified' },
        { provider: 'apple_music', external_id: '2', url: 'https://music.apple.com/us/song/2', link_type: 'track', verification_status: 'matched' },
      ],
      metadata_source: 'yandex_music', metadata_confidence: 'high',
    },
    {
      id: '2', entity_type: 'album', title: 'Этажи', artist_name: 'Молчат Дома', album_title: 'Этажи', cover_url: null, duration_ms: null, release_date: '2018', track_count: 9, isrc: null, musicbrainz_recording_id: null, musicbrainz_release_id: null,
      primary_provider: 'apple_music', primary_external_id: '9', primary_url: 'https://music.apple.com/us/album/9', link_type: 'album',
      additional_links: [],
      available_links: [{ provider: 'apple_music', external_id: '9', url: 'https://music.apple.com/us/album/9', link_type: 'album', verification_status: 'verified' }],
      metadata_source: 'apple_music', metadata_confidence: 'medium',
    },
  ]
  assert.equal(filterUnifiedResults(sampleUnified, 'apple_music', 'all').length, 2, 'apple_music filter matches merged tracks and apple albums')
  assert.equal(filterUnifiedResults(sampleUnified, 'yandex_music', 'all').length, 1)
  assert.equal(filterUnifiedResults(sampleUnified, 'all', 'album').length, 1)

  // Provider status diagnostics distinguish partial failure vs total outage vs ok
  assert.equal(summarizeProviderStatuses([
    { provider: 'yandex_music', status: 'ok', result_count: 3, duration_ms: 120 },
    { provider: 'youtube', status: 'quota_exceeded', result_count: 0, duration_ms: 80 },
  ], 3).level, 'partial')
  assert.equal(summarizeProviderStatuses([
    { provider: 'yandex_music', status: 'error', result_count: 0, duration_ms: 120 },
    { provider: 'apple_music', status: 'timeout', result_count: 0, duration_ms: 4500 },
  ], 0).level, 'all_failed')

  // Switching primary link preserves former primary inside additional links
  const entry = {
    id: 'e1', kind: 'track', user_id: 'u1', nickname: 'Alex', title: 'Судно', artist: 'Молчат Дома',
    source: 'yandex_music', external_url: 'https://music.yandex.ru/track/1', primary_external_id: '1', link_type: 'track',
    cover_url: null, like_count: 0, liked: false,
    additional_links: [
      { provider: 'apple_music', external_id: '2', url: 'https://music.apple.com/us/song/2', link_type: 'track', verification_status: 'matched' },
      { provider: 'youtube', external_id: 'HR5zpFs7fQg', url: 'https://www.youtube.com/watch?v=HR5zpFs7fQg', link_type: 'video', verification_status: 'matched' },
    ],
  }
  const collected = collectEntryLinks(entry)
  const swapped = switchPrimaryLink(collected.primary, collected.additional, 'https://music.apple.com/us/song/2')
  assert.equal(swapped.primary.provider, 'apple_music')
  assert.deepEqual(swapped.additional.map((l) => l.provider), ['yandex_music', 'youtube'])

  // TrackFeed renders a non-clickable primary attribution label + clickable distinct additional platform links (NO duplicate primary <a>)
  const feedHtml = renderToStaticMarkup(createElement(TrackFeed, {
    date: '2026-12-16',
    tracks: [entry],
    userId: 'u1',
    isAdmin: false,
    editingId: null,
    removingId: null,
    onLike() {},
    onToggleEdit() {},
    onRemove() {},
    onOpenCover() {},
  }))
  assert.match(feedHtml, /class="entry-links-row" data-export-ignore="true"/)
  assert.match(feedHtml, /<span class="platform-origin-label is-yandex"[^>]*>Яндекс<\/span>/, 'primary provider shown as non-clickable attribution label')
  assert.equal((feedHtml.match(/href="https:\/\/music\.yandex\.ru\/track\/1"/g) ?? []).length, 1, 'primary URL appears ONLY on the main clickable title')
  assert.match(feedHtml, /href="https:\/\/music\.apple\.com\/us\/song\/2"/)
  assert.match(feedHtml, /href="https:\/\/www\.youtube\.com\/watch\?v=HR5zpFs7fQg"/)
  assert.doesNotMatch(feedHtml, /group-tracks-wrap/, 'user with one publication has no collapse wrapper or button')
  assert.doesNotMatch(feedHtml, /group-toggle-btn/, 'user with one publication has no expand/collapse button')

  // TrackAdder in edit mode exposes LinksManager for existing multi-platform entry
  const editAdderHtml = renderToStaticMarkup(createElement(TrackAdder, {
    day: '2026-12-16',
    signedIn: true,
    isAdmin: false,
    profile: { nickname: 'Alex' },
    replaceId: entry.id,
    replaceEntry: entry,
    onNeedAuth() {},
    onProfile() {},
    onPublished() {},
  }))
  assert.match(editAdderHtml, /Ссылки на платформы \(3\)/)
  assert.match(editAdderHtml, /Apple Music/)
  assert.match(editAdderHtml, /YouTube/)
})

test('Section 18 regressions: PNG like counts & dynamic width, normalized URL deduplication, persistent add dropdown, web-only collapsible groups, and unchanged web card widths', () => {
  // 18.2: Like count normalization & Canvas 2D draw verification (0 & 1 omitted, >1 rendered)
  assert.equal(normalizeExportLikeCount(0), null)
  assert.equal(normalizeExportLikeCount(1), null)
  assert.equal(normalizeExportLikeCount('0'), null)
  assert.equal(normalizeExportLikeCount('1'), null)
  assert.equal(normalizeExportLikeCount(2), 2)
  assert.equal(normalizeExportLikeCount(3), 3)
  assert.equal(normalizeExportLikeCount(10), 10)
  assert.equal(normalizeExportLikeCount(100), 100)
  assert.equal(normalizeExportLikeCount('7'), 7)

  const likeEntries = [0, 1, 2, 3, 10, 100, '7'].map((likes, idx) => ({
    id: `l-${idx}`,
    kind: 'track',
    sort_order: idx + 1,
    user_id: 'u1',
    nickname: 'Alex',
    title: `Песня ${idx + 1}`,
    artist: 'Артист',
    external_url: `https://music.yandex.ru/track/${idx + 1}`,
    cover_url: null,
    source: 'yandex_music',
    like_count: likes,
    liked: idx > 0,
  }))
  const [likeGroup] = groupTracksByAuthor(likeEntries)
  const likePlan = layoutUserGroupExport({
    date: '2026-12-16',
    dayTitle: 'Лайки',
    group: likeGroup,
    accentColor: '#c4506f',
    mode: 'dark',
  })
  assert.deepEqual(
    likePlan.items.map((it) => it.likeCount),
    [null, null, 2, 3, 10, 100, 7],
    '0 and 1 omitted; 2, 3, 10, 100 and string 7 preserved',
  )

  const drawnTexts = []
  const noop = () => {}
  const mockGrad = { addColorStop: noop }
  const mockCtx = {
    save: noop, restore: noop, beginPath: noop, closePath: noop, rect: noop, roundRect: noop,
    clip: noop, fill: noop, stroke: noop, fillRect: noop, moveTo: noop, lineTo: noop,
    bezierCurveTo: noop, quadraticCurveTo: noop, arc: noop, drawImage: noop,
    createLinearGradient: () => mockGrad,
    createRadialGradient: () => mockGrad,
    fillText(text) { drawnTexts.push(String(text)) },
    measureText: (s) => ({ width: s.length * 7 }),
  }
  drawUserGroupLayoutToContext(mockCtx, likePlan, likePlan.items.map(() => null))
  for (const expected of ['2', '3', '10', '100', '7']) {
    assert.ok(drawnTexts.includes(expected), `Canvas 2D fillText drew static like count "${expected}"`)
  }
  assert.ok(!drawnTexts.includes('0'), 'Canvas 2D never draws 0 likes')
  assert.ok(!drawnTexts.includes('1'), 'Canvas 2D never draws 1 like')

  // 18.3: Normalized URL deduplication removes identical destinations while preserving distinct URLs on the same provider
  assert.equal(
    normalizeDestinationUrl({ provider: 'yandex_music', url: 'https://music.yandex.ru/album/4980338/track/36000334?utm_source=web' }).canonicalKey,
    normalizeDestinationUrl({ provider: 'yandex_music', url: 'https://music.yandex.com/track/36000334/' }).canonicalKey,
  )
  assert.equal(
    areSameDestinationUrl(
      { provider: 'youtube', url: 'https://youtu.be/HR5zpFs7fQg?si=abc' },
      { provider: 'youtube', url: 'https://www.youtube.com/watch?v=HR5zpFs7fQg&t=12' },
    ),
    true,
  )
  assert.equal(
    areSameDestinationUrl(
      { provider: 'youtube', url: 'https://www.youtube.com/watch?v=HR5zpFs7fQg' },
      { provider: 'youtube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
    ),
    false,
    'distinct YouTube videos on the same provider are NEVER treated as identical',
  )

  const multiUrlEntry = {
    id: 'multi-1',
    kind: 'track',
    user_id: 'u1',
    nickname: 'Alex',
    title: 'Судно',
    artist: 'Молчат Дома',
    source: 'yandex_music',
    external_url: 'https://music.yandex.ru/album/4980338/track/36000334',
    primary_external_id: '36000334',
    link_type: 'track',
    cover_url: null,
    like_count: 2,
    liked: false,
    additional_links: [
      // Identical normalized destination to primary -> excluded
      { provider: 'yandex_music', external_id: '36000334', url: 'https://music.yandex.ru/track/36000334/?from=share', link_type: 'track', verification_status: 'verified' },
      // Duplicate pair of the same YouTube video -> deduplicated to one
      { provider: 'youtube', external_id: 'HR5zpFs7fQg', url: 'https://www.youtube.com/watch?v=HR5zpFs7fQg', link_type: 'video', verification_status: 'verified' },
      { provider: 'youtube', external_id: 'HR5zpFs7fQg', url: 'https://youtu.be/HR5zpFs7fQg?si=xyz', link_type: 'video', verification_status: 'matched' },
      // Second genuinely DIFFERENT YouTube video (e.g. live version) -> PRESERVED!
      { provider: 'youtube', external_id: 'dQw4w9WgXcQ', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', link_type: 'video', verification_status: 'unverified' },
      // Distinct Apple Music destination -> PRESERVED!
      { provider: 'apple_music', external_id: '1440857999', url: 'https://music.apple.com/us/song/1440857999', link_type: 'track', verification_status: 'matched' },
    ],
  }
  const deduped = collectEntryLinks(multiUrlEntry)
  assert.deepEqual(
    deduped.additional.map((l) => l.url),
    [
      'https://www.youtube.com/watch?v=HR5zpFs7fQg',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://music.apple.com/us/song/1440857999',
    ],
    'removes identical URLs while preserving distinct destinations even on the same provider',
  )
  assert.equal(deduplicateAdditionalLinks(deduped.primary, multiUrlEntry.additional_links).length, 3)

  // 18.4: DayDialog keeps Add Track / Album collapsible open after publishing tracks & albums
  const dayDialogSrc = readFileSync(new URL('../src/ui/DayDialog.tsx', import.meta.url), 'utf8')
  const publishBlock = dayDialogSrc.match(/onPublished=\{\(\{ id, kind \}\) => \{[\s\S]*?\}\}/)?.[0] ?? ''
  assert.ok(publishBlock.includes('reloadTracks()'))
  assert.ok(!publishBlock.includes('setAdderOpen(false)'), 'DayDialog keeps Add Track/Album dropdown open after publish')

  // 18.5: Web-only collapsible user publication lists:
  // - 1 item: full list, no toggle button
  // - 2+ items (collapsed): exactly 1 complete publication visible, hidden entries unmounted inside closed Expandable (zero peeking),
  //   separate rounded-rectangle toggle button directly below; PNG always exports full list!
  assert.equal(formatShowAllPublications(2), 'Показать все 2 публикации')
  assert.equal(formatShowAllPublications(8), 'Показать все 8 публикаций')
  assert.equal(formatShowAllPublications(21), 'Показать все публикации (21)')

  const twoHtml = renderToStaticMarkup(createElement(TrackFeed, {
    date: '2026-12-16',
    tracks: likeEntries.slice(0, 2),
    userId: 'u1',
    isAdmin: false,
    editingId: null,
    removingId: null,
    onLike() {},
    onToggleEdit() {},
    onRemove() {},
    onOpenCover() {},
  }))
  assert.match(twoHtml, /class="group-tracks-wrap" data-collapsed="true"/)
  assert.match(twoHtml, /Песня 1/, 'first publication is completely visible when collapsed')
  assert.doesNotMatch(twoHtml, /Песня 2/, 'second publication never peeks through when collapsed')
  assert.doesNotMatch(twoHtml, /group-fade-overlay/, 'no broken overlay covering the next publication')
  assert.match(twoHtml, /class="expandable is-closed group-tracks-extra" aria-hidden="true"/)
  assert.match(twoHtml, /class="group-toggle-btn is-collapsed" data-export-ignore="true" aria-expanded="false"/)
  assert.match(twoHtml, />Показать все 2 публикации</)

  // Editing an entry inside a multi-item group forces expanded state so all publications & editor are visible
  const expandedHtml = renderToStaticMarkup(createElement(TrackFeed, {
    date: '2026-12-16',
    tracks: likeEntries.slice(0, 3),
    userId: 'u1',
    isAdmin: false,
    editingId: likeEntries[1].id,
    removingId: null,
    onLike() {},
    onToggleEdit() {},
    onRemove() {},
    onOpenCover() {},
  }))
  assert.match(expandedHtml, /class="group-tracks-wrap" data-collapsed="false"/)
  assert.match(expandedHtml, /Песня 1/)
  assert.match(expandedHtml, /Песня 2/)
  assert.match(expandedHtml, /Песня 3/)

  // Symmetric Expandable animation guard: never mixes React inline `style` with imperative `panel.style.height`
  const expandableSrc = readFileSync(new URL('../src/ui/Expandable.tsx', import.meta.url), 'utf8')
  assert.doesNotMatch(expandableSrc, /style=\{initialStyle\}/, 'Expandable avoids React style clobbering during collapse animation')

  // Full export layout still includes all 7 entries regardless of collapsed web state
  assert.equal(likePlan.items.length, 7)

  // 18.6: Dynamic PNG export width (compact for short content, wraps cleanly at max for long content; web card widths untouched!)
  const [shortGroup] = groupTracksByAuthor([{
    id: 'short-1',
    kind: 'track',
    sort_order: 1,
    user_id: 'u1',
    nickname: 'Alex',
    title: 'Судно',
    artist: 'Молчат Дома',
    external_url: 'https://music.yandex.ru/track/1',
    cover_url: null,
    source: 'yandex_music',
    like_count: 0,
    liked: false,
  }])
  const shortGroupPlan = layoutUserGroupExport({
    date: '2026-12-16',
    dayTitle: 'Зима',
    group: shortGroup,
    accentColor: '#4f98bf',
    mode: 'light',
  })
  assert.ok(
    shortGroupPlan.width >= MIN_USER_GROUP_EXPORT_WIDTH && shortGroupPlan.width < EXPORT_CARD_WIDTH - 120,
    `short publication list exports with compact dynamic width (${shortGroupPlan.width}px < ${EXPORT_CARD_WIDTH}px)`,
  )

  const shortDayPlan = layoutDayCardExport({
    date: '2026-12-16',
    title: 'Зима',
    description: 'Тёплые песни',
    icon: null,
    accentColor: '#4f98bf',
    mode: 'light',
  })
  assert.ok(
    shortDayPlan.width >= MIN_DAY_CARD_EXPORT_WIDTH && shortDayPlan.width < EXPORT_CARD_WIDTH - 100,
    `short day card exports with compact dynamic width (${shortDayPlan.width}px < ${EXPORT_CARD_WIDTH}px)`,
  )

  // Long title & long description reach EXPORT_CARD_WIDTH max and wrap naturally without overflow
  const longDayPlan = layoutDayCardExport({
    date: '2026-12-16',
    title: 'Очень длинный заголовок дня для зимнего музыкального календаря друзей',
    description: 'Длинное описание темы дня, которое должно естественно переноситься на несколько строк без обрезки и переполнения',
    icon: '❄️',
    accentColor: '#c4506f',
    mode: 'dark',
  })
  assert.equal(longDayPlan.width, EXPORT_CARD_WIDTH)
  assert.ok(longDayPlan.titleLines.length >= 2)
  assert.ok(longDayPlan.descriptionLines.length >= 2)

  // Web CSS widths remain unchanged (export-only isolation!) & symmetric expand/collapse styles verified
  const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8')
  assert.match(css, /\.tracks\s*\{\s*list-style:\s*none;\s*margin:\s*0;\s*padding:\s*0;\s*display:\s*grid;/, 'web .tracks grid layout preserved')
  assert.match(css, /\.track\s*\{[\s\S]*width:\s*100%;/, 'web .track card width preserved unchanged')
  assert.match(css, /\.expandable\.is-closed\s*\{[\s\S]*height:\s*0;/, 'closed Expandable enforces height: 0 in CSS without inline style conflicts')
  assert.match(css, /\.expandable-inner\s*\{[\s\S]*opacity var\(--dur-collapse\) var\(--ease-out\),[\s\S]*transform var\(--dur-collapse\) var\(--ease-out\)/, 'inner fade/motion matches height transition duration and easing symmetrically')
  assert.match(css, /\.group-toggle-btn\s*\{[\s\S]*border-radius:\s*var\(--r-md\);/, 'expand/collapse button uses rounded-rectangle proportions matching track cards')
})

test('Release-type propagation across TrackFeed and PNG export: singles render as singles, albums remain albums, EPs and unknown multi-track releases display accurately', () => {
  assert.equal(resolveEntryReleaseType({ kind: 'album' }), 'album')
  assert.equal(resolveEntryReleaseType({ kind: 'track' }), null)
  assert.equal(resolveEntryReleaseType({ kind: 'track', release_type: 'single' }), 'single')
  assert.equal(isAlbumEntry({ kind: 'track', release_type: 'single' }), false)
  assert.equal(isAlbumEntry({ kind: 'album', release_type: 'single' }), false)
  assert.equal(isAlbumEntry({ kind: 'album', release_type: 'album' }), true)
  assert.equal(isAlbumEntry({ kind: 'album' }), true)
  assert.equal(releaseBadgeLabel('single', 'track'), 'Сингл')
  assert.equal(releaseBadgeLabel('single', 'track', true), null)
  assert.equal(releaseBadgeLabel('album', 'album'), 'Альбом')
  assert.equal(releaseBadgeLabel('ep', 'album'), 'EP')
  assert.equal(releaseBadgeLabel('compilation', 'album'), 'Сборник')
  assert.equal(releaseBadgeLabel('unknown', 'album'), 'Релиз')
  assert.equal(releaseBadgeLabel('unknown', 'track'), null)

  const entries = [
    {
      id: 'single-1',
      kind: 'track',
      release_type: 'single',
      sort_order: 1,
      user_id: 'u1',
      nickname: 'Alex',
      title: 'Сигарета',
      artist: 'Ручной Рептилоид',
      external_url: 'https://music.yandex.ru/album/34120987/track/132456789',
      album_id: '34120987',
      track_count: 1,
      cover_url: null,
      source: 'yandex_music',
      like_count: 0,
      liked: false,
    },
    {
      id: 'ep-1',
      kind: 'album',
      release_type: 'ep',
      sort_order: 2,
      user_id: 'u1',
      nickname: 'Alex',
      title: 'Jar of Flies',
      artist: 'Alice in Chains',
      external_url: 'https://music.yandex.ru/album/555',
      album_id: '555',
      track_count: 7,
      cover_url: null,
      source: 'yandex_music',
      like_count: 0,
      liked: false,
    },
    {
      id: 'unknown-multi-1',
      kind: 'album',
      release_type: 'unknown',
      sort_order: 3,
      user_id: 'u1',
      nickname: 'Alex',
      title: 'Макси-сингл',
      artist: 'Артист',
      external_url: 'https://music.yandex.ru/album/556',
      album_id: '556',
      track_count: 3,
      cover_url: null,
      source: 'yandex_music',
      like_count: 0,
      liked: false,
    },
  ]

  // Pass editingId to force expanded rendering of all 3 items in TrackFeed
  const html = renderToStaticMarkup(createElement(TrackFeed, {
    date: '2026-12-16',
    tracks: entries,
    userId: 'u1',
    isAdmin: false,
    editingId: 'ep-1',
    removingId: null,
    onLike() {},
    onToggleEdit() {},
    onRemove() {},
    onOpenCover() {},
  }))
  assert.match(html, /<span class="entry-kind-badge is-single">Сингл<\/span>/, 'single renders subtle Сингл pill, not Альбом')
  assert.match(html, /<span class="entry-kind-badge">EP<\/span>/, 'EP renders EP pill')
  assert.match(html, /<span class="entry-kind-badge">Релиз<\/span>/, 'unknown multi-track release never gets false Альбом pill')
  assert.doesNotMatch(html, /<span class="entry-kind-badge">Альбом<\/span>/, 'none of single/EP/unknown rendered as Альбом')

  const [group] = groupTracksByAuthor(entries)
  const pngPlan = layoutUserGroupExport({
    date: '2026-12-16',
    dayTitle: 'Классификация',
    group,
    accentColor: '#4f98bf',
    mode: 'dark',
  })
  assert.equal(pngPlan.items[0].isAlbum, false, 'single exports as non-album single row in PNG')
  assert.equal(pngPlan.items[0].badgeText, null, 'single has no АЛЬБОМ badge in PNG')
  assert.equal(pngPlan.items[1].isAlbum, true)
  assert.equal(pngPlan.items[1].badgeText, 'EP')
  assert.equal(pngPlan.items[2].isAlbum, true)
  assert.equal(pngPlan.items[2].badgeText, 'РЕЛИЗ')
})

test('Redesigned icon-only right-aligned footer removes copyright/tagline, renders verified TikTok/Telegram/Email SVG links, and CSS enforces MD3 surface hierarchy & focus polish', () => {
  assert.deepEqual(
    FOOTER_SOCIAL_LINKS.map((l) => [l.id, l.href]),
    [
      ['tiktok', 'https://www.tiktok.com/@semyonhartov'],
      ['telegram', 'https://t.me/semyonhartov'],
      ['email', 'mailto:semyonhartov@gmail.com'],
    ],
  )

  const appHtml = renderToStaticMarkup(createElement(App))
  assert.match(appHtml, /<h1>Музыкальный календарь<\/h1>/, 'universal season-neutral heading rendered')
  assert.doesNotMatch(appHtml, /декабрьского/, 'hardcoded December phrasing removed')
  assert.doesNotMatch(appHtml, /intro-side|Сегодня ·/, 'Live today pill removed above calendar')
  assert.match(appHtml, /<footer class="app-footer">/)
  assert.doesNotMatch(appHtml, /TrackAdvent © 2026/, 'copyright text removed from footer')
  assert.doesNotMatch(appHtml, /Собери свой декабрь по одному треку за раз\./, 'footer tagline removed')
  assert.match(appHtml, /href="https:\/\/www\.tiktok\.com\/@semyonhartov"[^>]*aria-label="TikTok \(@semyonhartov\)"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/)
  assert.match(appHtml, /href="https:\/\/t\.me\/semyonhartov"[^>]*aria-label="Telegram \(@semyonhartov\)"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/)
  assert.match(appHtml, /href="mailto:semyonhartov@gmail\.com"[^>]*aria-label="Написать на почту semyonhartov@gmail\.com"/)
  const footerChunk = appHtml.match(/<footer class="app-footer">[\s\S]*?<\/footer>/)?.[0] ?? ''
  assert.equal((footerChunk.match(/<svg /g) ?? []).length, 3, 'renders 3 crisp vector SVG icons (no emoji substitutes)')
  assert.doesNotMatch(footerChunk, /mailto:[^>]*target="_blank"/, 'mailto link does not force blank tab')

  const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8')
  assert.match(css, /footer,\s*\.app-footer\s*\{[\s\S]*justify-content:\s*flex-end;/, 'footer aligns icons to the right')
  assert.match(css, /--md-surface-container-low:\s*#f4f9fc/, 'light mode has distinct MD3 tonal surface ramp')
  assert.match(css, /--md-surface-container-low:\s*#1d2e38/, 'dark mode has distinct MD3 tonal surface ramp')
  assert.match(css, /\.collapsible-trigger:focus-visible\s*\{[\s\S]*outline-offset:\s*-2px;/, 'collapsible trigger focus ring is inset and never clipped by overflow:hidden')
  assert.match(css, /\.footer-social-link:focus-visible/, 'footer social icon links define explicit focus-visible styling')
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/, 'reduced-motion CSS fallback present')
})

test('Phase 2: strict nickname validation, preferred music platform selection, email verification state, clickable authors, and Public vs Owner ProfileDialog', () => {
  // 1) Client nickname validator mirrors server rules strictly
  assert.deepEqual(validateNicknameClient('сте\u0308па_2026'), { ok: true, value: 'стёпа_2026' })
  assert.equal(validateNicknameClient('valid_user_24chars_ok').ok, true)
  for (const bad of ['ab', 'a'.repeat(25), 'with space', '<img src=x>', 'https://a.ru', 'www_site', '_lead', 'trail_', 'a__b', 'admin', 'TrackAdvent', 'модератор']) {
    assert.equal(validateNicknameClient(bad).ok, false, `rejects invalid nickname "${bad}"`)
  }
  assert.ok(RESERVED_NICKNAMES.has('trackadvent'))

  // 2) Preferred music platform automatic selection with safe fallback
  assert.deepEqual([...INTEGRATED_PREFERRED_PROVIDERS], ['yandex_music', 'apple_music', 'youtube', 'spotify', 'soundcloud'])
  const multiResult = {
    primary_provider: 'yandex_music',
    primary_external_id: '1',
    primary_url: 'https://music.yandex.ru/track/1',
    link_type: 'track',
    available_links: [
      { provider: 'yandex_music', external_id: '1', url: 'https://music.yandex.ru/track/1', link_type: 'track', verification_status: 'verified' },
      { provider: 'apple_music', external_id: '2', url: 'https://music.apple.com/ru/song/2', link_type: 'track', verification_status: 'matched' },
    ],
    additional_links: [
      { provider: 'apple_music', external_id: '2', url: 'https://music.apple.com/ru/song/2', link_type: 'track', verification_status: 'matched' },
    ],
  }
  const applePick = pickPreferredResultLinks(multiResult, 'apple_music')
  assert.equal(applePick.primary.provider, 'apple_music')
  assert.equal(applePick.additional[0].provider, 'yandex_music')
  const missingPrefPick = pickPreferredResultLinks(multiResult, 'spotify')
  assert.equal(missingPrefPick.primary.provider, 'yandex_music', 'falls back predictably when preferred provider unavailable')

  const outbound = resolveOutboundEntryLinks({
    kind: 'track',
    source: 'yandex_music',
    external_url: 'https://music.yandex.ru/track/1',
    primary_external_id: '1',
    link_type: 'track',
    additional_links: [{ provider: 'apple_music', external_id: '2', url: 'https://music.apple.com/ru/song/2', link_type: 'track', verification_status: 'matched' }],
  }, 'apple_music')
  assert.equal(outbound.primary.provider, 'apple_music')
  assert.equal(outbound.additional[0].provider, 'yandex_music')

  // 3) Email verification state & canonical redirect URL
  assert.equal(getEmailVerificationState({ email: 'a@b.ru' }).verified, false, 'presence of email alone is NEVER verified')
  assert.equal(getEmailVerificationState({ email: 'a@b.ru', email_confirmed_at: '2026-12-28T00:00:00Z', new_email: 'c@d.ru' }).verified, true)
  assert.equal(getEmailVerificationState({ email: 'a@b.ru', email_confirmed_at: '2026-12-28T00:00:00Z', new_email: 'c@d.ru' }).pendingNewEmail, 'c@d.ru')
  assert.equal(getAuthRedirectUrl({ hostname: 'hartov.ru', origin: 'https://hartov.ru', pathname: '/trackadvent/' }), 'https://hartov.ru/trackadvent/')
  assert.match(translateAuthCallbackError('otp_expired', 'Email link is invalid or has expired'), /устарела/i)

  // 4) TrackFeed renders clickable author button for real users & delegated users, plain text for deleted users
  const feedHtml = renderToStaticMarkup(createElement(TrackFeed, {
    date: '2026-12-16',
    tracks: [
      { id: 't1', kind: 'track', user_id: 'u1', nickname: 'stepa_fan', title: 'Track 1', artist: 'A', external_url: 'https://music.yandex.ru/track/1', cover_url: null, source: 'yandex_music', like_count: 0, liked: false },
      { id: 't2', kind: 'track', user_id: null, nickname: 'Удалённый пользователь', title: 'Track 2', artist: 'B', external_url: 'https://music.yandex.ru/track/2', cover_url: null, source: 'yandex_music', like_count: 0, liked: false },
    ],
    userId: null,
    isAdmin: false,
    editingId: null,
    removingId: null,
    onLike() {},
    onToggleEdit() {},
    onRemove() {},
    onOpenCover() {},
    onOpenProfile() {},
  }))
  assert.match(feedHtml, /class="author-link-btn"[^>]*aria-label="Открыть профиль stepa_fan">stepa_fan<\/button>/)
  assert.doesNotMatch(feedHtml, /aria-label="Открыть профиль Удалённый пользователь"/)

  // 5) ProfileDialog: visitor view shows ONLY nickname, stats, and publications by day (no account settings or email); owner view includes account management
  const sampleProfileData = {
    user_id: 'u1',
    nickname: 'stepa_fan',
    is_delegated: false,
    stats: { days_count: 2, total_publications: 2, tracks_count: 1, albums_count: 1, likes_received: 4 },
    entries: [
      {
        id: 'p1', day_date: '2026-12-16', day_theme_title: 'Зима', kind: 'album', release_type: 'ep',
        user_id: 'u1', nickname: 'stepa_fan', title: 'Вот это', artist: 'стёпа ч',
        external_url: 'https://music.apple.com/ru/album/6787903680', cover_url: null, source: 'apple_music',
        track_count: 6, like_count: 4, liked: false,
      },
      {
        id: 'p2', day_date: '2026-12-14', day_theme_title: 'Старт', kind: 'track', release_type: 'single',
        user_id: 'u1', nickname: 'stepa_fan', title: 'Танцевать', artist: 'стёпа ч',
        external_url: 'https://music.yandex.ru/track/1', cover_url: null, source: 'yandex_music',
        like_count: 0, liked: false,
      },
    ],
    has_more: false,
    next_offset: 2,
  }
  assert.equal(groupProfileEntriesByDay(sampleProfileData.entries).length, 2)

  const visitorHtml = renderToStaticMarkup(createElement(ProfileDialog, {
    target: { userId: 'u1' },
    viewerUserId: null,
    viewerAuthUser: null,
    viewerProfile: null,
    initialData: sampleProfileData,
    onClose() {},
    onNeedAuth() {},
    onProfileUpdated() {},
    async onAuthUserRefreshed() {},
    onSignedOut() {},
    onAccountDeleted() {},
    notify() {},
  }))
  assert.match(visitorHtml, /stepa_fan/)
  assert.match(visitorHtml, /Вот это/)
  assert.match(visitorHtml, /EP/)
  assert.doesNotMatch(visitorHtml, /Управление аккаунтом/, 'visitor never sees account settings')
  assert.doesNotMatch(visitorHtml, /Удалить аккаунт/, 'visitor never sees delete account control')
  assert.doesNotMatch(visitorHtml, /secret@example\.com/)

  const ownerHtml = renderToStaticMarkup(createElement(ProfileDialog, {
    target: { userId: 'u1', initialOpenSettings: true },
    viewerUserId: 'u1',
    viewerAuthUser: { id: 'u1', email: 'owner@example.com', email_confirmed_at: undefined, new_email: 'next@example.com' },
    viewerProfile: { nickname: 'stepa_fan', preferred_provider: 'apple_music' },
    initialData: sampleProfileData,
    onClose() {},
    onNeedAuth() {},
    onProfileUpdated() {},
    async onAuthUserRefreshed() {},
    onSignedOut() {},
    onAccountDeleted() {},
    notify() {},
  }))
  assert.match(ownerHtml, /Управление аккаунтом/)
  assert.match(ownerHtml, /owner@example\.com/)
  assert.match(ownerHtml, /Ожидает подтверждения/)
  assert.match(ownerHtml, /next@example\.com/)
  assert.match(ownerHtml, /Выйти из аккаунта/)
  assert.match(ownerHtml, /Удалить аккаунт/)
})

test('Follow-up fixes: collapsible profile publication groups, sticky-bottom footer flex shell, and 4-column horizontally scrollable mobile calendar', () => {
  // 1) Profile publication groups: 1 entry -> no button; 2 entries -> 1 visible + hidden tail; 4 entries -> 1 visible + hidden tail
  const multiDayProfile = {
    user_id: 'u1',
    nickname: 'stepa_fan',
    is_delegated: false,
    stats: { days_count: 3, total_publications: 7, tracks_count: 6, albums_count: 1, likes_received: 9 },
    entries: [
      { id: 'd16-1', day_date: '2026-12-16', day_theme_title: 'Главный релиз', kind: 'album', release_type: 'ep', user_id: 'u1', nickname: 'stepa_fan', title: 'Вот это', artist: 'стёпа ч', external_url: 'https://music.apple.com/ru/album/6787903680', cover_url: null, source: 'apple_music', track_count: 6, like_count: 4, liked: false },
      { id: 'd16-2', day_date: '2026-12-16', day_theme_title: 'Главный релиз', kind: 'track', release_type: 'single', user_id: 'u1', nickname: 'stepa_fan', title: 'Скрытый трек дня 16 №2', artist: 'стёпа ч', external_url: 'https://music.yandex.ru/track/102', cover_url: null, source: 'yandex_music', like_count: 1, liked: false },
      { id: 'd16-3', day_date: '2026-12-16', day_theme_title: 'Главный релиз', kind: 'track', release_type: null, user_id: 'u1', nickname: 'stepa_fan', title: 'Скрытый трек дня 16 №3', artist: 'стёпа ч', external_url: 'https://music.yandex.ru/track/103', cover_url: null, source: 'yandex_music', like_count: 0, liked: false },
      { id: 'd16-4', day_date: '2026-12-16', day_theme_title: 'Главный релиз', kind: 'track', release_type: null, user_id: 'u1', nickname: 'stepa_fan', title: 'Скрытый трек дня 16 №4', artist: 'стёпа ч', external_url: 'https://music.yandex.ru/track/104', cover_url: null, source: 'yandex_music', like_count: 0, liked: false },
      { id: 'd15-1', day_date: '2026-12-15', day_theme_title: 'Два трека', kind: 'track', release_type: 'single', user_id: 'u1', nickname: 'stepa_fan', title: 'Первый трек дня 15', artist: 'Артист', external_url: 'https://music.yandex.ru/track/201', cover_url: null, source: 'yandex_music', like_count: 2, liked: false },
      { id: 'd15-2', day_date: '2026-12-15', day_theme_title: 'Два трека', kind: 'track', release_type: null, user_id: 'u1', nickname: 'stepa_fan', title: 'Скрытый второй трек дня 15', artist: 'Артист', external_url: 'https://music.yandex.ru/track/202', cover_url: null, source: 'yandex_music', like_count: 1, liked: false },
      { id: 'd14-1', day_date: '2026-12-14', day_theme_title: 'Один трек', kind: 'track', release_type: 'single', user_id: 'u1', nickname: 'stepa_fan', title: 'Единственный трек дня 14', artist: 'Кино', external_url: 'https://music.yandex.ru/track/301', cover_url: null, source: 'yandex_music', like_count: 1, liked: false },
    ],
    has_more: true,
    next_offset: 7,
  }

  for (const asOwner of [false, true]) {
    const html = renderToStaticMarkup(createElement(ProfileDialog, {
      target: { userId: 'u1' },
      viewerUserId: asOwner ? 'u1' : null,
      viewerAuthUser: asOwner ? { id: 'u1', email: 'owner@example.com', email_confirmed_at: '2026-12-28T00:00:00Z' } : null,
      viewerProfile: asOwner ? { nickname: 'stepa_fan', preferred_provider: null } : null,
      initialData: multiDayProfile,
      onClose() {},
      onNeedAuth() {},
      onProfileUpdated() {},
      async onAuthUserRefreshed() {},
      onSignedOut() {},
      onAccountDeleted() {},
      notify() {},
    }))

    // Date headings & stats stay visible while multi-entry days are collapsed by default
    assert.match(html, /Главный релиз/)
    assert.match(html, /Два трека/)
    assert.match(html, /Один трек/)
    assert.match(html, /Вот это/)
    assert.match(html, /Первый трек дня 15/)
    assert.match(html, /Единственный трек дня 14/)
    assert.doesNotMatch(html, /Скрытый трек дня 16 №2/, 'hidden publications are unmounted when collapsed')
    assert.doesNotMatch(html, /Скрытый трек дня 16 №3/)
    assert.doesNotMatch(html, /Скрытый трек дня 16 №4/)
    assert.doesNotMatch(html, /Скрытый второй трек дня 15/)

    // Exact 2 collapse toggle buttons (for 4-entry day and 2-entry day; 0 for 1-entry day; pagination uses .profile-load-more-btn)
    assert.equal((html.match(/class="group-toggle-btn is-collapsed"/g) ?? []).length, 2)
    assert.match(html, />Показать все 4 публикации</)
    assert.match(html, />Показать все 2 публикации</)
    assert.match(html, /class="btn profile-load-more-btn"/)

    const day14Chunk = html.match(/data-day-date="2026-12-14"[\s\S]*?<\/section>/)?.[0] ?? ''
    assert.doesNotMatch(day14Chunk, /group-toggle-btn/, 'single-publication day renders no expand/collapse button')
    assert.doesNotMatch(day14Chunk, /group-tracks-wrap/, 'single-publication day renders plain tracks list')
  }

  // 2) Vertical flex layout for sticky-bottom footer (no fixed positioning or margin-top override)
  const appHtml = renderToStaticMarkup(createElement(App))
  assert.match(appHtml, /<header class="topbar">[\s\S]*?<div class="app-content">[\s\S]*?<section class="calendar card"[\s\S]*?<\/div><footer class="app-footer">/)

  const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8')
  assert.match(css, /#root\s*\{[\s\S]*min-height:\s*100dvh;[\s\S]*display:\s*flex;[\s\S]*flex-direction:\s*column;/)
  assert.match(css, /\.app-content\s*\{[\s\S]*flex:\s*1 0 auto;/)
  assert.match(css, /footer,\s*\.app-footer\s*\{[\s\S]*margin:\s*auto auto 0;/)
  assert.doesNotMatch(css, /\.app\s*>\s*\.calendar\s*\+\s*\.app-footer/, 'no fixed top-margin rule overriding margin-top:auto on footer')
  const footerRule = css.match(/footer,\s*\.app-footer\s*\{[^}]*\}/)?.[0] ?? ''
  assert.doesNotMatch(footerRule, /position:\s*(fixed|absolute)/, 'footer stays in normal document flow')

  // 3) Restored 4-column horizontally scrollable mobile calendar + unchanged 7-column desktop calendar
  const mobileBlock = css.slice(css.indexOf('@media (max-width: 700px)'), css.indexOf('@media (max-width: 380px)'))
  assert.match(mobileBlock, /\.calendar-scroll\s*\{[\s\S]*overflow-x:\s*auto;[\s\S]*overscroll-behavior-x:\s*contain;/)
  assert.match(mobileBlock, /--cal-cols-visible:\s*4;/)
  assert.match(mobileBlock, /grid-template-columns:\s*repeat\(7,\s*calc\(\(100%\s*-\s*3\s*\*\s*var\(--cal-gap\)\)\s*\/\s*var\(--cal-cols-visible\)\)\);/)
  assert.match(mobileBlock, /\.calendar-mobile-bar\s*\{[\s\S]*display:\s*flex;/)
  const mobileFooterRule = mobileBlock.match(/footer,\s*\.app-footer\s*\{[^}]*\}/)?.[0] ?? ''
  assert.doesNotMatch(mobileFooterRule, /margin-top:\s*\d+px/, 'mobile footer keeps margin-top:auto instead of fixed margin-top')
})

test('Completed-month PNG export has zero outer rounding, excludes buttons/legends, renders hartov.ru/trackadvent in display font and user nickname', () => {
  const plan = layoutMonthCalendarExport({
    month: new Date(2026, 11, 1),
    mode: 'dark',
    nickname: 'test_hartov',
    days: {
      '2026-12-01': {
        day_date: '2026-12-01',
        theme_title: '«Старт»',
        theme_description: 'Описание.',
        special_icon: '🎄',
        accent_color: '#c4506f',
        user_cover_url: 'https://avatars.yandex.net/get-music-content/1/400x400',
      },
      '2026-12-31': {
        day_date: '2026-12-31',
        theme_title: '«Финал»',
        theme_description: null,
        special_icon: null,
        accent_color: null,
        user_cover_url: null,
      },
    },
  })

  assert.equal(plan.width, MONTH_EXPORT_WIDTH)
  assert.equal(plan.outerRadius, 0, 'outer PNG has zero corner rounding so JPG/WEBP conversion leaves no white corners')
  assert.equal(plan.monthTitle, 'Декабрь')
  assert.equal(plan.yearText, '2026')
  assert.equal(plan.cells.length, 31)
  assert.equal(plan.cells[0].mark, '🎄')
  assert.equal(plan.cells[0].isCustomIcon, true)
  assert.equal(plan.cells[30].mark, '31')
  assert.equal(plan.brandText, 'hartov.ru/trackadvent')
  assert.match(plan.brandFont, /Unbounded/, 'brand URL uses display heading font Unbounded')
  assert.equal(plan.nickname, 'test_hartov')

  const drawnCalls = []
  const rectOps = []
  const noop = () => {}
  const mockGrad = { addColorStop: noop }
  const mockCtx = {
    font: '',
    save: noop, restore: noop, beginPath: noop, closePath: noop, rect: noop,
    roundRect(x, y, w, h, r) { rectOps.push({ op: 'roundRect', x, y, w, h, r }) },
    strokeRect(x, y, w, h) { rectOps.push({ op: 'strokeRect', x, y, w, h }) },
    fillRect(x, y, w, h) { rectOps.push({ op: 'fillRect', x, y, w, h }) },
    clip: noop, fill: noop, stroke: noop, moveTo: noop, lineTo: noop, drawImage: noop,
    createLinearGradient: () => mockGrad,
    createRadialGradient: () => mockGrad,
    fillText(text, x, y) { drawnCalls.push({ text: String(text), x, y, font: this.font }) },
    measureText: (s) => ({ width: s.length * 7 }),
  }

  drawMonthCalendarLayoutToContext(mockCtx, plan, {})

  assert.ok(
    rectOps.some((r) => r.op === 'fillRect' && r.x === 0 && r.y === 0 && r.w === plan.width && r.h === plan.height),
    'outer background fills full rectangular canvas edge-to-edge',
  )
  assert.ok(
    !rectOps.some((r) => r.op === 'roundRect' && r.w === plan.width && r.h === plan.height),
    'outer canvas is never clipped with roundRect',
  )

  const texts = drawnCalls.map((c) => c.text)
  assert.ok(texts.includes('Декабрь'))
  assert.ok(texts.includes('2026'))
  assert.ok(texts.includes('test_hartov'), 'bottom-left user nickname drawn')
  const brandCall = drawnCalls.find((c) => c.text === 'hartov.ru/trackadvent')
  assert.ok(brandCall, 'bottom-right hartov.ru/trackadvent drawn')
  assert.match(brandCall.font, /Unbounded/, 'brand text drawn with Unbounded display font')
  for (const forbidden of ['Сегодня', 'Скоро', 'Все даты по Москве (UTC+3)', 'Скачать']) {
    assert.ok(!texts.includes(forbidden), `exported calendar omits "${forbidden}"`)
  }
})

test('Day card icon buttons replace squeezing text labels and CSS fixes mobile draft & track wrapping', () => {
  const adderHtml = renderToStaticMarkup(createElement(TrackAdder, {
    day: '2027-01-02',
    signedIn: true,
    isAdmin: false,
    profile: { nickname: 'test_hartov' },
    embedded: true,
    onNeedAuth() {},
    onProfile() {},
    onPublished() {},
  }))
  assert.match(adderHtml, /class="icon-btn primary search-submit-btn"[^>]*aria-label="Найти"/)
  assert.doesNotMatch(adderHtml, />Найти<\/button>/, 'search button replaced with compact icon button')

  const adminHtml = renderToStaticMarkup(createElement(AdminThemes, {
    initialMonth: new Date(2027, 0, 1),
    today: '2027-01-02',
    startDate: '2026-12-01',
    onClose() {},
    onChanged() {},
    notify() {},
  }))
  assert.match(adminHtml, /class="admin-month-bar"/)
  assert.match(adminHtml, /Обновить месяц/)
  assert.match(adminHtml, /январь 2027/)

  const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8')
  assert.match(css, /\.preview\s*\{[\s\S]*display:\s*grid;[\s\S]*grid-template-columns:\s*auto minmax\(0,\s*1fr\) auto;/, 'draft preview uses stable 3-column CSS grid')
  assert.match(css, /\.preview-badges \.chip\s*\{[\s\S]*white-space:\s*nowrap;/, 'preview metadata chips stay single-line')
  assert.match(css, /\.track > \.entry-links-row\s*\{[\s\S]*grid-column:\s*2 \/ -1;/, 'platform pills span under track actions')
  assert.match(css, /\.pick-text strong\s*\{[\s\S]*overflow-wrap:\s*break-word;/, 'track titles wrap at word boundaries instead of arbitrary mid-word breaks')
})

test('TrackAdvent theme pool SQL file lives in sql/ (no supabase/ dir) and formats 55+ themes with guillemets and trailing periods', () => {
  const repoRoot = new URL('../../../..', import.meta.url)
  assert.equal(existsSync(new URL('./supabase', repoRoot)), false, 'no supabase/ directory in public repo')

  const sqlPath = new URL('./sql/202701020001_trackadvent_themes_pool.sql', repoRoot)
  assert.equal(existsSync(sqlPath), true, 'theme pool SQL file exists in sql/')
  const sql = readFileSync(sqlPath, 'utf8')
  assert.match(sql, /add column if not exists is_manual boolean not null default false/i, 'SQL adds explicit daily_days.is_manual column')
  assert.match(sql, /is_manual\s*=\s*true/i, 'admin_save_day marks manually saved days as is_manual = true')
  assert.match(sql, /is_manual\s*=\s*false/i, 'admin_fill_dates marks auto-generated days as is_manual = false')

  const seedSection = sql.match(/with seed_themes\(title,\s*description\) as \(\s*values([\s\S]*?)\),\s*updated_existing/i)?.[1] ?? ''
  const tuples = [...seedSection.matchAll(/\(\s*'([^']+)'\s*,\s*'([^']+)'\s*\)/g)]
  assert.ok(tuples.length >= 55, `contains at least 55 themes for 1.5-2 months (got ${tuples.length})`)

  const seen = new Set()
  for (const [, title, description] of tuples) {
    assert.match(title, /^«[^«»]+»$/, `theme title wrapped strictly in «...»: ${title}`)
    assert.ok(title.length <= 120, `theme title fits DB 120-char limit: ${title}`)
    assert.match(description, /\.$/, `theme description ends with a period: ${description}`)
    assert.doesNotMatch(description, /\.\.$/, `theme description has no double period: ${description}`)
    assert.ok(description.length <= 500, `theme description fits DB 500-char limit: ${title}`)
    const norm = title.toLowerCase()
    assert.equal(seen.has(norm), false, `duplicate theme title detected: ${title}`)
    seen.add(norm)
  }
})
