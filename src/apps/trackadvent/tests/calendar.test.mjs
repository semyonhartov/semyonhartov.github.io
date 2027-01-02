import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const out = new URL('../../../../node_modules/.cache-calendar-test.mjs', import.meta.url).pathname
await build({
  entryPoints: [new URL('../src/ui/Calendar.tsx', import.meta.url).pathname],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: out,
  jsx: 'automatic',
  external: ['react', 'react/jsx-runtime'],
  logLevel: 'silent',
})
const { Calendar } = await import(out)

const props = {
  month: new Date(2026, 11, 1),
  today: '2026-12-14',
  selectedDate: null,
  mode: 'dark',
  isAdmin: false,
  canPrev: false,
  canNext: false,
  onMonth() {},
  onOpen() {},
}

const sampleDays = {
  '2026-12-05': {
    day_date: '2026-12-05',
    theme_title: 'T',
    theme_description: null,
    special_icon: '🎄',
    accent_color: '#c4506f',
    user_cover_url: 'https://avatars.yandex.net/get-music-content/1/first/400x400',
  },
  '2026-12-06': {
    day_date: '2026-12-06',
    theme_title: 'No icon day',
    theme_description: null,
    special_icon: null,
    accent_color: null,
    user_cover_url: null,
  },
  '2026-12-20': {
    day_date: '2026-12-20',
    theme_title: 'Future',
    theme_description: null,
    special_icon: '⭐',
    accent_color: null,
    user_cover_url: 'https://avatars.yandex.net/get-music-content/9/secret/400x400',
  },
}

test('open days immediately display custom icons regardless of selection state, while closed future days always display numerical dates', () => {
  const html = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    selectedDate: null,
    days: sampleDays,
  }))
  assert.doesNotMatch(html, /--md-surface:/, 'main calendar never receives MD3 day-card surface palette')

  // Open day (Dec 5 <= Dec 14) with custom icon displays custom icon immediately even when NOT selected
  const cell5 = html.match(/<button[^>]*data-date="2026-12-05"[^>]*>.*?<\/button>/)[0]
  assert.match(cell5, /<span class="day-mark">🎄<\/span>/, 'open unselected day with custom icon displays icon')
  assert.match(cell5, /has-icon/)
  assert.match(cell5, /has-cover/)
  assert.match(cell5, /class="day-bg-img" src="https:\/\/avatars\.yandex\.net\/get-music-content\/1\/first\/400x400"/)
  assert.match(cell5, /--cell-accent:#c4506f/)

  // Open day without custom icon displays numerical date
  const cell6 = html.match(/<button[^>]*data-date="2026-12-06"[^>]*>.*?<\/button>/)[0]
  assert.match(cell6, /<span class="day-mark">6<\/span>/)
  assert.doesNotMatch(cell6, /has-icon/)
  assert.doesNotMatch(cell6, /has-cover/)

  // Closed future day (Dec 20 > Dec 14) with configured icon MUST display numerical date (20), NEVER the icon
  const cell20 = html.match(/<button[^>]*data-date="2026-12-20"[^>]*>.*?<\/button>/)[0]
  assert.match(cell20, /<span class="day-mark">20<\/span>/, 'closed day displays numerical date instead of custom icon')
  assert.doesNotMatch(cell20, /⭐/, 'closed day never reveals configured custom icon')
  assert.doesNotMatch(cell20, /has-icon/)
  assert.doesNotMatch(cell20, /has-cover/, 'future user cover stays hidden for non-admins')

  // Even for admins, a closed future day (is_open: false) keeps its numerical date in the calendar grid until opened
  const adminHtml = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    isAdmin: true,
    days: sampleDays,
  }))
  const adminCell20 = adminHtml.match(/<button[^>]*data-date="2026-12-20"[^>]*>.*?<\/button>/)[0]
  assert.match(adminCell20, /<span class="day-mark">20<\/span>/, 'closed day displays numerical date in calendar grid')
  assert.doesNotMatch(adminCell20, /⭐/)
})

