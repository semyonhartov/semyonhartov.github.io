import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAdminRouteAccess } from '../src/shared/auth/authHelpers.ts';
import {
  buildPostInsertRow,
  SEED_POSTS,
  SEED_PROJECTS,
  selectPinnedProjects,
} from '../src/shared/content/seedData.ts';
import {
  isUuid,
  parseEnergyName,
  parseLinkDescription,
  serializeEnergyName,
  serializeLinkDescription,
  validateCreativeDraft,
  validateEnergyDraft,
  validateLinkDraft,
  validatePlatformDraft,
  validatePostDraft,
  validateProjectDraft,
  validateSetupDraft,
} from '../src/shared/content/adminValidators.ts';

test('resolveAdminRouteAccess allows only admin role, waits for stored session, redirects guests and regular users', () => {
  assert.equal(
    resolveAdminRouteAccess({ authLoading: false, hasStoredSession: false, role: null }),
    'redirect',
  );
  assert.equal(
    resolveAdminRouteAccess({ authLoading: true, hasStoredSession: false, role: null }),
    'redirect',
  );
  assert.equal(
    resolveAdminRouteAccess({ authLoading: true, hasStoredSession: true, role: null }),
    'wait',
  );
  assert.equal(
    resolveAdminRouteAccess({ authLoading: false, hasStoredSession: true, role: 'user' }),
    'redirect',
  );
  assert.equal(
    resolveAdminRouteAccess({ authLoading: false, hasStoredSession: true, role: 'admin' }),
    'allow',
  );
});

test('validatePostDraft checks title, content, and poll options integrity', () => {
  assert.equal(
    validatePostDraft({
      title: 'Новый релиз',
      content: 'Подробный текст новости.',
      tags: ['Новости'],
      hasPoll: true,
      pollOptions: ['Да', 'Нет'],
      isPublished: true,
    }),
    null,
  );
  assert.ok(
    validatePostDraft({
      title: '',
      content: 'Текст',
      tags: [],
      hasPoll: false,
      pollOptions: [],
      isPublished: true,
    }),
  );
  assert.ok(
    validatePostDraft({
      title: 'Опрос',
      content: 'Текст',
      tags: [],
      hasPoll: true,
      pollOptions: ['Только один'],
      isPublished: true,
    }),
  );
  assert.ok(
    validatePostDraft({
      title: 'Опрос',
      content: 'Текст',
      tags: [],
      hasPoll: true,
      pollOptions: ['Вариант', 'вариант'],
      isPublished: true,
    }),
  );
});

test('validateEnergyDraft, validateLinkDraft, validateProjectDraft, validatePlatformDraft, validateSetupDraft enforce trust boundaries', () => {
  assert.equal(
    validateEnergyDraft({
      brand: 'Burn',
      name: 'Original',
      imageUrl: 'https://iili.io/pic.jpg',
      rating: 0.45,
      note: '',
      externalUrl: 'https://t.me/mybgstrat/1',
    }),
    null,
  );
  assert.ok(
    validateEnergyDraft({
      brand: 'Burn',
      name: 'Original',
      imageUrl: 'javascript:alert(1)',
      rating: 0.45,
      note: '',
      externalUrl: '',
    }),
  );
  assert.ok(
    validateEnergyDraft({
      brand: 'Burn',
      name: 'Original',
      imageUrl: '',
      rating: 12,
      note: '',
      externalUrl: '',
    }),
  );

  assert.equal(
    validateLinkDraft({
      title: 'ArchWiki',
      url: 'https://wiki.archlinux.org',
      category: 'Linux',
      description: 'Документация',
      details: '',
    }),
    null,
  );
  assert.ok(
    validateLinkDraft({
      title: 'Bad',
      url: 'ftp://bad.example',
      category: 'Linux',
      description: '',
      details: '',
    }),
  );

  assert.equal(
    validateProjectDraft({
      title: 'TrackAdvent',
      summary: 'Календарь',
      details: '',
      tags: ['React'],
      status: 'completed',
      year: 2026,
      icon: 'calendar_month',
      internalPath: '/trackadvent',
      demoUrl: '',
      repoUrl: 'https://github.com/semyonhartov/semyonhartov.github.io',
      pinned: true,
      sortOrder: 0,
    }),
    null,
  );
  assert.ok(
    validateProjectDraft({
      title: 'Bad',
      summary: 'Desc',
      details: '',
      tags: [],
      status: 'completed',
      year: 2026,
      icon: 'code',
      internalPath: 'no-leading-slash',
      demoUrl: '',
      repoUrl: '',
      pinned: false,
      sortOrder: 0,
    }),
  );

  assert.equal(
    validatePlatformDraft({
      name: 'Почта',
      username: 'semyonhartov@gmail.com',
      url: 'mailto:semyonhartov@gmail.com',
      description: '',
      icon: 'mail',
      sortOrder: 0,
    }),
    null,
  );

  assert.equal(
    validateSetupDraft({
      category: 'ПК',
      icon: 'memory',
      summary: '',
      items: [{ label: 'CPU', value: 'Ryzen 5 2600' }],
      sortOrder: 0,
    }),
    null,
  );
  assert.ok(
    validateSetupDraft({
      category: 'ПК',
      icon: 'memory',
      summary: '',
      items: [{ label: ' ', value: '' }],
      sortOrder: 0,
    }),
  );

  assert.equal(
    validateCreativeDraft({
      title: 'YouTube',
      category: 'video',
      provider: 'YouTube',
      url: 'https://youtube.com/@semyonhartov',
      embedUrl: '',
      icon: 'smart_display',
      description: '',
      sortOrder: 0,
    }),
    null,
  );
});

