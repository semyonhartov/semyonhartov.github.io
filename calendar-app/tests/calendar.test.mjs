import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const out = new URL('../node_modules/.cache-calendar-test.mjs', import.meta.url).pathname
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

test('initial calendar load immediately displays all configured custom icons regardless of open/selected state, while keeping numerical dates for days without icons', () => {
  const html = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    selectedDate: null,
    days: sampleDays,
  }))
  assert.doesNotMatch(html, /--md-surface:/, 'main calendar never receives MD3 day-card surface palette')

  // Closed day with custom icon displays custom icon immediately alongside blurred cover background
  const cell5 = html.match(/<button[^>]*data-date="2026-12-05"[^>]*>.*?<\/button>/)[0]
  assert.match(cell5, /<span class="day-mark">🎄<\/span>/, 'closed day with custom icon displays icon')
  assert.match(cell5, /has-icon/)
  assert.match(cell5, /has-cover/)
  assert.match(cell5, /class="day-bg-img" src="https:\/\/avatars\.yandex\.net\/get-music-content\/1\/first\/400x400"/)
  assert.match(cell5, /--cell-accent:#c4506f/)

  // Closed day without custom icon displays numerical date
  const cell6 = html.match(/<button[^>]*data-date="2026-12-06"[^>]*>.*?<\/button>/)[0]
  assert.match(cell6, /<span class="day-mark">6<\/span>/)
  assert.doesNotMatch(cell6, /has-icon/)
  assert.doesNotMatch(cell6, /has-cover/)

  // Configured icon on another day (Dec 20) is also visible directly from saved configuration, while future cover stays hidden for non-admins
  const cell20 = html.match(/<button[^>]*data-date="2026-12-20"[^>]*>.*?<\/button>/)[0]
  assert.match(cell20, /<span class="day-mark">⭐<\/span>/, 'configured custom icon is displayed directly from saved day config')
  assert.match(cell20, /has-icon/)
  assert.doesNotMatch(cell20, /has-cover/, 'future user cover stays hidden for non-admins')
})

test('switching selected days and navigating months never hides or alters other days custom icons', () => {
  const selected5 = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    selectedDate: '2026-12-05',
    days: sampleDays,
  }))
  const cell5Sel = selected5.match(/<button[^>]*data-date="2026-12-05"[^>]*>.*?<\/button>/)[0]
  assert.match(cell5Sel, /<span class="day-mark">🎄<\/span>/)
  assert.match(cell5Sel, /is-selected/)

  // Selecting day 6 (without icon) keeps day 5 icon visible and displays numerical 6 for day 6
  const selected6 = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    selectedDate: '2026-12-06',
    days: sampleDays,
  }))
  const cell5After = selected6.match(/<button[^>]*data-date="2026-12-05"[^>]*>.*?<\/button>/)[0]
  const cell6Sel = selected6.match(/<button[^>]*data-date="2026-12-06"[^>]*>.*?<\/button>/)[0]
  assert.match(cell5After, /<span class="day-mark">🎄<\/span>/, 'day 5 icon stays visible when another day is selected')
  assert.match(cell6Sel, /<span class="day-mark">6<\/span>/, 'selected day without custom icon displays numerical date')
  assert.match(cell6Sel, /is-selected/)

  // Month navigation displays configured icons for the navigated month
  const janHtml = renderToStaticMarkup(createElement(Calendar, {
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
  const jan1 = janHtml.match(/<button[^>]*data-date="2027-01-01"[^>]*>.*?<\/button>/)[0]
  assert.match(jan1, /<span class="day-mark">🎉<\/span>/)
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
})
