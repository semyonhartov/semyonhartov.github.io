import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  classifyLoginIdentifier,
  formatSiteAuthErrorRu,
  getSiteAuthRedirectUrl,
  normalizeOtpCode,
  normalizeUserProfile,
  resolveTemplateRouteAccess,
  validateAvatarUrlInput,
  validateEmailInput,
  validateOtpCodeInput,
  validateUsernameInput,
} from '../src/shared/auth/authHelpers.ts';

const ROOT = new URL('..', import.meta.url).pathname;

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
    { ...baseUser, user_metadata: { nickname: 'meloman_42', preferred_username: 'guest_dev' } },
    { role: 'user', is_admin: false },
    false,
  );
  assert.equal(regularUser.role, 'user');
  assert.equal(regularUser.username, 'meloman_42');
  assert.equal(regularUser.nickname, null);
});

test('validateUsernameInput and validateAvatarUrlInput enforce safe rules including reserved nicknames', () => {
  assert.equal(validateUsernameInput('music_lover'), null);
  assert.equal(validateUsernameInput('Семён99'), null);
  assert.ok(validateUsernameInput('ab'));
  assert.ok(validateUsernameInput('_bad'));
  assert.ok(validateUsernameInput('bad__nick'));
  assert.ok(validateUsernameInput('bad nick'));
  assert.match(validateUsernameInput('admin') ?? '', /зарезервирован/);
  assert.match(validateUsernameInput('semyon_hartov') ?? '', /зарезервирован/);
  assert.match(validateUsernameInput('https_test') ?? '', /ссылка/);

  assert.equal(validateAvatarUrlInput(''), null);
  assert.equal(validateAvatarUrlInput('https://example.com/pic.png'), null);
  assert.ok(validateAvatarUrlInput('javascript:alert(1)'));
  assert.ok(validateAvatarUrlInput('not-a-url'));
});

test('classifyLoginIdentifier, validateEmailInput, and OTP helpers cover email, nickname, and pasted codes', () => {
  assert.deepEqual(classifyLoginIdentifier(' user@hartov.ru '), {
    kind: 'email',
    value: 'user@hartov.ru',
  });
  assert.deepEqual(classifyLoginIdentifier('meloman_42'), {
    kind: 'nickname',
    value: 'meloman_42',
  });
  assert.deepEqual(classifyLoginIdentifier('_legacy_nick'), {
    kind: 'nickname',
    value: '_legacy_nick',
  });
  assert.equal(classifyLoginIdentifier('').kind, 'invalid');
  assert.equal(classifyLoginIdentifier('bad@').kind, 'invalid');
  assert.equal(classifyLoginIdentifier('ab').kind, 'invalid');

  assert.equal(validateEmailInput('test@example.com'), null);
  assert.ok(validateEmailInput('not-an-email'));

  assert.equal(normalizeOtpCode('123 456'), '123456');
  assert.equal(normalizeOtpCode('1234-5678'), '12345678');
  assert.equal(validateOtpCodeInput('123 456'), null);
  assert.equal(validateOtpCodeInput('12345678'), null);
  assert.ok(validateOtpCodeInput('12345'));
  assert.ok(validateOtpCodeInput('12ab56'));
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

test('formatSiteAuthErrorRu translates common Supabase Auth & OTP errors', () => {
  assert.match(formatSiteAuthErrorRu('Invalid login credentials'), /Неверный email, никнейм или пароль/);
  assert.match(formatSiteAuthErrorRu('Email not confirmed'), /не подтверждён/);
  assert.match(formatSiteAuthErrorRu('User already registered'), /уже зарегистрирован/);
  assert.match(formatSiteAuthErrorRu('Token has expired or is invalid'), /Код подтверждения неверен или устарел/);
});

test('AuthModal avoids Framer Motion AnimatePresence/layoutId stuck-overlay traps and disables native required tooltips', () => {
  const modalSrc = fs.readFileSync(path.join(ROOT, 'src/shared/auth/AuthModal.tsx'), 'utf8');
  assert.doesNotMatch(modalSrc, /AnimatePresence/);
  assert.doesNotMatch(modalSrc, /layoutId/);
  assert.match(modalSrc, /noValidate/);
  assert.match(modalSrc, /one-time-code/);
});
