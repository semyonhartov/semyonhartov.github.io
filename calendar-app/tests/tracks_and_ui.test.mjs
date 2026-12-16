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
      export { isExportIgnored } from './src/lib/sharePng.ts'
      export { DayShareCard } from './src/ui/DayShareCard.tsx'
      export { TrackFeed } from './src/ui/TrackFeed.tsx'
      export { Collapsible } from './src/ui/Collapsible.tsx'
      export { TrackAdder } from './src/ui/TrackAdder.tsx'
      export { CoverLightbox } from './src/ui/CoverLightbox.tsx'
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
  DayShareCard,
  TrackFeed,
  Collapsible,
  TrackAdder,
  CoverLightbox,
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
  assert.deepEqual(groups[0].entries.map((e) => e.id), ['t2', 't1'], 'respects persisted sort_order inside Alex group while keeping Alex group first')
  assert.equal(groups[0].nickname, 'Alex')
  assert.equal(groups[0].isDelegated, false)

  assert.deepEqual(groups[1].entries.map((e) => e.id), ['t4'])
  assert.equal(groups[1].nickname, 'Maria')
  assert.equal(groups[1].isDelegated, false)

  assert.deepEqual(groups[2].entries.map((e) => e.id), ['t-other-alex'])
  assert.equal(groups[2].userId, 'u-alex-2')

  assert.deepEqual(groups[3].entries.map((e) => e.id), ['t-del-2', 't-del-1'], 'delegated group also respects sort_order')
  assert.equal(groups[3].nickname, 'Maria')
  assert.equal(groups[3].isDelegated, true)
  assert.equal(groups[3].submittedByNickname, 'root')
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
  assert.equal(highResCoverUrl('https://i.ytimg.com/vi/abc/hqdefault.jpg'), 'https://i.ytimg.com/vi/abc/hqdefault.jpg')
  assert.equal(formatTrackCount(1), '1 трек')
  assert.equal(formatTrackCount(3), '3 трека')
  assert.equal(formatTrackCount(9), '9 треков')
  assert.equal(formatTrackCount(12), '12 треков')
  assert.equal(formatTrackCount(21), '21 трек')
  assert.equal(formatReleaseDate('2018'), '2018')
  assert.match(formatReleaseDate('2018-09-07'), /2018/)
})

test('DayShareCard places subtle SVG icon download button in bottom-right corner with data-export-ignore and zero button text', () => {
  const html = renderToStaticMarkup(createElement(DayShareCard, {
    date: '2026-12-14',
    title: 'С первых секунд — моё',
    description: 'Трек, который зацепил с первого такта',
    icon: '🎄',
    accentColor: '#c4506f',
    mode: 'dark',
    onNotify() {},
  }))
  assert.match(html, /data-share-card="true"/)
  assert.match(html, /14 декабря 2026/)
  assert.match(html, /С первых секунд — моё/)
  assert.match(html, /Трек, который зацепил с первого такта/)
  assert.match(html, /🎄/)
  assert.match(html, /class="day-share-corner" data-export-ignore="true"/)
  assert.match(html, /aria-label="Скачать карточку дня в PNG"/)
  assert.doesNotMatch(html, />Скачать карточку PNG</, 'text label removed in favor of subtle icon button')
  const btnMatch = html.match(/<button[^>]*share-corner-btn[^>]*>([\s\S]*?)<\/button>/)
  assert.ok(btnMatch)
  assert.match(btnMatch[1], /^<svg[\s\S]*<\/svg>$/, 'corner button contains only an SVG icon')
})