test('energy name and link description serializers round-trip cleanly and isUuid detects UUIDs', () => {
  const encoded = serializeEnergyName('Juster', 'Яблоко-ревень', '(1.337 - Я)');
  assert.deepEqual(parseEnergyName(encoded), {
    brand: 'Juster',
    name: 'Яблоко-ревень',
    note: '(1.337 - Я)',
  });

  const encodedLink = serializeLinkDescription('Кратко', 'Подробная заметка');
  assert.deepEqual(parseLinkDescription(encodedLink), {
    description: 'Кратко',
    details: 'Подробная заметка',
  });

  assert.equal(isUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isUuid('post-m3-expressive-launch'), false);
});

test('buildPostInsertRow always sets non-null ISO created_at matching seed post column keys', () => {
  const newRow = buildPostInsertRow({
    title: 'Новый пост',
    content: 'Текст поста',
    tags: ['Новости'],
    pollOptions: null,
    isPublished: true,
  });
  const seedRow = buildPostInsertRow({
    title: SEED_POSTS[0].title,
    content: SEED_POSTS[0].content,
    tags: SEED_POSTS[0].tags,
    pollOptions: SEED_POSTS[0].pollOptions,
    isPublished: SEED_POSTS[0].isPublished,
    createdAt: SEED_POSTS[0].createdAt,
  });

  assert.equal(typeof newRow.created_at, 'string');
  assert.ok(!Number.isNaN(Date.parse(newRow.created_at)), 'created_at is a valid ISO timestamp');
  assert.deepEqual(Object.keys(newRow).sort(), Object.keys(seedRow).sort());
});

test('selectPinnedProjects returns all pinned projects without silently slicing to 3', () => {
  const extended = [
    ...SEED_PROJECTS,
    {
      id: 'proj-4',
      title: 'Четвёртый проект',
      summary: 'Закреплённый проект',
      details: 'Подробности',
      tags: ['TypeScript'],
      status: 'in-progress',
      year: 2026,
      icon: 'rocket_launch',
      demoUrl: 'https://example.com',
      pinned: true,
    },
    {
      id: 'proj-5',
      title: 'Незакреплённый проект',
      summary: 'Скрыт на главной',
      details: 'Подробности',
      tags: ['Python'],
      status: 'completed',
      year: 2026,
      icon: 'code',
      pinned: false,
    },
  ];
  const pinned = selectPinnedProjects(extended);
  assert.equal(pinned.length, 4);
  assert.ok(pinned.some((p) => p.id === 'proj-4'));
  assert.ok(!pinned.some((p) => p.id === 'proj-5'));
});
