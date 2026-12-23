import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { errorMessage } from '../lib/api'
import { isHex, seasonAccent } from '../lib/color'
import { collectEntryLinks, getProviderMeta } from '../lib/providers'
import { downloadUserGroupPng } from '../lib/sharePng'
import {
  formatReleaseDate,
  formatShowAllPublications,
  formatTrackCount,
  groupTracksByAuthor,
  isDelegatedTrack,
  moveArrayItem,
  type TrackGroup,
} from '../lib/tracks'
import type { ThemeMode, Track } from '../lib/types'
import { Expandable } from './Expandable'
import {
  IconArrowDown,
  IconArrowUp,
  IconCheck,
  IconChevronDown,
  IconClose,
  IconDisc,
  IconDownload,
  IconEdit,
  IconExternal,
  IconGrip,
  IconHeart,
  IconListMusic,
  IconMusic,
  IconPlay,
  IconReorder,
  IconSparkle,
  IconTrash,
  IconZoom,
} from './Icons'
import { ScrollArea } from './ScrollArea'

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Web-only partial-collapse wrapper for individual users' publication lists with 2+ items.
 * - Shows the 1st publication completely + a partial preview (~half) of the 2nd publication
 *   behind a subtle translucent fade and clickable divider.
 * - Smoothly animates height on expand/collapse.
 * - Completely isolated from PNG exports (exports always read the full `TrackGroup` data directly).
 */
function CollapsibleGroupList({
  totalCount,
  expanded,
  forceExpanded,
  onToggle,
  listRef,
  children,
}: {
  totalCount: number
  expanded: boolean
  forceExpanded: boolean
  onToggle: () => void
  listRef: (node: HTMLUListElement | null) => void
  children: ReactNode
}) {
  const ulRef = useRef<HTMLUListElement | null>(null)
  const shellRef = useRef<HTMLDivElement | null>(null)
  const [previewHeight, setPreviewHeight] = useState<number | null>(null)
  const [animMaxHeight, setAnimMaxHeight] = useState<string | null>(null)
  const prevOpenRef = useRef<boolean | null>(null)

  const collapsible = totalCount >= 2
  const isOpen = !collapsible || expanded || forceExpanded

  const attachListRef = (node: HTMLUListElement | null) => {
    ulRef.current = node
    listRef(node)
  }

  const measurePreview = () => {
    const ul = ulRef.current
    const shell = shellRef.current
    if (!ul || !shell || totalCount < 2) {
      setPreviewHeight(null)
      return null
    }
    const rows = ul.querySelectorAll<HTMLLIElement>(':scope > li[data-entry-id]')
    if (rows.length < 2) {
      setPreviewHeight(null)
      return null
    }
    const second = rows[1]
    const shellRect = shell.getBoundingClientRect()
    const secondRect = second.getBoundingClientRect()
    const computed = secondRect.height > 0
      ? Math.max(96, Math.round((secondRect.top - shellRect.top) + secondRect.height * 0.56))
      : Math.max(96, Math.round(second.offsetTop + second.offsetHeight * 0.56))
    setPreviewHeight((prev) => (prev === computed ? prev : computed))
    return computed
  }

  useIsomorphicLayoutEffect(() => {
    const ul = ulRef.current
    if (!ul || !collapsible) {
      setPreviewHeight(null)
      setAnimMaxHeight(null)
      return
    }
    measurePreview()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      measurePreview()
    })
    ro.observe(ul)
    return () => ro.disconnect()
  }, [collapsible, totalCount])

  useIsomorphicLayoutEffect(() => {
    if (!collapsible) {
      prevOpenRef.current = true
      setAnimMaxHeight(null)
      return
    }
    const wasOpen = prevOpenRef.current
    prevOpenRef.current = isOpen
    if (wasOpen === null || wasOpen === isOpen) return

    const ul = ulRef.current
    const shell = shellRef.current
    if (!ul || !shell || prefersReducedMotion()) {
      setAnimMaxHeight(null)
      return
    }

    const collapsedPx = measurePreview() ?? previewHeight ?? 116
    const fullPx = Math.max(collapsedPx, Math.ceil(ul.scrollHeight))

    let raf = 0
    if (isOpen) {
      setAnimMaxHeight(`${collapsedPx}px`)
      void shell.offsetHeight
      raf = window.requestAnimationFrame(() => {
        setAnimMaxHeight(`${fullPx}px`)
      })
    } else {
      setAnimMaxHeight(`${fullPx}px`)
      void shell.offsetHeight
      raf = window.requestAnimationFrame(() => {
        setAnimMaxHeight(`${collapsedPx}px`)
      })
    }

    const timer = window.setTimeout(() => {
      setAnimMaxHeight(null)
    }, 290)

    return () => {
      if (raf) window.cancelAnimationFrame(raf)
      window.clearTimeout(timer)
    }
  }, [collapsible, isOpen])

  if (!collapsible) {
    return (
      <ul ref={attachListRef} className="tracks">
        {children}
      </ul>
    )
  }

  const shellStyle: CSSProperties | undefined =
    animMaxHeight !== null
      ? { maxHeight: animMaxHeight }
      : !isOpen
        ? { maxHeight: previewHeight ? `${previewHeight}px` : 'var(--group-collapsed-max, 118px)' }
        : undefined

  return (
    <div className={`group-tracks-wrap ${isOpen ? 'is-expanded' : 'is-collapsed'}`}>
      <div
        ref={shellRef}
        className={[
          'group-tracks-shell',
          isOpen ? 'is-expanded' : 'is-collapsed',
          animMaxHeight !== null && 'is-animating',
        ].filter(Boolean).join(' ')}
        data-collapsed={isOpen ? 'false' : 'true'}
        style={shellStyle}
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && e.propertyName === 'max-height') {
            setAnimMaxHeight(null)
          }
        }}
      >
        <ul ref={attachListRef} className="tracks">
          {children}
        </ul>

        {!isOpen && (
          <div className="group-fade-overlay" data-export-ignore="true">
            <button
              type="button"
              className="group-expand-bar"
              onClick={onToggle}
              aria-expanded={false}
            >
              <span>{formatShowAllPublications(totalCount)}</span>
              <IconChevronDown size={14} className="group-toggle-chevron" />
            </button>
          </div>
        )}
      </div>

      {isOpen && !forceExpanded && (
        <button
          type="button"
          className="group-collapse-bar"
          data-export-ignore="true"
          onClick={onToggle}
          aria-expanded={true}
        >
          <span>Свернуть</span>
          <IconChevronDown size={14} className="group-toggle-chevron is-up" />
        </button>
      )}
    </div>
  )
}