test('TrackFeed uses SVG icon buttons (edit, delete, group PNG download, reorder), removes functional emojis, links titles, and protects delegated entries', () => {
  const sample = [
    {
      id: 'tr-1',
      kind: 'track',
      sort_order: 1,
      user_id: 'u1',
      nickname: 'Alex',
      title: 'Судно',
      artist: 'Молчат Дома',
      external_url: 'https://music.yandex.ru/album/4980338/track/36000334',
      cover_url: 'https://avatars.yandex.net/get-music-content/1/400x400',
      source: 'yandex_music',
      like_count: 3,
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
    {
      id: 'del-1',
      kind: 'track',
      sort_order: 1,
      user_id: 'u-admin',
      nickname: '@tiktok_fan',
      is_delegated: true,
      requested_by_nickname: '@tiktok_fan',
      submitted_by_nickname: 'root',
      title: 'Заявка дня',
      artist: 'Кино',
      external_url: 'https://music.yandex.ru/track/555',
      cover_url: null,
      source: 'yandex_music',
      like_count: 1,
      liked: false,
    },
  ]

  const htmlAsUser = renderToStaticMarkup(createElement(TrackFeed, {
    date: '2026-12-14',
    dayTitle: 'С первых секунд — моё',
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

  // Author "Alex" appears once as a group heading
  assert.equal((htmlAsUser.match(/>Alex</g) ?? []).length, 1)
  // Edit & Delete text labels are replaced with SVG icon buttons carrying accessible labels and tooltips
  assert.doesNotMatch(htmlAsUser, />Изменить</)
  assert.doesNotMatch(htmlAsUser, />Удалить</)
  assert.doesNotMatch(htmlAsUser, />Открыть[^<]*</)
  assert.match(htmlAsUser, /aria-label="Изменить трек"/)
  assert.match(htmlAsUser, /aria-label="Удалить трек"/)
  assert.match(htmlAsUser, /aria-label="Изменить альбом"/)
  assert.match(htmlAsUser, /aria-label="Удалить альбом"/)
  // Group PNG download & reorder icon controls exist for Alex's 2-item group
  assert.match(htmlAsUser, /aria-label="Скачать подборку Alex в PNG"/)
  assert.match(htmlAsUser, /aria-label="Скачать подборку @tiktok_fan в PNG"/)
  assert.match(htmlAsUser, /aria-label="Изменить порядок треков \(Alex\)"/)
  assert.doesNotMatch(htmlAsUser, /aria-label="Изменить порядок треков \(@tiktok_fan\)"/, 'non-admin cannot reorder 1-item or delegated group')
  // Functional emojis replaced with vector SVGs
  for (const glyph of ['♥', '♡', '♫', '💿', '✦', '⤢', '↗']) {
    assert.ok(!htmlAsUser.includes(glyph), `functional glyph ${glyph} replaced by SVG`)
  }

  // Non-admin cannot manage delegated items even if userId matches submitter
  const htmlSpoofCheck = renderToStaticMarkup(createElement(TrackFeed, {
    date: '2026-12-14',
    tracks: [sample[2]],
    userId: 'u-admin',
    isAdmin: false,
    editingId: null,
    removingId: null,
    onLike() {},
    onToggleEdit() {},
    onRemove() {},
    onOpenCover() {},
    async onSaveOrder() {},
  }))
  assert.doesNotMatch(htmlSpoofCheck, /aria-label="Изменить трек"/)
  assert.doesNotMatch(htmlSpoofCheck, /aria-label="Удалить трек"/)
})

test('Collapsible, TrackAdder, CoverLightbox, and Cyrillic font + mobile responsive CSS invariants', () => {
  const colHtml = renderToStaticMarkup(createElement(Collapsible, { title: 'Добавить трек или альбом' }, createElement('div', null, 'Inner')))
  assert.match(colHtml, /aria-expanded="false"/)
  assert.match(colHtml, /aria-hidden="true"/)

  const adderUserHtml = renderToStaticMarkup(createElement(TrackAdder, {
    day: '2026-12-14',
    signedIn: true,
    isAdmin: false,
    profile: { nickname: 'alice' },
    onNeedAuth() {},
    onProfile() {},
    onPublished() {},
  }))
  assert.doesNotMatch(adderUserHtml, /Вы вошли как/)
  assert.doesNotMatch(adderUserHtml, /Опубликовать от имени другого пользователя/)

  const lbHtml = renderToStaticMarkup(createElement(CoverLightbox, {
    url: 'https://avatars.yandex.net/get-music-content/113160/abc/400x400',
    title: 'Этажи',
    artist: 'Молчат Дома',
    onClose() {},
  }))
  assert.match(lbHtml, /1000x1000/)
  assert.match(lbHtml, /<svg/)

  const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(indexHtml, /family=Onest/)
  assert.match(indexHtml, /family=Unbounded/)

  const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8')
  assert.match(css, /--font-display:\s*'Unbounded'/)
  assert.match(css, /--font-body:\s*'Onest'/)
  assert.match(css, /@media \(max-width: 900px\)/)
  assert.match(css, /@media \(max-width: 700px\)/)
  assert.match(css, /@media \(max-width: 560px\)/)
  assert.match(css, /@media \(max-width: 380px\)/)
  const titleBlock = css.match(/\.entry-title-text\s*\{[^}]*\}/)?.[0] ?? ''
  assert.match(titleBlock, /white-space:\s*normal/, 'track titles wrap naturally instead of clipping with nowrap')
})
