import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { seasonAccent } from '../src/apps/trackadvent/src/lib/color.ts';

const ROOT = new URL('..', import.meta.url).pathname;

function collectSourceFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'tests') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectSourceFiles(full));
    else if (/\.(ts|tsx|css|html)$/.test(entry.name)) out.push(full);
  }
  return out;
}

test('TrackAdvent shares the unified Supabase singleton and uses DESIGN_SYSTEM.md seasonal seeds', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/apps/trackadvent/src/lib/supabase.ts'), 'utf8');
  assert.match(src, /from '\.\.\/\.\.\/\.\.\/\.\.\/shared\/auth\/supabaseClient'/);
  assert.match(src, /export const supabase = supabaseClient/);
  assert.doesNotMatch(src, /createClient/, 'no duplicate GoTrue client');
  assert.equal(seasonAccent('2026-12-15'), '#0284c7');
  assert.equal(seasonAccent('2026-04-10'), '#22c55e');
  assert.equal(seasonAccent('2026-07-10'), '#14b8a6');
  assert.equal(seasonAccent('2026-10-10'), '#ea580c');
});

test('TrackAdvent and MusRoulette contain zero forbidden fonts, @material/web, or transition: all', () => {
  const files = [
    ...collectSourceFiles(path.join(ROOT, 'src/apps/trackadvent')),
    ...collectSourceFiles(path.join(ROOT, 'src/apps/roulette')),
  ];
  assert.ok(files.length >= 10);

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    assert.doesNotMatch(content, /\b(Onest|Roboto|Manrope)\b/, `${rel} must not use forbidden fonts`);
    assert.doesNotMatch(content, /['"]Inter['"]/, `${rel} must not use Inter font`);
    assert.doesNotMatch(content, /@material\/web/, `${rel} must not import @material/web`);
    assert.doesNotMatch(content, /transition:\s*all\b/i, `${rel} must not use transition: all`);
  }
});

test('MusRoulette binds seasonal M3 tokens, loads M3 Expressive fonts/icons, and preserves exact virtualizer & drum dimensions', () => {
  const html = fs.readFileSync(path.join(ROOT, 'src/apps/roulette/legacy-roulette.html'), 'utf8');
  assert.match(html, /family=Unbounded:/);
  assert.match(html, /family=Google\+Sans:/);
  assert.match(html, /family=Material\+Symbols\+Rounded:/);
  assert.match(html, /--md-primary:\s*var\(--md-sys-color-primary,/);
  assert.match(html, /--md-surface:\s*var\(--md-sys-color-surface,/);
  assert.match(html, /\.drum-viewport\s*\{[\s\S]*height:\s*280px;/);
  assert.match(html, /\.drum-item\s*\{[\s\S]*height:\s*56px;/);
  assert.match(html, /\.list-row\s*\{[\s\S]*height:\s*52px;/);
  assert.match(html, /var LS_KEY = 'music-roulette-items-v2';/);
  assert.match(html, /var BACKEND_API = 'https:\/\/musrouletteapi\.onrender\.com\/api\/parse';/);
  assert.doesNotMatch(html, /backdrop-filter:/, 'scrim uses flat M3 overlay without blur jank');
  assert.doesNotMatch(html, /100vw/, 'avoids 100vw horizontal jump');
});

test('Main site and shared UI have zero broken Tailwind CSS-var opacity modifiers, zero body overflow lock, and zero backdrop-blur jank', () => {
  const sharedAndPages = [
    ...collectSourceFiles(path.join(ROOT, 'src/shared')),
    ...collectSourceFiles(path.join(ROOT, 'src/pages')),
  ];
  const brokenAlphaRe =
    /(?:bg|text|border|ring|placeholder:text)-(?:surface|on-surface|primary|on-primary|secondary|on-secondary|tertiary|on-tertiary|error|on-error|outline|scrim|background)[a-z-]*\/[0-9]+/;

  for (const file of sharedAndPages) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    assert.doesNotMatch(content, brokenAlphaRe, `${rel} must not use invalid Tailwind v3 alpha on CSS var color`);
    assert.doesNotMatch(content, /backdrop-blur/, `${rel} must not use backdrop-blur on headers/scrims`);
    assert.doesNotMatch(content, /document\.body\.style\.overflow\s*=/, `${rel} must lock <html>, not <body>`);
  }

  const taModal = fs.readFileSync(path.join(ROOT, 'src/apps/trackadvent/src/ui/Modal.tsx'), 'utf8');
  assert.doesNotMatch(taModal, /document\.body\.style\.overflow\s*=/, 'TrackAdvent Modal locks <html>, not <body>');
});
