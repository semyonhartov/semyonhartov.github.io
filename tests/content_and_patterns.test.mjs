import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  aggregateReactions,
  computePollPercentages,
  ENERGY_REACTION_OPTIONS,
  filterActiveReactions,
  formatEnergyRating,
  POST_REACTION_EMOJIS,
  POST_REACTION_OPTIONS,
  SEED_CREATIVE,
  SEED_ENERGY_DRINKS,
  SEED_PLATFORMS,
  SEED_POSTS,
  SEED_PROJECTS,
  SEED_SETUP,
} from '../src/shared/content/seedData.ts';

const ROOT = new URL('..', import.meta.url).pathname;

test('seed data preserves real drinks, platforms, setup, creative items, and subproject routes', () => {
  assert.equal(SEED_ENERGY_DRINKS.length, 53);
  assert.ok(SEED_ENERGY_DRINKS.every((d) => d.name.length > 0 && Number.isFinite(d.rating)));

  assert.equal(SEED_PLATFORMS.length, 9);
  assert.equal(SEED_SETUP.length, 3);
  assert.ok(
    SEED_SETUP.every((g) => !g.category.includes('·') && g.items.every((i) => !i.value.includes('·'))),
    'setup groups contain no middle-dot separators',
  );

  assert.equal(SEED_CREATIVE.length, 6);
  const restoreSql = fs.readFileSync(path.join(ROOT, 'sql/restore_creative.sql'), 'utf8');
  assert.match(restoreSql, /where not exists/i);
  for (const item of SEED_CREATIVE) {
    assert.ok(restoreSql.includes(item.url), `restore_creative.sql includes ${item.url}`);
  }
  const cmsSqlPath = path.join(ROOT, 'sql/202612300001_main_site_cms.sql');
  assert.equal(fs.existsSync(cmsSqlPath), true);
  assert.match(fs.readFileSync(cmsSqlPath, 'utf8'), /create table if not exists public\.posts/i);
  const authSqlPath = path.join(ROOT, 'sql/202612300002_auth_nickname_and_otp.sql');
  assert.equal(fs.existsSync(authSqlPath), true);
  const authSql = fs.readFileSync(authSqlPath, 'utf8');
  assert.match(authSql, /resolve_email_by_nickname/i);
  assert.match(authSql, /check_nickname_available/i);
  assert.match(authSql, /handle_new_user/i);
  assert.equal(
    fs.existsSync(path.join(ROOT, 'supabase')),
    false,
    'public Pages repo must not keep supabase/migrations to avoid Supabase GitHub Integration conflicts',
  );

  const paths = SEED_PROJECTS.map((p) => p.internalPath).filter(Boolean);
  assert.ok(paths.includes('/trackadvent'), 'TrackAdvent listed in /projects');
  assert.ok(paths.includes('/roulette'), 'MusRoulette listed in /projects');

  assert.ok(SEED_POSTS.length >= 3);
  assert.ok(SEED_POSTS.some((p) => Array.isArray(p.pollOptions) && p.pollOptions.length >= 2));
});

test('formatEnergyRating preserves Litenergy scale and accurately inverts to 10-point scale', () => {
  assert.deepEqual(formatEnergyRating(0.45, null, 'litenergy'), {
    valueText: '0.45',
    noteText: null,
  });
  assert.deepEqual(formatEnergyRating(0.45, null, 'ten'), {
    valueText: '9.55',
    noteText: null,
  });
  assert.deepEqual(formatEnergyRating(4.75, '(7 - Я и 3.5 - Киря)', 'ten'), {
    valueText: '5.25',
    noteText: '(3 - Я и 6.5 - Киря)',
  });
});

test('computePollPercentages handles zero-vote polls safely without NaN', () => {
  assert.deepEqual(computePollPercentages([0, 0, 0]), [0, 0, 0]);
  assert.deepEqual(computePollPercentages([1, 3]), [25, 75]);
});

test('reaction palettes span positive, neutral, and negative tones and adaptively hide zero-count items', () => {
  for (const palette of [POST_REACTION_OPTIONS, ENERGY_REACTION_OPTIONS]) {
    assert.ok(palette.length >= 8);
    assert.ok(palette.some((item) => item.tone === 'positive'));
    assert.ok(palette.some((item) => item.tone === 'neutral'));
    assert.ok(palette.some((item) => item.tone === 'negative'));
  }

  const rows = [
    { target_type: 'post', target_id: 'p1', user_id: 'u1', emoji: '🔥' },
    { target_type: 'post', target_id: 'p1', user_id: 'u2', emoji: '🔥' },
    { target_type: 'post', target_id: 'p1', user_id: 'u2', emoji: '👎' },
    { target_type: 'post', target_id: 'p1', user_id: 'u3', emoji: '🎉' },
  ];
  const summary = aggregateReactions(rows, 'post', 'p1', POST_REACTION_OPTIONS, 'u1');
  assert.equal(summary.length, POST_REACTION_OPTIONS.length + 1, 'preserves custom DB emoji too');

  const fire = summary.find((s) => s.emoji === '🔥');
  const dislike = summary.find((s) => s.emoji === '👎');
  const custom = summary.find((s) => s.emoji === '🎉');
  assert.equal(fire?.count, 2);
  assert.equal(fire?.reacted, true);
  assert.equal(dislike?.count, 1);
  assert.equal(dislike?.tone, 'negative');
  assert.equal(custom?.count, 1);

  const visible = filterActiveReactions(summary);
  assert.deepEqual(
    visible.map((v) => v.emoji),
    ['🔥', '👎', '🎉'],
  );

  // Backwards compatibility with raw emoji arrays
  const legacySummary = aggregateReactions(rows, 'post', 'p1', POST_REACTION_EMOJIS, 'u1');
  assert.equal(filterActiveReactions(legacySummary).length, 3);
});
