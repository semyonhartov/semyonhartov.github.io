import test from 'node:test'
import assert from 'node:assert/strict'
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
  mode: 'dark',
  isAdmin: false,
  canPrev: false,
  canNext: false,
  onMonth() {},
  onOpen() {},
}

test('custom icon replaces date number, main calendar preserves global theme (no MD3 surface bleed), cell tint applies to that cell only, and selected day is highlighted', () => {
  const html = renderToStaticMarkup(createElement(Calendar, {
    ...props,
    days: {
      '2026-12-05': {
        day_date: '2026-12-05',
        theme_title: 'T',
        theme_description: null,
        special_icon: '🎄',
        accent_color: '#c4506f',
      },
    },
  }))
  assert.doesNotMatch(html, /--md-surface:/, 'main calendar never receives MD3 day-card surface palette')
  const cell5 = html.match(/<button[^>]*aria-label="5 декабрь[^"]*"[^>]*>.*?<\/button>/)[0]
  assert.match(cell5, /🎄/)
  assert.doesNotMatch(cell5.replace(/aria-label="[^"]*"/, ''), />5</)
  assert.match(cell5, /--cell-accent:#c4506f/)
  assert.match(cell5, /--cell-accent-soft:#/)
  assert.match(cell5, /is-selected/)
  assert.match(cell5, /aria-pressed="true"/)

  const cell6 = html.match(/<button[^>]*aria-label="6 декабрь[^"]*"[^>]*>.*?<\/button>/)[0]
  assert.match(cell6, /<span class="day-mark">6<\/span>/)
  assert.doesNotMatch(cell6, /--cell-accent/)
  assert.doesNotMatch(cell6, /is-selected/)
})

test('all 7 weekdays remain accessible inside the mobile touch scroll container and future days stay locked for non-admins', () => {
  const html = renderToStaticMarkup(createElement(Calendar, { ...props, days: {} }))
  assert.match(html, /class="calendar-scroll"/)
  for (const wd of ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС']) {
    assert.match(html, new RegExp(`>${wd}<`), `weekday ${wd} rendered in horizontal scroll grid`)
  }
  assert.match(html, /20 декабрь, закрыто/)
})
