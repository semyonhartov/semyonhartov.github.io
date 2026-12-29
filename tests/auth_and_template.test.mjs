import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSiteAuthErrorRu,
  getSiteAuthRedirectUrl,
  normalizeUserProfile,
  resolveTemplateRouteAccess,
  validateAvatarUrlInput,
  validateUsernameInput,
} from '../src/shared/auth/authHelpers.ts';

test('normalizeUserProfile supports live TrackAdvent profiles (nickname, is_admin) and extended columns', () => {
  const baseUser = {
    id: 'u-1',
    email: 'owner@hartov.ru',
    email_confirmed_at: '2026-01-01T00:00:00Z',
    new_email: undefined,
    user_metadata: {
      avatar_url: 'https://hartov.ru/avatar.png',
      theme_preference: 'dark',
      notifications_enabled: false,
    },
  };

  const fromLegacyAdmin = normalizeUserProfile(
    baseUser,
    { nickname: 'semyon', is_admin: true },
    false,
  );
  assert.equal(fromLegacyAdmin.role, 'admin');
  assert.equal(fromLegacyAdmin.username, 'semyon');
  assert.equal(fromLegacyAdmin.nickname, 'semyon');
  assert.equal(fromLegacyAdmin.avatarUrl, 'https://hartov.ru/avatar.png');
  assert.equal(fromLegacyAdmin.themePreference, 'dark');
  assert.equal(fromLegacyAdmin.notificationsEnabled, false);
  assert.equal(fromLegacyAdmin.emailVerified, true);

  const fromRpcAdmin = normalizeUserProfile(
    { ...baseUser, email_confirmed_at: undefined, user_metadata: {} },
    null,
    true,
  );
  assert.equal(fromRpcAdmin.role, 'admin');
  assert.equal(fromRpcAdmin.emailVerified, false);
  assert.equal(fromRpcAdmin.notificationsEnabled, true);

  const regularUser = normalizeUserProfile(
    { ...baseUser, user_metadata: { preferred_username: 'guest_dev' } },
    { role: 'user', is_admin: false },
    false,
  );
  assert.equal(regularUser.role, 'user');
  assert.equal(regularUser.username, 'guest_dev');
});

test('validateUsernameInput and validateAvatarUrlInput enforce safe rules', () => {
  assert.equal(validateUsernameInput('semyon_hartov'), null);
  assert.equal(validateUsernameInput('Семён99'), null);
  assert.ok(validateUsernameInput('ab'));
  assert.ok(validateUsernameInput('_bad'));
  assert.ok(validateUsernameInput('bad__nick'));
  assert.ok(validateUsernameInput('bad nick'));

  assert.equal(validateAvatarUrlInput(''), null);
  assert.equal(validateAvatarUrlInput('https://example.com/pic.png'), null);
  assert.ok(validateAvatarUrlInput('javascript:alert(1)'));
  assert.ok(validateAvatarUrlInput('not-a-url'));
});

test('getSiteAuthRedirectUrl returns canonical https://hartov.ru URL in prod and preserves local origin', () => {
  assert.equal(
    getSiteAuthRedirectUrl({ hostname: 'hartov.ru', origin: 'https://hartov.ru', pathname: '/news' }),
    'https://hartov.ru/news',
  );
  assert.equal(
    getSiteAuthRedirectUrl({
      hostname: 'www.hartov.ru',
      origin: 'https://www.hartov.ru',
      pathname: '/projects',
    }),
    'https://hartov.ru/projects',
  );
  assert.equal(
    getSiteAuthRedirectUrl({
      hostname: 'localhost',
      origin: 'http://localhost:5173',
      pathname: '/_template',
    }),
    'http://localhost:5173/_template',
  );
});

test('resolveTemplateRouteAccess blocks guests immediately in prod, waits for stored session, and allows dev/admin', () => {
  assert.equal(
    resolveTemplateRouteAccess({ isDev: true, authLoading: false, hasStoredSession: false, role: null }),
    'allow',
  );
  assert.equal(
    resolveTemplateRouteAccess({ isDev: false, authLoading: true, hasStoredSession: false, role: null }),
    'redirect',
  );
  assert.equal(
    resolveTemplateRouteAccess({ isDev: false, authLoading: true, hasStoredSession: true, role: null }),
    'wait',
  );
  assert.equal(
    resolveTemplateRouteAccess({ isDev: false, authLoading: false, hasStoredSession: true, role: 'user' }),
    'redirect',
  );
  assert.equal(
    resolveTemplateRouteAccess({ isDev: false, authLoading: false, hasStoredSession: true, role: 'admin' }),
    'allow',
  );
});

test('formatSiteAuthErrorRu translates common Supabase Auth errors', () => {
  assert.match(formatSiteAuthErrorRu('Invalid login credentials'), /Неверный email или пароль/);
  assert.match(formatSiteAuthErrorRu('Email not confirmed'), /не подтверждён/);
  assert.match(formatSiteAuthErrorRu('User already registered'), /уже зарегистрирован/);
});