interface Props {
  date: string
  dayTitle?: string | null
  accentColor?: string | null
  mode?: ThemeMode
  tracks: Track[]
  userId: string | null
  isAdmin: boolean
  editingId: string | null
  removingId: string | null
  freshIds?: ReadonlySet<string>
  onLike: (id: string) => void
  onToggleEdit: (id: string | null) => void
  onRemove: (entry: Track) => void
  onOpenCover: (entry: Track) => void
  onSaveOrder?: (groupKey: string, orderedIds: string[]) => Promise<void>
  onNotify?: (message: string) => void
  renderEditor?: (entry: Track) => ReactNode
}

export function TrackFeed({
  date = '2026-12-14',
  dayTitle = null,
  accentColor = null,
  mode = 'light',
  tracks,
  userId,
  isAdmin,
  editingId,
  removingId,
  freshIds,
  onLike,
  onToggleEdit,
  onRemove,
  onOpenCover,
  onSaveOrder,
  onNotify,
  renderEditor,
}: Props) {
  const [expandedAlbums, setExpandedAlbums] = useState<Record<string, boolean>>({})
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})
  const [exportingGroup, setExportingGroup] = useState<string | null>(null)

  // Reorder state (scoped to a single author group at a time)
  const [reorderGroupKey, setReorderGroupKey] = useState<string | null>(null)
  const [draftOrder, setDraftOrder] = useState<string[]>([])
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const [savingOrder, setSavingOrder] = useState(false)

  const listRefs = useRef<Record<string, HTMLUListElement | null>>({})

  if (!tracks.length) {
    return <p className="muted empty-feed">Пока никто не добавил музыку в этот день.</p>
  }

  const groups = groupTracksByAuthor(tracks)
  const resolvedAccent = isHex(accentColor) ? accentColor : seasonAccent(date)

  function canManageGroup(group: TrackGroup): boolean {
    if (isAdmin) return true
    if (group.isDelegated) return false
    return Boolean(userId && group.userId && userId === group.userId)
  }

  function startReorder(group: TrackGroup) {
    onToggleEdit(null)
    setReorderGroupKey(group.key)
    const ids = group.entries.map((e) => e.id)
    setDraftOrder(ids)
    setSelectedOrderId(ids[0] ?? null)
    setDraggingId(null)
  }

  function cancelReorder() {
    setReorderGroupKey(null)
    setDraftOrder([])
    setDraggingId(null)
    setSelectedOrderId(null)
  }

  function moveByDelta(id: string, delta: number) {
    setDraftOrder((prev) => {
      const idx = prev.indexOf(id)
      if (idx === -1) return prev
      const target = idx + delta
      if (target < 0 || target >= prev.length) return prev
      return moveArrayItem(prev, idx, target)
    })
    setSelectedOrderId(id)
  }

  async function commitReorder(groupKey: string) {
    if (!onSaveOrder || savingOrder || !draftOrder.length) {
      cancelReorder()
      return
    }
    setSavingOrder(true)
    try {
      await onSaveOrder(groupKey, draftOrder)
      cancelReorder()
    } finally {
      setSavingOrder(false)
    }
  }

  function onHandlePointerDown(e: PointerEvent<HTMLButtonElement>, groupKey: string, id: string) {
    if (savingOrder || reorderGroupKey !== groupKey) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDraggingId(id)
    setSelectedOrderId(id)
  }

  function onHandlePointerMove(e: PointerEvent<HTMLButtonElement>, groupKey: string, id: string) {
    if (draggingId !== id || reorderGroupKey !== groupKey) return
    const listEl = listRefs.current[groupKey]
    if (!listEl) return

    const rows = Array.from(listEl.querySelectorAll<HTMLLIElement>('li[data-entry-id]'))
    if (rows.length < 2) return

    const y = e.clientY
    let targetIndex = rows.length - 1
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i].getBoundingClientRect()
      const mid = r.top + r.height / 2
      if (y < mid) {
        targetIndex = i
        break
      }
    }

    setDraftOrder((prev) => {
      const fromIndex = prev.indexOf(id)
      if (fromIndex === -1 || fromIndex === targetIndex) return prev
      return moveArrayItem(prev, fromIndex, targetIndex)
    })
  }

  function onHandlePointerEnd(e: PointerEvent<HTMLButtonElement>, id: string) {
    if (draggingId === id) {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* ignore */ }
      }
      setDraggingId(null)
    }
  }

  function onHandleKeyDown(e: KeyboardEvent<HTMLButtonElement>, id: string) {
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      moveByDelta(id, -1)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      moveByDelta(id, 1)
    }
  }

  async function exportGroupPng(group: TrackGroup) {
    if (exportingGroup) return
    setExportingGroup(group.key)
    try {
      await downloadUserGroupPng({
        date,
        dayTitle,
        group,
        accentColor: resolvedAccent,
        mode,
      })
      onNotify?.(`Подборка ${group.nickname} сохранена в PNG`)
    } catch (e) {
      onNotify?.(errorMessage(e, 'Не удалось экспортировать подборку в PNG'))
    } finally {
      setExportingGroup(null)
    }
  }

  return (
    <div className="author-groups">
      {groups.map((group) => {
        const isReordering = reorderGroupKey === group.key
        const manageable = canManageGroup(group)
        const canReorder = manageable && group.entries.length >= 2 && Boolean(onSaveOrder)
        const entryById = new Map(group.entries.map((e) => [e.id, e]))
        const orderedEntries = isReordering
          ? draftOrder.map((id) => entryById.get(id)).filter((x): x is Track => Boolean(x))
          : group.entries
        const hasEditingEntry = Boolean(editingId && group.entries.some((e) => e.id === editingId))
        const hasExpandedSecondaryAlbum = group.entries.slice(1).some((e) => Boolean(expandedAlbums[e.id]))
        const isGroupExpanded = Boolean(expandedGroups[group.key])
        const forceGroupExpanded = isReordering || hasEditingEntry || hasExpandedSecondaryAlbum

        return (
          <section
            className={`author-group ${isReordering ? 'is-reordering' : ''}`.trim()}
            key={group.key}
            data-group-card="true"
            data-accent={resolvedAccent}
            data-mode={mode}
            aria-label={`Публикации пользователя ${group.nickname}`}
          >
            <header className="author-header">
              <div className="author-identity">
                <strong className="author-name">{`От ${group.nickname}`}</strong>
                {group.isDelegated && (
                  <span
                    className="delegated-badge"
                    title={
                      group.submittedByNickname
                        ? `Добавлено администратором (${group.submittedByNickname}) от имени ${group.nickname}`
                        : `Добавлено администратором от имени ${group.nickname}`
                    }
                    aria-label="Добавлено администратором по заявке другого пользователя"
                  >
                    <IconSparkle size={11} />
                    <span>по заявке</span>
                  </span>
                )}
              </div>

              <div className="author-header-actions" data-export-ignore="true">
                {isReordering ? (
                  <>
                    <button
                      type="button"
                      className="chip-btn reorder-save-btn"
                      onClick={() => void commitReorder(group.key)}
                      disabled={savingOrder}
                      title="Сохранить порядок треков"
                      aria-label="Сохранить порядок треков"
                    >
                      <IconCheck size={14} />
                      <span>{savingOrder ? 'Сохраняем…' : 'Сохранить'}</span>
                    </button>
                    <button
                      type="button"
                      className="action-icon-btn"
                      onClick={cancelReorder}
                      disabled={savingOrder}
                      title="Отменить изменение порядка"
                      aria-label="Отменить изменение порядка"
                    >
                      <IconClose size={15} />
                    </button>
                  </>
                ) : (
                  <>
                    {canReorder && (
                      <button
                        type="button"
                        className="action-icon-btn"
                        onClick={() => startReorder(group)}
                        title="Изменить порядок треков"
                        aria-label={`Изменить порядок треков (${group.nickname})`}
                      >
                        <IconReorder size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="action-icon-btn"
                      onClick={() => void exportGroupPng(group)}
                      disabled={exportingGroup === group.key}
                      title={`Скачать подборку ${group.nickname} в PNG`}
                      aria-label={`Скачать подборку ${group.nickname} в PNG`}
                    >
                      <IconDownload size={15} />
                    </button>
                  </>
                )}
              </div>
            </header>

            <CollapsibleGroupList
              totalCount={orderedEntries.length}
              expanded={isGroupExpanded}
              forceExpanded={forceGroupExpanded}
              onToggle={() => setExpandedGroups((prev) => ({ ...prev, [group.key]: !prev[group.key] }))}
              listRef={(node) => { listRefs.current[group.key] = node }}
            >
              {orderedEntries.map((t, index) => {
                const isAlbum = t.kind === 'album'
                const isVideo = !isAlbum && t.link_type === 'video'
                const delegated = isDelegatedTrack(t)
                const canManage = isAdmin || (!delegated && Boolean(userId) && userId === t.user_id)
                const albumCount = isAlbum ? formatTrackCount(t.track_count ?? t.album_tracks?.length) : null
                const releaseLabel = isAlbum ? formatReleaseDate(t.release_date) : null
                const metaParts = [
                  t.artist || 'Исполнитель не указан',
                  releaseLabel,
                  albumCount,
                ].filter(Boolean)
                const entryLinks = collectEntryLinks(t)
                const primaryProviderMeta = getProviderMeta(entryLinks.primary.provider)
                const hasAdditionalLinks = entryLinks.additional.length > 0
                const hasTracklist = !isReordering && isAlbum && Array.isArray(t.album_tracks) && t.album_tracks.length > 0
                const tracklistOpen = Boolean(expandedAlbums[t.id])
                const isFresh = Boolean(freshIds?.has(t.id))
                const isRemoving = removingId === t.id
                const isDragging = draggingId === t.id
                const isSelectedOrder = isReordering && selectedOrderId === t.id

                return (
                  <li
                    data-entry-id={t.id}
                    className={[
                      'track',
                      isAlbum && 'is-album',
                      isFresh && 'is-fresh',
                      isRemoving && 'is-removing',
                      isReordering && 'is-reorder-row',
                      isDragging && 'is-dragging',
                      isSelectedOrder && 'is-selected-order',
                    ].filter(Boolean).join(' ')}
                    key={t.id}
                  >
                    {isReordering && (
                      <button
                        type="button"
                        className="drag-handle"
                        data-export-ignore="true"
                        title="Перетащите или используйте стрелки ↑/↓ для изменения позиции"
                        aria-label={`Переместить «${t.title}» (позиция ${index + 1} из ${orderedEntries.length})`}
                        onFocus={() => setSelectedOrderId(t.id)}
                        onKeyDown={(e) => onHandleKeyDown(e, t.id)}
                        onPointerDown={(e) => onHandlePointerDown(e, group.key, t.id)}
                        onPointerMove={(e) => onHandlePointerMove(e, group.key, t.id)}
                        onPointerUp={(e) => onHandlePointerEnd(e, t.id)}
                        onPointerCancel={(e) => onHandlePointerEnd(e, t.id)}
                      >
                        <IconGrip size={16} />
                        <span className="order-index">{index + 1}</span>
                      </button>
                    )}

                    {t.cover_url ? (
                      isReordering ? (
                        <span className={['cover-static', isAlbum && 'is-album'].filter(Boolean).join(' ')}>
                          <img
                            className="cover"
                            src={t.cover_url}
                            alt=""
                            width={isAlbum ? 46 : 44}
                            height={isAlbum ? 46 : 44}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                          />
                        </span>
                      ) : (
                        <button
                          type="button"
                          className={['cover-btn', isAlbum && 'is-album'].filter(Boolean).join(' ')}
                          onClick={() => onOpenCover(t)}
                          title="Открыть обложку на весь экран"
                          aria-label={`Показать обложку «${t.title}» на весь экран`}
                        >
                          <img
                            className="cover"
                            src={t.cover_url}
                            alt=""
                            width={isAlbum ? 46 : 44}
                            height={isAlbum ? 46 : 44}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                          />
                          <span className="cover-zoom" data-export-ignore="true" aria-hidden="true">
                            <IconZoom size={14} />
                          </span>
                        </button>
                      )
                    ) : (
                      <span className={['cover', 'cover-empty', isAlbum && 'is-album'].filter(Boolean).join(' ')} aria-hidden="true">
                        {isAlbum ? <IconDisc size={18} /> : <IconMusic size={17} />}
                      </span>
                    )}

                    <div className="pick-text">
                      {(isAlbum || isVideo) && (
                        <span className="entry-badges">
                          {isAlbum && <span className="entry-kind-badge">Альбом</span>}
                          {isVideo && (
                            <span className="entry-video-badge">
                              <IconPlay size={9} />
                              <span>Видео</span>
                            </span>
                          )}
                        </span>
                      )}
                      {isReordering ? (
                        <span className="entry-title-static">{t.title}</span>
                      ) : (
                        <a
                          className="entry-title-link"
                          href={t.external_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Открыть в ${primaryProviderMeta.label}`}
                        >
                          <span className="entry-title-text">{t.title}</span>
                          <span className="entry-ext-icon" data-export-ignore="true" aria-hidden="true">
                            <IconExternal size={13} />
                          </span>
                        </a>
                      )}
                      <small className="entry-meta">{metaParts.join(' · ')}</small>
                      {!isReordering && (hasAdditionalLinks || entryLinks.primary.provider !== 'yandex_music') && (
                        <div className="entry-links-row" data-export-ignore="true" aria-label="Ссылки на музыкальные платформы">
                          <span
                            className={`platform-origin-label ${primaryProviderMeta.badgeClass}`}
                            title={`Основная ссылка в названии: ${primaryProviderMeta.label}`}
                          >
                            {primaryProviderMeta.shortLabel}
                          </span>
                          {entryLinks.additional.map((link) => {
                            const pm = getProviderMeta(link.provider)
                            const isSearch = link.link_type === 'search' || link.verification_status === 'search_shortcut'
                            const label = isSearch ? `Поиск: ${pm.shortLabel}` : pm.shortLabel
                            return (
                              <a
                                key={link.url}
                                className={`platform-link-pill ${pm.badgeClass}`}
                                href={link.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={isSearch ? `Поиск в ${pm.label}` : `Открыть в ${pm.label}`}
                              >
                                <span>{label}</span>
                                <IconExternal size={10} />
                              </a>
                            )
                          })}
                        </div>
                      )}
                    </div>

                    <span className="track-actions" data-export-ignore="true">
                      {isReordering ? (
                        <>
                          <button
                            type="button"
                            className="action-icon-btn"
                            disabled={index === 0 || savingOrder}
                            onClick={() => moveByDelta(t.id, -1)}
                            title="Переместить выше"
                            aria-label={`Переместить «${t.title}» выше`}
                          >
                            <IconArrowUp size={15} />
                          </button>
                          <button
                            type="button"
                            className="action-icon-btn"
                            disabled={index === orderedEntries.length - 1 || savingOrder}
                            onClick={() => moveByDelta(t.id, 1)}
                            title="Переместить ниже"
                            aria-label={`Переместить «${t.title}» ниже`}
                          >
                            <IconArrowDown size={15} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={`chip-btn like-btn ${t.liked ? 'on' : ''}`}
                            onClick={() => onLike(t.id)}
                            aria-pressed={t.liked}
                            title={t.liked ? 'Убрать лайк' : 'Поставить лайк'}
                            aria-label={`Лайк (${t.like_count})`}
                          >
                            <span className="like-heart" aria-hidden="true">
                              <IconHeart size={13} filled={t.liked} />
                            </span>
                            <span>{t.like_count}</span>
                          </button>

                          {hasTracklist && (
                            <button
                              type="button"
                              className={`action-icon-btn ${tracklistOpen ? 'on' : ''}`}
                              aria-expanded={tracklistOpen}
                              title={tracklistOpen ? 'Скрыть треклист альбома' : 'Показать треклист альбома'}
                              aria-label={tracklistOpen ? 'Скрыть треклист альбома' : 'Показать треклист альбома'}
                              onClick={() => setExpandedAlbums((prev) => ({ ...prev, [t.id]: !prev[t.id] }))}
                            >
                              <IconListMusic size={15} />
                            </button>
                          )}

                          {canManage && (
                            <button
                              type="button"
                              className={`action-icon-btn ${editingId === t.id ? 'on' : ''}`}
                              onClick={() => onToggleEdit(editingId === t.id ? null : t.id)}
                              title={isAlbum ? 'Изменить альбом' : 'Изменить трек'}
                              aria-label={isAlbum ? 'Изменить альбом' : 'Изменить трек'}
                            >
                              <IconEdit size={15} />
                            </button>
                          )}
                          {canManage && (
                            <button
                              type="button"
                              className="action-icon-btn danger"
                              onClick={() => onRemove(t)}
                              title={isAlbum ? 'Удалить альбом' : 'Удалить трек'}
                              aria-label={isAlbum ? 'Удалить альбом' : 'Удалить трек'}
                            >
                              <IconTrash size={15} />
                            </button>
                          )}
                        </>
                      )}
                    </span>

                    {hasTracklist && (
                      <Expandable
                        open={tracklistOpen}
                        className="track-expand-row"
                        innerClassName="track-expand-inner"
                      >
                        {tracklistOpen ? (
                          <ScrollArea className="subtracks-scroll" data-export-ignore="true">
                            <ol className="album-subtracks">
                              {t.album_tracks!.map((st, idx) => (
                                <li key={`${st.external_url}-${idx}`}>
                                  <span className="subtrack-num">{idx + 1}.</span>
                                  <a href={st.external_url} target="_blank" rel="noopener noreferrer" className="subtrack-link">
                                    <span className="subtrack-title">{st.title}</span>
                                    {st.artist && st.artist !== t.artist && <small> — {st.artist}</small>}
                                    <span className="entry-ext-icon" aria-hidden="true">
                                      <IconExternal size={11} />
                                    </span>
                                  </a>
                                </li>
                              ))}
                            </ol>
                          </ScrollArea>
                        ) : null}
                      </Expandable>
                    )}

                    {renderEditor && (
                      <Expandable
                        open={!isReordering && editingId === t.id}
                        className="track-expand-row"
                        innerClassName="track-expand-inner"
                      >
                        {!isReordering && editingId === t.id ? (
                          <div className="track-edit" data-export-ignore="true">
                            {renderEditor(t)}
                          </div>
                        ) : null}
                      </Expandable>
                    )}
                  </li>
                )
              })}
            </CollapsibleGroupList>
          </section>
        )
      })}
    </div>
  )
}
