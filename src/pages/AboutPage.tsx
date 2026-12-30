import { useContent } from '../shared/content/ContentProvider';
import { SITE } from '../shared/data/site';
import { BentoExpandCard } from '../shared/ui/BentoExpandCard';
import { Icon } from '../shared/ui/Icon';

export function AboutPage() {
  const { platforms, setupGroups } = useContent();

  return (
    <div className="flex flex-col gap-6">
      {/* Author Bio Summary */}
      <section className="rounded-m3-lg border border-outline-variant bg-surface-container-low p-5 sm:p-6">
        <h1 className="m-0 font-display text-2xl font-bold text-on-surface sm:text-3xl">
          О себе
        </h1>
        <p className="mt-2.5 m-0 max-w-[64ch] text-sm leading-relaxed text-on-surface-variant sm:text-base">
          Меня зовут {SITE.author}. Учусь на 4 курсе ФИИТ в Алтайском государственном университете
          (Барнаул), занимаюсь разработкой (C++, Python, SQL, веб-инструменты), люблю хороший звук,
          фото и видео, а в Telegram-канале @mybgstrat веду заметки и рейтинг энергетиков.
        </p>
      </section>

      {/* Platforms section (compact, unobtrusive quick-access blocks) */}
      <section className="flex flex-col gap-3.5" aria-labelledby="about-platforms-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="about-platforms-heading"
            className="m-0 font-display text-lg font-semibold text-on-surface sm:text-xl"
          >
            Платформы и контакты
          </h2>
          <span className="text-xs text-on-surface-variant">
            {platforms.length} площадок
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {platforms.map((platform) => (
            <a
              key={platform.id}
              href={platform.url}
              target={platform.url.startsWith('mailto:') ? undefined : '_blank'}
              rel={platform.url.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
              className="flex min-h-[68px] min-w-0 items-center gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low px-4 py-3 transition-[background-color,border-radius] duration-150 hover:bg-surface-container active:rounded-m3-md"
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-md bg-secondary-container text-on-secondary-container">
                <Icon name={platform.icon} size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-on-surface">
                  {platform.name}
                </span>
                <span className="block truncate text-xs text-on-surface-variant">
                  {platform.username}
                </span>
                {platform.description && (
                  <span className="mt-0.5 block truncate text-xs text-on-surface-variant opacity-85">
                    {platform.description}
                  </span>
                )}
              </span>
              <Icon name="open_in_new" size={17} className="shrink-0 text-on-surface-variant" />
            </a>
          ))}
        </div>
      </section>

      {/* Setup section — M3 Expressive In-place Bento Expand */}
      <section className="flex flex-col gap-3.5" aria-labelledby="about-setup-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="about-setup-heading"
            className="m-0 font-display text-lg font-semibold text-on-surface sm:text-xl"
          >
            Сетап и рабочее окружение
          </h2>
          <span className="text-xs text-on-surface-variant">
            Нажмите на категорию для раскрытия
          </span>
        </div>

        <div className="flex flex-col gap-3">
          {setupGroups.map((group, index) => (
            <BentoExpandCard
              key={group.id}
              title={group.category}
              subtitle={group.summary}
              badge={`${group.items.length} поз.`}
              icon={group.icon}
              defaultExpanded={index === 0}
            >
              <dl className="m-0 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((item) => (
                  <div
                    key={item.label}
                    className="flex min-w-0 flex-col gap-1 rounded-m3-md bg-surface-container-low p-3"
                  >
                    <dt className="text-xs text-on-surface-variant">{item.label}</dt>
                    <dd className="m-0 break-words text-sm font-medium text-on-surface">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </BentoExpandCard>
          ))}
        </div>
      </section>
    </div>
  );
}
