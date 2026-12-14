import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const out = new URL('../node_modules/.cache-calendar-test.mjs', import.meta.url).pathname
await build({ entryPoints: [new URL('../src/ui/Calendar.tsx', import.meta.url).pathname], bundle: true, format: 'esm', platform: 'node', outfile: out, jsx: 'automatic', external: ['react', 'react/jsx-runtime'], logLevel: 'silent' })
const { Calendar } = await import(out)

const props = { month: new Date(2026, 11, 1), today: '2026-12-14', mode: 'light', isAdmin: false, canPrev: false, canNext: false, onMonth() {}, onOpen() {} }
test('custom icon replaces the date number and accent is applied to that cell only', () => {
  const html = renderToStaticMarkup(createElement(Calendar, { ...props, days: { '2026-12-05': { day_date: '2026-12-05', theme_title: 'T', theme_description: null, special_icon: '🎄', accent_color: '#c4506f' } } }))
  const cell5 = html.match(/<button[^>]*aria-label="5 декабрь[^"]*"[^>]*>.*?<\/button>/)[0]
  assert.match(cell5, /🎄/)
  assert.doesNotMatch(cell5.replace(/aria-label="[^"]*"/, ''), />5</)
  assert.match(cell5, /--accent:#c4506f/)
  const cell6 = html.match(/<button[^>]*aria-label="6 декабрь[^"]*"[^>]*>.*?<\/button>/)[0]
  assert.match(cell6, /<span class="day-mark">6<\/span>/)
  assert.doesNotMatch(cell6, /--accent/)
})
test('future days are locked for non-admins', () => {
  const html = renderToStaticMarkup(createElement(Calendar, { ...props, days: {} }))
  assert.match(html, /20 декабрь, закрыто/)
})
