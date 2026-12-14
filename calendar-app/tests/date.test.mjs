import test from 'node:test'
import assert from 'node:assert/strict'
import { isRealDate, parseDayHash, ymd, monthStart, moscowToday, formatLongDate } from '../src/lib/date.ts'

// Run under several TZ values (see npm run test:tz): calendar dates must never shift with the browser timezone.
test('ymd / monthStart are timezone independent', () => {
  assert.equal(ymd(2026, 11, 14), '2026-12-14')
  assert.equal(monthStart(new Date(2026, 11, 1)), '2026-12-01')
  assert.equal(monthStart(new Date(2026, 0, 31)), '2026-01-01')
})
test('moscowToday is a plain YYYY-MM-DD string', () => assert.match(moscowToday(), /^\d{4}-\d{2}-\d{2}$/))
test('formatLongDate keeps the calendar day', () => assert.match(formatLongDate('2026-12-14'), /^14 декабря 2026/))
test('hash validation', () => {
  assert.equal(parseDayHash('#/day/2026-12-14'), '2026-12-14')
  for (const h of ['#/day/2026-02-31', '#/day/2026-12-14T00:00', '#/day/abc', '#/']) assert.equal(parseDayHash(h), null)
  assert.equal(isRealDate('2026-13-01'), false)
})