test('explicit is_open flag, day selection changes, and month navigation maintain exact open/closed icon visibility', () => {
  // Selecting day 6 keeps open day 5 custom icon visible
  const selected6 = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    selectedDate: '2026-12-06',
    days: sampleDays,
  }))
  const cell5After = selected6.match(/<button[^>]*data-date="2026-12-05"[^>]*>.*?<\/button>/)[0]
  const cell6Sel = selected6.match(/<button[^>]*data-date="2026-12-06"[^>]*>.*?<\/button>/)[0]
  assert.match(cell5After, /<span class="day-mark">🎄<\/span>/, 'open day 5 icon stays visible when another day is selected')
  assert.match(cell6Sel, /<span class="day-mark">6<\/span>/, 'selected day without custom icon displays numerical date')
  assert.match(cell6Sel, /is-selected/)

  // When a day transitions from closed (is_open: false) to open (is_open: true), icon visibility updates immediately
  const closedExplicit = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    days: {
      '2026-12-05': { ...sampleDays['2026-12-05'], is_open: false },
    },
  }))
  assert.match(
    closedExplicit.match(/<button[^>]*data-date="2026-12-05"[^>]*>.*?<\/button>/)[0],
    /<span class="day-mark">5<\/span>/,
    'explicitly closed day hides icon and shows numerical date',
  )

  const openedExplicit = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    days: {
      '2026-12-20': { ...sampleDays['2026-12-20'], is_open: true },
    },
  }))
  assert.match(
    openedExplicit.match(/<button[^>]*data-date="2026-12-20"[^>]*>.*?<\/button>/)[0],
    /<span class="day-mark">⭐<\/span>/,
    'explicitly open day displays configured icon',
  )

  // Month navigation: closed future month hides configured icon, past/open month displays configured icon
  const futureJanHtml = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    month: new Date(2027, 0, 1),
    days: {
      '2027-01-01': {
        day_date: '2027-01-01',
        theme_title: 'New Year',
        theme_description: null,
        special_icon: '🎉',
        accent_color: null,
        user_cover_url: null,
      },
    },
  }))
  const futureJan1 = futureJanHtml.match(/<button[^>]*data-date="2027-01-01"[^>]*>.*?<\/button>/)[0]
  assert.match(futureJan1, /<span class="day-mark">1<\/span>/, 'closed future January day shows numerical date')
  assert.doesNotMatch(futureJan1, /🎉/)

  const openJanHtml = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    today: '2027-01-10',
    month: new Date(2027, 0, 1),
    days: {
      '2027-01-01': {
        day_date: '2027-01-01',
        theme_title: 'New Year',
        theme_description: null,
        special_icon: '🎉',
        accent_color: null,
        user_cover_url: null,
      },
    },
  }))
  const openJan1 = openJanHtml.match(/<button[^>]*data-date="2027-01-01"[^>]*>.*?<\/button>/)[0]
  assert.match(openJan1, /<span class="day-mark">🎉<\/span>/, 'open January day displays configured icon')
})

test('all 7 weekdays remain accessible inside the mobile touch scroll container and cover background CSS uses blur + dark overlay', () => {
  const html = renderToStaticMarkup(createElement(Calendar, { ...props, days: {} }))
  assert.match(html, /class="calendar-scroll"/)
  for (const wd of ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС']) {
    assert.match(html, new RegExp(`>${wd}<`), `weekday ${wd} rendered in horizontal scroll grid`)
  }
  assert.match(html, /20 декабрь, закрыто/)

  const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8')
  assert.match(css, /\.day-bg-img\s*\{[\s\S]*object-fit:\s*cover[\s\S]*filter:\s*blur\(/, 'calendar cover uses aspect-preserving cover + subtle blur')
  assert.match(css, /\.day-bg::after\s*\{[\s\S]*rgba\(/, 'calendar cover uses dark overlay scrim for readability')
  assert.doesNotMatch(html, /Календарь тем/, 'redundant eyebrow removed from calendar card header')
  assert.match(css, /\.calendar\s*\{[\s\S]*border-width:\s*2px;/, 'outer calendar contour increased to 2px')
  assert.match(
    css,
    /\.day\.is-today::before\s*\{[\s\S]*z-index:\s*2;[\s\S]*pointer-events:\s*none;[\s\S]*inset 0 0 0 3px var\(--today-contour\)/,
    'active day contour renders as non-shifting z-index:2 inset ring',
  )
  assert.doesNotMatch(
    css,
    /\.day\.is-today\s*\{[^}]*(padding:|border:\s*2px|border-width:)/,
    'active day never mutates padding or border-width so calendar grid & content offsets stay 0px shifted',
  )
})

test('Calendar shows "Скачать" button strictly for completed months and hides it for active or future months', () => {
  const completedHtml = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    month: new Date(2026, 11, 1),
    today: '2027-01-02',
    nickname: 'semyon',
    days: sampleDays,
  }))
  assert.match(completedHtml, /class="btn calendar-download-btn"/)
  assert.match(completedHtml, /aria-label="Скачать календарь за декабрь 2026"/)
  assert.match(completedHtml, />Скачать</)

  const currentMonthHtml = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    month: new Date(2027, 0, 1),
    today: '2027-01-02',
    days: {},
  }))
  assert.doesNotMatch(currentMonthHtml, /calendar-download-btn/)

  const lastDayOfMonthHtml = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    month: new Date(2026, 11, 1),
    today: '2026-12-31',
    days: sampleDays,
  }))
  assert.doesNotMatch(lastDayOfMonthHtml, /calendar-download-btn/, 'month is not completed on its final day')
})
