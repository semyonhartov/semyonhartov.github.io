import { isHex } from '../lib/color'
import { Collapsible } from './Collapsible'
import { Expandable } from './Expandable'
import { IconSliders } from './Icons'

export interface DayDraft { title: string; description: string; icon: string; color: string }

const ICONS = ['🎄', '🎁', '⭐', '❄️', '🔥', '💿', '🎧', '🎸', '🎹', '🎤', '🥁', '🎷', '💜', '🌙', '☀️', '🎉']
const COLORS = ['#4f98bf', '#4f9a6b', '#c27a2c', '#b86a52', '#c4506f', '#7a5fc4', '#2f8f8f', '#6b7280']

interface Props {
  draft: DayDraft
  fallbackColor: string
  busy: boolean
  error: string
  onChange: (next: DayDraft) => void
  onSave: () => void
  onRandomTheme: () => void
}

export function DayEditor({ draft, fallbackColor, busy, error, onChange, onSave, onRandomTheme }: Props) {
  const set = (patch: Partial<DayDraft>) => onChange({ ...draft, ...patch })
  return (
    <Collapsible
      title="Редактор дня"
      subtitle="Тема, иконка и цвет акцента"
      badge="admin"
      icon={<IconSliders size={16} />}
      className="editor"
    >
      <form className="compact-stack" onSubmit={(e) => { e.preventDefault(); onSave() }}>
        <label className="field"><span>Тема</span>
          <input value={draft.title} maxLength={120} required onChange={(e) => set({ title: e.target.value })} /></label>
        <label className="field"><span>Описание</span>
          <input value={draft.description} maxLength={500} onChange={(e) => set({ description: e.target.value })} /></label>

        <fieldset className="field">
          <legend>Иконка вместо числа</legend>
          <div className="swatches">
            <button type="button" className={`swatch ${!draft.icon ? 'on' : ''}`} onClick={() => set({ icon: '' })} aria-label="Без иконки" title="Без иконки">№</button>
            {ICONS.map((i) => <button type="button" key={i} className={`swatch ${draft.icon === i ? 'on' : ''}`} onClick={() => set({ icon: i })} aria-label={`Иконка ${i}`}>{i}</button>)}
            <input className="icon-input" value={draft.icon} maxLength={12} placeholder="своя" aria-label="Своя иконка" onChange={(e) => set({ icon: e.target.value })} />
          </div>
        </fieldset>

        <fieldset className="field">
          <legend>Цвет акцента</legend>
          <div className="swatches">
            <button type="button" className={`swatch ${!draft.color ? 'on' : ''}`} onClick={() => set({ color: '' })} title="Цвет по умолчанию (по сезону)" aria-label="Цвет по умолчанию">∅</button>
            {COLORS.map((c) => <button type="button" key={c} className={`swatch color ${draft.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => set({ color: c })} aria-label={`Цвет ${c}`} />)}
            <input type="color" className="color-input" value={isHex(draft.color) ? draft.color : fallbackColor} onChange={(e) => set({ color: e.target.value })} aria-label="Выбрать цвет" />
          </div>
        </fieldset>

        <Expandable open={Boolean(error)}>
          {error ? <p className="alert" role="alert">{error}</p> : null}
        </Expandable>
        <div className="btn-row">
          <button className="btn primary" disabled={busy}>{busy ? 'Сохраняем…' : 'Сохранить день'}</button>
          <button type="button" className="btn" disabled={busy} onClick={onRandomTheme}>Случайная тема</button>
        </div>
      </form>
    </Collapsible>
  )
}
