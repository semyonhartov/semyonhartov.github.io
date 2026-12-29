import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateReactions,
  computePollPercentages,
  formatEnergyRating,
  POST_REACTION_EMOJIS,
  SEED_ENERGY_DRINKS,
  SEED_PLATFORMS,
  SEED_POSTS,
  SEED_PROJECTS,
  SEED_SETUP,
} from '../src/shared/content/seedData.ts';

test('seed data preserves real drinks, platforms, setup and subproject routes', () => {
  assert.equal(SEED_ENERGY_DRINKS.length, 53);
  assert.ok(SEED_ENERGY_DRINKS.every((d) => d.name.length > 0 && Number.isFinite(d.rating)));

  assert.equal(SEED_PLATFORMS.length, 9);
  assert.equal(SEED_SETUP.length, 3);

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

test('aggregateReactions counts per emoji and tracks active user state', () => {
  const rows = [
    { target_type: 'post', target_id: 'p1', user_id: 'u1', emoji: '🔥' },
    { target_type: 'post', target_id: 'p1', user_id: 'u2', emoji: '🔥' },
    { target_type: 'post', target_id: 'p1', user_id: 'u2', emoji: '❤️' },
  ];
  const summary = aggregateReactions(rows, 'post', 'p1', POST_REACTION_EMOJIS, 'u1');
  assert.equal(summary[0].emoji, '🔥');
  assert.equal(summary[0].count, 2);
  assert.equal(summary[0].reacted, true);
  assert.equal(summary[1].emoji, '❤️');
  assert.equal(summary[1].count, 1);
  assert.equal(summary[1].reacted, false);
});
