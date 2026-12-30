import test from 'node:test';
import assert from 'node:assert/strict';
import {
  contrastRatio,
  detectSeason,
  generateM3Palette,
  SEASON_META,
  SEASON_ORDER,
} from '../src/shared/theme/seasonal.ts';

test('detectSeason maps all 12 months accurately', () => {
  const expected = [
    [0, 'winter'],
    [1, 'winter'],
    [2, 'spring'],
    [3, 'spring'],
    [4, 'spring'],
    [5, 'summer'],
    [6, 'summer'],
    [7, 'summer'],
    [8, 'autumn'],
    [9, 'autumn'],
    [10, 'autumn'],
    [11, 'winter'],
  ];

  for (const [monthIndex, season] of expected) {
    const dt = new Date(Date.UTC(2026, monthIndex, 15, 12, 0, 0));
    assert.equal(detectSeason(dt), season, `month ${monthIndex + 1} should map to ${season}`);
  }
});

for (const season of SEASON_ORDER) {
  for (const mode of ['light', 'dark']) {
    test(`generateM3Palette(${season}, ${mode}) produces valid HCT hex tokens with WCAG AA contrast`, () => {
      const tokens = generateM3Palette(SEASON_META[season].seed, mode);
      for (const [key, value] of Object.entries(tokens)) {
        assert.match(value, /^#[0-9a-f]{6}$/, `${season}/${mode} token ${key} is hex`);
      }

      assert.ok(
        contrastRatio(tokens.onSurface, tokens.surface) >= 4.5,
        `${season}/${mode} onSurface vs surface >= 4.5`,
      );
      assert.ok(
        contrastRatio(tokens.onSurfaceVariant, tokens.surfaceContainer) >= 4.5,
        `${season}/${mode} onSurfaceVariant vs surfaceContainer >= 4.5`,
      );
      assert.ok(
        contrastRatio(tokens.onPrimary, tokens.primary) >= 4.5,
        `${season}/${mode} onPrimary vs primary >= 4.5`,
      );
      assert.ok(
        contrastRatio(tokens.onPrimaryContainer, tokens.primaryContainer) >= 4.5,
        `${season}/${mode} onPrimaryContainer vs primaryContainer >= 4.5`,
      );
    });
  }
}
