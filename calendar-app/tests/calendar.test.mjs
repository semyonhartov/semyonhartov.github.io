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
  selectedDate: '2026-12-05',
  openedDate: null,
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

test('closed day hides custom icon (shows numerical date) while preserving blurred cover background and main calendar global theme', () => {
  const html = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    openedDate: null,
    days: sampleDays,
  }))
  assert.doesNotMatch(html, /--md-surface:/, 'main calendar never receives MD3 day-card surface palette')

  const cell5 = html.match(/<button[^>]*data-date="2026-12-05"[^>]*>.*?<\/button>/)[0]
  assert.match(cell5, /<span class="day-mark">5<\/span>/, 'closed day shows numerical date even with saved custom icon')
  assert.doesNotMatch(cell5, /🎄/, 'custom icon stays hidden while day is closed')
  assert.doesNotMatch(cell5, /has-icon/)
  assert.match(cell5, /has-cover/, 'day with publication cover renders cover background')
  assert.match(cell5, /class="day-bg-img" src="https:\/\/avatars\.yandex\.net\/get-music-content\/1\/first\/400x400"/)
  assert.match(cell5, /--cell-accent:#c4506f/)
  assert.match(cell5, /is-selected/)

  // Empty day without publications retains standard background
  const cell6 = html.match(/<button[^>]*data-date="2026-12-06"[^>]*>.*?<\/button>/)[0]
  assert.match(cell6, /<span class="day-mark">6<\/span>/)
  assert.doesNotMatch(cell6, /has-cover/)
  assert.doesNotMatch(cell6, /day-bg-img/)

  // Locked future day does not leak cover background or custom icon to non-admins
  const cell20 = html.match(/<button[^>]*data-date="2026-12-20"[^>]*>.*?<\/button>/)[0]
  assert.match(cell20, /<span class="day-mark">20<\/span>/)
  assert.doesNotMatch(cell20, /has-cover/)
  assert.doesNotMatch(cell20, /⭐/)
})

test('opened day reveals configured custom icon instead of date number, and switching to another day restores numerical date', () => {
  const opened5 = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    openedDate: '2026-12-05',
    days: sampleDays,
  }))
  const cell5Open = opened5.match(/<button[^>]*data-date="2026-12-05"[^>]*>.*?<\/button>/)[0]
  assert.match(cell5Open, /<span class="day-mark">🎄<\/span>/, 'opened day replaces date number with configured icon')
  assert.match(cell5Open, /has-icon/)
  assert.match(cell5Open, /has-cover/)

  // Opening day 6 (which has no custom icon) displays numerical 6 and immediately hides day 5's icon
  const opened6 = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    selectedDate: '2026-12-06',
    openedDate: '2026-12-06',
    days: sampleDays,
  }))
  const cell5After = opened6.match(/<button[^>]*data-date="2026-12-05"[^>]*>.*?<\/button>/)[0]
  const cell6Open = opened6.match(/<button[^>]*data-date="2026-12-06"[^>]*>.*?<\/button>/)[0]
  assert.match(cell5After, /<span class="day-mark">5<\/span>/, 'previously opened day reverts to numerical date')
  assert.doesNotMatch(cell5After, /🎄/)
  assert.match(cell6Open, /<span class="day-mark">6<\/span>/, 'opened day without custom icon shows numerical date')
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
