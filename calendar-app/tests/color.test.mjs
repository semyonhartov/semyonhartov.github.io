import test from 'node:test'
import assert from 'node:assert/strict'
import {
  accentStyle,
  accentText,
  cellAccentStyle,
  contrast,
  dayTonalSpotStyle,
  generateTonalSpotPalette,
  globalAccentStyle,
  onAccent,
  SURFACE,
} from '../src/lib/color.ts'
import { checkYandexUrl } from '../src/lib/yandexUrl.ts'

const accents = ['#ffff00', '#000000', '#ffffff', '#4f98bf', '#c4506f', '#7a5fc4', '#4f9a6b', '#c27a2c', '#f5e6a8', '#101030']

for (const mode of ['light', 'dark']) {
  for (const a of accents) {
    test(`MD3 Tonal Spot contrast & completeness for ${a} on ${mode}`, () => {
      const p = generateTonalSpotPalette(a, mode)
      for (const role of [
        'primary', 'onPrimary', 'primaryContainer', 'onPrimaryContainer',
        'secondary', 'onSecondary', 'secondaryContainer', 'onSecondaryContainer',
        'tertiary', 'onTertiary', 'tertiaryContainer', 'onTertiaryContainer',
        'surface', 'surfaceContainerLowest', 'surfaceContainerLow',
        'surfaceContainer', 'surfaceContainerHigh', 'surfaceContainerHighest',
        'onSurface', 'onSurfaceVariant', 'outline', 'outlineVariant',
      ]) {
        assert.match(p[role], /^#[0-9a-f]{6}$/, `${role} is valid hex`)
      }
      assert.ok(contrast(p.onSurface, p.surfaceContainer) >= 4.5, 'onSurface readable on surfaceContainer')
      assert.ok(contrast(p.onPrimary, p.primary) >= 4.5, 'onPrimary readable on primary')
      assert.ok(contrast(p.onPrimaryContainer, p.primaryContainer) >= 4.5, 'onPrimaryContainer readable on primaryContainer')
      assert.ok(contrast(accentText(a, mode), SURFACE[mode]) >= 4.5, 'accentText readable on default surface')
    })
  }
}

test('card surface backgrounds genuinely shift hue with the selected accent seed (MD3 Tonal Spot)', () => {
  for (const mode of ['light', 'dark']) {
    const blue = generateTonalSpotPalette('#4f98bf', mode)
    const rose = generateTonalSpotPalette('#c4506f', mode)
    const green = generateTonalSpotPalette('#4f9a6b', mode)
    assert.notEqual(blue.surfaceContainer, rose.surfaceContainer, `${mode}: rose card surface differs from blue`)
    assert.notEqual(rose.surfaceContainer, green.surfaceContainer, `${mode}: green card surface differs from rose`)
    assert.notEqual(blue.surfaceContainerHigh, rose.surfaceContainerHigh, `${mode}: high container differs`)
    assert.notEqual(blue.primaryContainer, rose.primaryContainer, `${mode}: primaryContainer differs`)
    assert.notEqual(blue.tertiaryContainer, rose.tertiaryContainer, `${mode}: tertiaryContainer differs`)
  }
})

for (const a of accents) test(`on-accent readable ${a}`, () => assert.ok(contrast(onAccent(a), a) >= 4.5))

test('dayTonalSpotStyle isolates MD3 palette to day cards while globalAccentStyle & cellAccentStyle leave global website surfaces untouched', () => {
  const vars = dayTonalSpotStyle('red', 'light', '#4f98bf')
  const expected = generateTonalSpotPalette('#4f98bf', 'light')
  assert.equal(vars['--accent-seed'], '#4f98bf')
  assert.equal(vars['--md-primary'], expected.primary)
  assert.equal(vars['--md-surface-container'], expected.surfaceContainer)
  assert.equal(vars['--md-surface-container-high'], expected.surfaceContainerHigh)
  assert.equal(accentStyle('#c4506f', 'dark', '#4f98bf')['--md-surface'], generateTonalSpotPalette('#c4506f', 'dark').surface)

  // Day-scoped style never overwrites global root/homepage tokens (--bg, --surface, --ink, --line, --glow)
  for (const globalToken of ['--bg', '--surface', '--surface-soft', '--ink', '--muted', '--line', '--glow']) {
    assert.equal(vars[globalToken], undefined, `dayTonalSpotStyle must not overwrite global ${globalToken}`)
  }

  // Global style sets only seasonal accent tokens and never touches global surfaces or --md-* tokens
  const globalVars = globalAccentStyle('#4f98bf', 'light')
  assert.deepEqual(Object.keys(globalVars).sort(), ['--accent', '--accent-deep', '--on-accent'])

  // Calendar custom-day chip style scopes strictly to --cell-accent* variables
  const cellVars = cellAccentStyle('#c4506f', 'dark', '#4f98bf')
  assert.deepEqual(
    Object.keys(cellVars).sort(),
    ['--cell-accent', '--cell-accent-deep', '--cell-accent-line', '--cell-accent-soft'],
  )
})

test('yandex url client check', () => {
  assert.equal(checkYandexUrl('https://music.yandex.ru/album/1/track/2'), null)
  assert.ok(checkYandexUrl('https://music.yandex.ru/artist/2'))
  assert.ok(checkYandexUrl('nonsense'))
  assert.equal(checkYandexUrl('https://youtu.be/x'), null)
})
