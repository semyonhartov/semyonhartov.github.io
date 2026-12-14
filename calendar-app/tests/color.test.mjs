import test from 'node:test'
import assert from 'node:assert/strict'
import { accentText, contrast, onAccent, SURFACE, accentStyle } from '../src/lib/color.ts'
import { checkYandexUrl } from '../src/lib/yandexUrl.ts'

const accents = ['#ffff00', '#000000', '#ffffff', '#4f98bf', '#c4506f', '#7a5fc4', '#f5e6a8', '#101030']
for (const mode of ['light', 'dark']) for (const a of accents) {
  test(`accent text readable ${a} on ${mode}`, () => assert.ok(contrast(accentText(a, mode), SURFACE[mode]) >= 4.5))
}
for (const a of accents) test(`on-accent readable ${a}`, () => assert.ok(contrast(onAccent(a), a) >= 4.5))
test('fallback for invalid colour', () => assert.equal(accentStyle('red', 'light', '#4f98bf')['--accent'], '#4f98bf'))
test('yandex url client check', () => {
  assert.equal(checkYandexUrl('https://music.yandex.ru/album/1/track/2'), null)
  assert.ok(checkYandexUrl('https://music.yandex.ru/artist/2'))
  assert.ok(checkYandexUrl('nonsense'))
  assert.equal(checkYandexUrl('https://youtu.be/x'), null)
})
