import { Link } from 'react-router-dom';
import { useAuth } from '../shared/auth/AuthProvider';
import { Icon } from '../shared/ui/Icon';

export function AdminPlaceholderPage() {
  const { isAdmin, userProfile, openAuthModal } = useAuth();

  return (
    <section className="flex flex-col items-start gap-4 rounded-m3-lg border border-outline-variant bg-surface-container-low p-6">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-m3-md bg-tertiary-container text-on-tertiary-container">
        <Icon name="admin_panel_settings" size={22} />
      </span>
      <h1 className="m-0 font-display text-xl font-bold text-on-surface sm:text-2xl">
        Админ-панель
      </h1>
      <p className="m-0 max-w-[54ch] text-sm text-on-surface-variant">
        {isAdmin
          ? 'Доступ администратора подтверждён. Полноценный CRUD-интерфейс для управления постами, энергетиками, ссылками и блоками сайта будет подключён на Этапе 4.'
          : 'Раздел доступен только владельцу сайта (role === "admin").'}
      </p>

      <div className="flex flex-wrap gap-2.5">
        {!userProfile && (
          <button
            type="button"
            onClick={openAuthModal}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full bg-primary px-5 text-sm font-medium text-on-primary"
          >
            <Icon name="login" size={18} />
            <span>Войти</span>
          </button>
        )}
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full bg-secondary-container px-5 text-sm font-medium text-on-secondary-container"
        >
          <Icon name="home" size={18} />
          <span>На главную</span>
        </Link>
      </div>
    </section>
  );
}
