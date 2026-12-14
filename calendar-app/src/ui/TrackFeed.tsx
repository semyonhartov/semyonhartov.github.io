import { useState, type ReactNode } from 'react'
import { formatReleaseDate, formatTrackCount, groupTracksByAuthor, isDelegatedTrack } from '../lib/tracks'
import type { Track } from '../lib/types'

interface Props {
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
  renderEditor?: (entry: Track) => ReactNode
}

export function TrackFeed({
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
  renderEditor,
}: Props) {
  const [expandedAlbums, setExpandedAlbums] = useState<Record<string, boolean>>({})

  if (!tracks.length) {
    return <p className="muted empty-feed">Пока никто не добавил музыку в этот день.</p>
  }

  const groups = groupTracksByAuthor(tracks)

  return (
    <div className="author-groups">
      {groups.map((group) => (
        <section className="author-group" key={group.key} aria-label={`Публикации пользователя ${group.nickname}`}>
          <header className="author-header">
            <span className="author-avatar" aria-hidden="true">
              {group.nickname.replace(/^@/, '').slice(0, 1).toUpperCase() || '♫'}
            </span>
            <strong className="author-name">{group.nickname}</strong>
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
                <span aria-hidden="true">✦</span>
                <span>по заявке</span>
              </span>
            )}
          </header>

          <ul className="tracks">
            {group.entries.map((t) => {
              const isAlbum = t.kind === 'album'
              const delegated = isDelegatedTrack(t)
              const canManage = isAdmin || (!delegated && Boolean(userId) && userId === t.user_id)
              const albumCount = isAlbum ? formatTrackCount(t.track_count ?? t.album_tracks?.length) : null
              const releaseLabel = isAlbum ? formatReleaseDate(t.release_date) : null
              const metaParts = [
                t.artist || 'Исполнитель не указан',
                releaseLabel,
                albumCount,
              ].filter(Boolean)
              const hasTracklist = isAlbum && Array.isArray(t.album_tracks) && t.album_tracks.length > 0
              const tracklistOpen = Boolean(expandedAlbums[t.id])
              const isFresh = Boolean(freshIds?.has(t.id))
              const isRemoving = removingId === t.id

              return (
                <li
                  className={[
                    'track',
                    isAlbum && 'is-album',
                    isFresh && 'is-fresh',
                    isRemoving && 'is-removing',
                  ].filter(Boolean).join(' ')}
                  key={t.id}
                >
                  {t.cover_url ? (
                    <button
                      type="button"
                      className={['cover-btn', isAlbum && 'is-album'].filter(Boolean).join(' ')}
                      onClick={() => onOpenCover(t)}
                      aria-label={`Показать обложку «${t.title}» на весь экран`}
                    >
                      <img className="cover" src={t.cover_url} alt="" loading="lazy" referrerPolicy="no-referrer" />
                      <span className="cover-zoom" aria-hidden="true">⤢</span>
                    </button>
                  ) : (
                    <span className={['cover', 'cover-empty', isAlbum && 'is-album'].filter(Boolean).join(' ')} aria-hidden="true">
                      {isAlbum ? '💿' : '♫'}
                    </span>
                  )}

                  <div className="pick-text">
                    {isAlbum && (
                      <span className="entry-badges">
                        <span className="entry-kind-badge">Альбом</span>
                      </span>
                    )}
                    <a
                      className="entry-title-link"
                      href={t.external_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span className="entry-title-text">{t.title}</span>
                      <span className="entry-ext-icon" aria-hidden="true">↗</span>
                    </a>
                    <small className="entry-meta">{metaParts.join(' · ')}</small>
                  </div>

                  <span className="track-actions">
                    <button
                      type="button"
                      className={`chip-btn like-btn ${t.liked ? 'on' : ''}`}
                      onClick={() => onLike(t.id)}
                      aria-pressed={t.liked}
                      aria-label={`Лайк (${t.like_count})`}
                    >
                      <span className="like-heart" aria-hidden="true">{t.liked ? '♥' : '♡'}</span> {t.like_count}
                    </button>

                    {hasTracklist && (
                      <button
                        type="button"
                        className={`chip-btn ${tracklistOpen ? 'on' : ''}`}
                        aria-expanded={tracklistOpen}
                        onClick={() => setExpandedAlbums((prev) => ({ ...prev, [t.id]: !prev[t.id] }))}
                      >
                        Треки {tracklistOpen ? '▴' : '▾'}
                      </button>
                    )}

                    {canManage && (
                      <button
                        type="button"
                        className={`chip-btn ${editingId === t.id ? 'on' : ''}`}
                        onClick={() => onToggleEdit(editingId === t.id ? null : t.id)}
                        aria-label={isAlbum ? 'Изменить альбом' : 'Изменить трек'}
                      >
                        Изменить
                      </button>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        className="chip-btn danger"
                        onClick={() => onRemove(t)}
                        aria-label={isAlbum ? 'Удалить альбом' : 'Удалить трек'}
                      >
                        Удалить
                      </button>
                    )}
                  </span>

                  {hasTracklist && tracklistOpen && (
                    <ol className="album-subtracks">
                      {t.album_tracks!.map((st, idx) => (
                        <li key={`${st.external_url}-${idx}`}>
                          <span className="subtrack-num">{idx + 1}.</span>
                          <a href={st.external_url} target="_blank" rel="noopener noreferrer" className="subtrack-link">
                            <span>{st.title}</span>
                            {st.artist && st.artist !== t.artist && <small> — {st.artist}</small>}
                            <span className="entry-ext-icon" aria-hidden="true">↗</span>
                          </a>
                        </li>
                      ))}
                    </ol>
                  )}

                  {editingId === t.id && renderEditor && (
                    <div className="track-edit">
                      {renderEditor(t)}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
