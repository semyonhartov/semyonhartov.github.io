import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const bundlePath = new URL('../node_modules/.cache-ui-suite.mjs', import.meta.url).pathname
await build({
  stdin: {
    contents: `
      export { groupTracksByAuthor, highResCoverUrl, formatTrackCount, formatReleaseDate } from './src/lib/tracks.ts'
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
  DayShareCard,
  TrackFeed,
  Collapsible,
  TrackAdder,
  CoverLightbox,
} = await import(bundlePath)

test('groupTracksByAuthor groups by stable user_id, preserves chronology, and isolates identical nicknames & delegated entries', () => {
  const entries = [
    { id: 't1', user_id: 'u-alex-1', nickname: 'Alex', title: 'Track 1', artist: 'A1', external_url: 'https://music.yandex.ru/track/1', cover_url: null, source: 'yandex_music', like_count: 0, liked: false },
    { id: 't4', user_id: 'u-maria', nickname: 'Maria', title: 'Track 4', artist: 'M1', external_url: 'https://music.yandex.ru/track/4', cover_url: null, source: 'yandex_music', like_count: 2, liked: true },
    { id: 't2', user_id: 'u-alex-1', nickname: 'Alex', title: 'Track 2', artist: 'A2', external_url: 'https://music.yandex.ru/track/2', cover_url: null, source: 'yandex_music', like_count: 1, liked: false },
    // Different user_id with identical display nickname MUST NOT merge with u-alex-1
    { id: 't-other-alex', user_id: 'u-alex-2', nickname: 'Alex', title: 'Other Alex Song', artist: 'OA', external_url: 'https://music.yandex.ru/track/9', cover_url: null, source: 'yandex_music', like_count: 0, liked: false },
    // Admin-delegated submission for "Maria" MUST NOT merge with registered user u-maria
    { id: 't-del-1', user_id: 'u-admin', nickname: 'Maria', is_delegated: true, requested_by_nickname: 'Maria', submitted_by_nickname: 'root', title: 'TikTok Request 1', artist: 'TT', external_url: 'https://music.yandex.ru/track/77', cover_url: null, source: 'yandex_music', like_count: 0, liked: false },
    { id: 't-del-2', user_id: 'u-admin', nickname: 'Maria', is_delegated: true, requested_by_nickname: 'Maria', submitted_by_nickname: 'root', title: 'TikTok Request 2', artist: 'TT', external_url: 'https://music.yandex.ru/track/78', cover_url: null, source: 'yandex_music', like_count: 0, liked: false },
  ]

  const groups = groupTracksByAuthor(entries)
  assert.equal(groups.length, 4)
  assert.deepEqual(groups[0].entries.map((e) => e.id), ['t1', 't2'])
  assert.equal(groups[0].nickname, 'Alex')
  assert.equal(groups[0].isDelegated, false)

  assert.deepEqual(groups[1].entries.map((e) => e.id), ['t4'])
  assert.equal(groups[1].nickname, 'Maria')
  assert.equal(groups[1].isDelegated, false)

  assert.deepEqual(groups[2].entries.map((e) => e.id), ['t-other-alex'])
  assert.equal(groups[2].userId, 'u-alex-2')

  assert.deepEqual(groups[3].entries.map((e) => e.id), ['t-del-1', 't-del-2'])
  assert.equal(groups[3].nickname, 'Maria')
  assert.equal(groups[3].isDelegated, true)
  assert.equal(groups[3].submittedByNickname, 'root')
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

test('DayShareCard isolates date/title/description inside [data-share-card] with zero buttons inside the exported block', () => {
  const html = renderToStaticMarkup(createElement(DayShareCard, {
    date: '2026-12-14',
    title: 'С первых секунд — моё',
    description: 'Трек, который зацепил с первого такта',
    icon: '🎄',
    accentColor: '#c4506f',
    mode: 'dark',
    onNotify() {},
  }))
  const articleMatch = html.match(/<article[^>]*data-share-card="true"[^>]*>[\s\S]*?<\/article>/)
  assert.ok(articleMatch, 'shareable article block exists')
  const articleHtml = articleMatch[0]
  assert.match(articleHtml, /14 декабря 2026/)
  assert.match(articleHtml, /С первых секунд — моё/)
  assert.match(articleHtml, /Трек, который зацепил с первого такта/)
  assert.match(articleHtml, /🎄/)
  assert.doesNotMatch(articleHtml, /<button/, 'no buttons inside the exported shareable block')
  assert.match(html, /Скачать карточку PNG/, 'PNG export action exists outside the captured article')
})

test('TrackFeed groups tracks, removes per-item author & Open button, links titles, makes covers clickable, distinguishes albums, and marks delegated entries', () => {
  const sample = [
    {
      id: 'tr-1',
      kind: 'track',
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

  // Render as u-admin first, Wait: test as regular user 'u-admin'? Let's test as regular user 'u1' (non-admin)!
  const htmlAsUser = renderToStaticMarkup(createElement(TrackFeed, {
    tracks: sample,
    userId: 'u1',
    isAdmin: false,
    editingId: null,
    removingId: null,
    onLike() {},
    onToggleEdit() {},
    onRemove() {},
    onOpenCover() {},
  }))

  // Author "Alex" appears once as a group heading, NOT repeated on each item
  const alexMatches = htmlAsUser.match(/>Alex</g) ?? []
  assert.equal(alexMatches.length, 1, 'author nickname rendered once for their group')
  assert.doesNotMatch(htmlAsUser, />Открыть[^<]*</, '"Open" button text is removed')
  assert.match(htmlAsUser, /class="entry-title-link" href="https:\/\/music\.yandex\.ru\/album\/4980338\/track\/36000334"/)
  assert.match(htmlAsUser, /class="entry-title-link" href="https:\/\/music\.yandex\.ru\/album\/4980338"/)
  assert.match(htmlAsUser, /class="cover-btn"/)
  assert.match(htmlAsUser, /class="cover-btn is-album"/)
  assert.match(htmlAsUser, />Альбом</, 'album badge rendered')
  assert.match(htmlAsUser, /9 треков/, 'album track count rendered')
  assert.match(htmlAsUser, /по заявке/, 'delegated submission marker rendered')

  // Even if a non-admin user somehow had userId === 'u-admin' on a delegated item, non-admins cannot manage delegated items
  const htmlSpoofCheck = renderToStaticMarkup(createElement(TrackFeed, {
    tracks: [sample[2]],
    userId: 'u-admin',
    isAdmin: false,
    editingId: null,
    removingId: null,
    onLike() {},
    onToggleEdit() {},
    onRemove() {},
    onOpenCover() {},
  }))
  assert.doesNotMatch(htmlSpoofCheck, /Изменить/)
  assert.doesNotMatch(htmlSpoofCheck, /Удалить/)
})

test('Collapsible is collapsed by default; TrackAdder removes "logged in as" text and gates delegation UI to admins; CoverLightbox upgrades resolution', () => {
  const colHtml = renderToStaticMarkup(createElement(Collapsible, { title: 'Добавить трек или альбом', icon: '♫' }, createElement('div', null, 'Inner')))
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
  assert.doesNotMatch(adderUserHtml, /Вы вошли как/, 'redundant "You are logged in as..." text removed')
  assert.doesNotMatch(adderUserHtml, /Опубликовать от имени другого пользователя/, 'regular user does not see delegation control')

  const adderAdminHtml = renderToStaticMarkup(createElement(TrackAdder, {
    day: '2026-12-14',
    signedIn: true,
    isAdmin: true,
    profile: { nickname: 'root' },
    onNeedAuth() {},
    onProfile() {},
    onPublished() {},
  }))
  assert.doesNotMatch(adderAdminHtml, /Вы вошли как/)
  assert.match(adderAdminHtml, /Опубликовать от имени другого пользователя/, 'admin sees delegation control')

  const lbHtml = renderToStaticMarkup(createElement(CoverLightbox, {
    url: 'https://avatars.yandex.net/get-music-content/113160/abc/400x400',
    title: 'Этажи',
    artist: 'Молчат Дома',
    onClose() {},
  }))
  assert.match(lbHtml, /1000x1000/)
  assert.match(lbHtml, /Закрыть просмотр обложки/)
})
