import { useEffect, useMemo, useState } from 'react'
import { fromHash, moscowToday } from '../lib/date'
import { configured, supabase } from '../lib/supabase'

const MONTHS = ['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь']
const WEEKDAYS = ['ПН','ВТ','СР','ЧТ','ПТ','СБ','ВС']
type ThemeMode = 'light' | 'dark'

export default function App() {
  const [month, setMonth] = useState(() => { const [y,m] = moscowToday().split('-').map(Number); return new Date(y, m - 1, 1) })
  const [startDate, setStartDate] = useState('2026-12-01')
  const [calendarDays, setCalendarDays] = useState<Record<string,any>>({})
  const [selected, setSelected] = useState<string | null>(() => fromHash())
  const [notice, setNotice] = useState('')
  const [mode, setMode] = useState<ThemeMode>(() => { const saved=localStorage.getItem('trackadvent-theme') as ThemeMode|null; return saved==='light'||saved==='dark'?saved:(document.documentElement.dataset.theme==='dark'?'dark':document.documentElement.dataset.theme==='light'?'light':matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light') })
  const [session, setSession] = useState<any>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [authError, setAuthError] = useState('')
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('')
  const [dayData, setDayData] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [nickname, setNickname] = useState('')
  const [trackUrl, setTrackUrl] = useState('')
  const [trackPreview, setTrackPreview] = useState<any>(null)
  const [trackMode, setTrackMode] = useState<'link'|'search'>('search')
  const [musicQuery, setMusicQuery] = useState('')
  const [musicResults, setMusicResults] = useState<any[]>([])
  const [trackError, setTrackError] = useState('')
  const [trackBusy, setTrackBusy] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)
  const [adminThemes, setAdminThemes] = useState<any[]>([])
  const [monthLoadError, setMonthLoadError] = useState('')
  const [themeDraft, setThemeDraft] = useState({title:'',description:'',weight:1,active:true,repeat:false})
  const today = moscowToday()
  const seasonalAccent = Number(today.slice(5,7)) === 12 || Number(today.slice(5,7)) <= 2 ? '#6da8c9' : Number(today.slice(5,7)) <= 5 ? '#78a889' : Number(today.slice(5,7)) <= 8 ? '#cf9a61' : '#bd806d'
  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1)
    const offset = (first.getDay() + 6) % 7
    const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    return [...Array(offset).fill(null), ...Array.from({length}, (_,i) => i + 1)]
  }, [month])

  useEffect(() => {
    if (!supabase) return
    supabase.from('app_settings').select('value').eq('key','calendar_start_date').maybeSingle().then(({data})=>{if(data?.value)setStartDate(data.value)})
  }, [])
  useEffect(() => {
    if (!supabase) return
    const monthValue = `${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}-01`
    supabase.rpc('get_calendar_month_date', { p_month_date: monthValue }).then(({data,error}) => {
      if (error) setMonthLoadError(error.message)
      else if (Array.isArray(data)) { setMonthLoadError(''); setCalendarDays(Object.fromEntries(data.map((d:any)=>[d.day_date,d]))) }
      else if (data && typeof data === 'object') { const rows=(data as any).days; if(Array.isArray(rows)){setMonthLoadError('');setCalendarDays(Object.fromEntries(rows.map((d:any)=>[d.day_date,d])))} }
    })
  }, [month, session])
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({data}) => setSession(data.session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!supabase || !session) { setIsAdmin(false); setProfile(null); return }
    supabase.rpc('is_admin').then(({data}) => setIsAdmin(data === true))
    supabase.from('profiles').select('nickname').eq('id',session.user.id).single().then(({data})=>{setProfile(data);setNickname(data?.nickname||'')})
  }, [session])
  useEffect(() => {
    if (!selected) { setDayData(null); return }
    if (location.hash !== `#/day/${selected}`) history.replaceState(null, '', `#/day/${selected}`)
    if (!supabase) { setDayData(null); return }
    supabase.rpc('get_day', { p_day_date: selected }).then(({data,error}) => setDayData(error ? {error: error.message} : data))
  }, [selected, session])
  useEffect(() => {
    const listener = () => setSelected(fromHash())
    window.addEventListener('hashchange', listener); return () => window.removeEventListener('hashchange', listener)
  }, [])
  const changeTheme = () => { const next = mode === 'dark' ? 'light' : 'dark'; setMode(next); localStorage.setItem('trackadvent-theme', next); try{window.parent.document.documentElement.dataset.theme=next;window.parent.document.documentElement.style.colorScheme=next}catch{} }
  function dateFor(day:number) { return `${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}-${String(day).padStart(2,'0')}` }
  const canGoPrev = `${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}-01` > startDate.slice(0,7)+'-01'
  const canGoNext = `${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}` < today.slice(0,7) || isAdmin
  function openDay(date:string) { if (date > today && !isAdmin) { setNotice('Этот день ещё закрыт'); window.setTimeout(()=>setNotice(''),2600); return } setSelected(date) }
  async function authenticate(e:React.FormEvent) {
    e.preventDefault(); setAuthError(''); if (!supabase) return
    const {error} = await supabase.auth.signInWithPassword({email,password})
    if (error) setAuthError(error.message)
    else setAuthOpen(false)
  }
  async function register(e:React.FormEvent) { e.preventDefault(); setAuthError(''); if(!supabase)return; const {data,error}=await supabase.auth.signUp({email,password}); if(error)setAuthError(error.message); else {setSession(data.session);setAuthOpen(false);setNotice('Аккаунт создан. Email не подтверждён.');window.setTimeout(()=>setNotice(''),3500)} }
  async function saveNickname(e:React.FormEvent) { e.preventDefault(); if(!supabase)return; const {error}=await supabase.rpc('set_nickname',{p_nickname:nickname}); if(error)setTrackError(error.message); else {setProfile({nickname});setTrackError('')} }
   async function previewTrack(e:React.FormEvent) { e.preventDefault(); if(!supabase){setTrackError('Supabase не настроен: проверьте GitHub Actions variables VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY, затем пересоберите сайт.');return} setTrackBusy(true);setTrackError('');setTrackPreview(null); try{const result=await supabase.functions.invoke('track-metadata',{body:{url:trackUrl}});if(result.error||result.data?.error)setTrackError(result.data?.error||result.error?.message||'Функция метаданных не ответила. Проверьте deployment Edge Function и CORS.');else setTrackPreview(result.data)}catch(error){setTrackError(error instanceof Error?error.message:'Не удалось связаться с Supabase Edge Functions')}finally{setTrackBusy(false)} }
  async function searchYandex(e:React.FormEvent) { e.preventDefault(); if(!supabase){setTrackError('Supabase не настроен');return} setTrackBusy(true);setTrackError('');setMusicResults([]);try{const {data,error}=await supabase.functions.invoke('yandex-search',{body:{query:musicQuery}});if(error||data?.error)setTrackError(data?.error||error?.message||'Поиск Яндекс Музыки не ответил');else setMusicResults(data.results||[])}catch(error){setTrackError(error instanceof Error?error.message:'Не удалось связаться с поиском')}finally{setTrackBusy(false)} }
  async function publishTrack() { if(!supabase||!selected||!trackPreview)return;setTrackBusy(true);try{let result:any;if(trackPreview.source==='yandex_music'){const {data,error}=await supabase.functions.invoke('create-track',{body:{day_date:selected,metadata:trackPreview}});result={data,error}}else result=await supabase.functions.invoke('create-track',{body:{day_date:selected,url:trackUrl}});if(result.error||result.data?.error){setTrackError(result.data?.error||result.error?.message||'Ошибка публикации');return}setTrackPreview(null);setTrackUrl('');setTrackError('');const {data}=await supabase.rpc('get_day',{p_day_date:selected});setDayData(data)}catch(error){setTrackError(error instanceof Error?error.message:'Не удалось добавить трек')}finally{setTrackBusy(false)} }
  async function toggleLike(id:string) { if(!supabase){setAuthOpen(true);return}const {error}=await supabase.rpc('toggle_track_like',{p_track_id:id});if(error){setTrackError(error.message);return}const {data}=await supabase.rpc('get_day',{p_day_date:selected});setDayData(data) }
  async function removeTrack(id:string) { if(!supabase)return;const {error}=await supabase.rpc('delete_track',{p_track_id:id});if(error){setTrackError(error.message);return}const {data}=await supabase.rpc('get_day',{p_day_date:selected});setDayData(data) }
  async function loadThemes() { if(!supabase||!isAdmin)return;const {data}=await supabase.from('themes').select('*').order('title');setAdminThemes(data||[]);setAdminOpen(true) }
  async function saveTheme(e:React.FormEvent) { e.preventDefault();const {error}=await supabase!.rpc('admin_save_theme',{p_id:null,p_title:themeDraft.title,p_description:themeDraft.description||null,p_weight:themeDraft.weight,p_active:themeDraft.active,p_repeat:themeDraft.repeat});if(error){setTrackError(error.message);return}setThemeDraft({title:'',description:'',weight:1,active:true,repeat:false});loadThemes() }
  async function editTheme(t:any) { const {error}=await supabase!.rpc('admin_save_theme',{p_id:t.id,p_title:t.title,p_description:t.description,p_weight:t.weight,p_active:!t.is_active,p_repeat:t.can_repeat_next_month});if(error)setTrackError(error.message);else loadThemes() }
  async function deleteTheme(id:string) { const {error}=await supabase!.rpc('admin_delete_theme',{p_id:id});if(error)setTrackError(error.message);else loadThemes() }
  async function saveDay(e:React.FormEvent) { e.preventDefault();const dayDate=selected;const client=supabase;if(!dayDate||!client)return;const {error}=await client.rpc('admin_save_day',{p_day_date:dayDate,p_title:dayData?.theme_title||'Особый день',p_description:dayData?.theme_description||null,p_icon:dayData?.special_icon||null,p_color:dayData?.accent_color||null});if(error)setTrackError(error.message);else {const {data}=await client.rpc('get_day',{p_day_date:dayDate});setDayData(data);const monthValue=`${dayDate.slice(0,7)}-01`;const {data:days}=await client.rpc('get_calendar_month_date',{p_month_date:monthValue});if(Array.isArray(days))setCalendarDays(Object.fromEntries(days.map((d:any)=>[d.day_date,d])))} }
  return <main className="app" data-theme={mode} style={{'--season-accent':seasonalAccent} as React.CSSProperties}>
    <header className="topbar"><a className="wordmark" href="/" aria-label="На главный сайт"><span className="mark">t.</span><span>trackadvent</span></a><div className="top-actions"><a className="outline-button" href="/">На основной сайт</a><span className="date-label">МУЗЫКАЛЬНЫЙ ДНЕВНИК · МСК</span>{isAdmin&&<button className="outline-button" onClick={loadThemes}>Админ</button>}<button className="icon-button" onClick={changeTheme} aria-label={mode === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}>{mode === 'dark' ? '☼' : '◐'}</button>{session ? <button className="outline-button" onClick={()=>supabase?.auth.signOut()}>Выйти</button> : <button className="outline-button" onClick={()=>setAuthOpen(true)}>Войти</button>}</div></header>
    <section className="intro"><div><p className="eyebrow">ОДНА ТЕМА. ОДИН НОВЫЙ ТРЕК.</p><h1>Музыка каждого<br/><em>декабрьского дня.</em></h1><p className="lead">Случайная тема для вашего плейлиста каждый день</p></div><div className="intro-side"><span className="today-dot"/>СЕГОДНЯ · {new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'long'}).format(new Date()).toUpperCase()}</div></section>
    {(!configured||monthLoadError)&& <div className="config-note"><span>↗</span><div><strong>{configured?'Не удалось загрузить календарь':'Подключите Supabase, чтобы открыть календарь'}</strong><small>{configured?monthLoadError:'Проверьте GitHub Actions variables VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY и пересоберите сайт.'}</small></div></div>}
    <section className="calendar-wrap" aria-label="Календарь месяца"><div className="calendar-head"><div><p className="eyebrow">КАЛЕНДАРЬ ТЕМ</p><h2>{MONTHS[month.getMonth()]} <span>{month.getFullYear()}</span></h2></div><div className="month-nav"><button className="nav-button" aria-label="Предыдущий месяц" disabled={!canGoPrev} onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}>←</button><button className="nav-button" aria-label="Следующий месяц" disabled={!canGoNext} onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}>→</button></div></div><div className="calendar-scroll"><div className="calendar-grid">{WEEKDAYS.map(d=><div className="weekday" key={d}>{d}</div>)}{cells.map((day,i)=>day ? <button key={i} style={{'--day-accent':calendarDays[dateFor(day)]?.accent_color||undefined} as React.CSSProperties} className={`day ${dateFor(day)===today?'is-today':''} ${dateFor(day)>today?'is-future':''}`} onClick={()=>openDay(dateFor(day))} aria-label={`${day} ${MONTHS[month.getMonth()]}, ${dateFor(day)>today?'закрыто':'открыть день'}`}><span>{calendarDays[dateFor(day)]?.special_icon||day}</span>{dateFor(day)>today&&<span className="lock">⌑</span>}</button> : <div key={i} className="day empty"/>)}</div></div><div className="calendar-foot"><span><i className="legend-today"/>Сегодня</span><span><i className="legend-lock">⌑</i>Скоро</span><span className="timezone">Все даты по Москве (UTC+3)</span></div></section>
    <footer><span>TRACKADVENT © 2026</span><span>Собери свой декабрь по одному треку за раз.</span></footer>
    {selected && <div className="scrim" onMouseDown={e=>{if(e.target===e.currentTarget){setSelected(null);history.replaceState(null,'','#/')}}}><section className="day-panel" role="dialog" aria-modal="true" aria-label="Тема дня"><button className="close-button" onClick={()=>{setSelected(null);history.replaceState(null,'','#/')}} aria-label="Закрыть">×</button><p className="eyebrow">{new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'long',year:'numeric'}).format(new Date(`${selected}T12:00:00Z`)).toUpperCase()}</p>{dayData?.theme_title ? <><h2>{dayData.theme_title}</h2>{dayData.theme_description&&<p className="lead">{dayData.theme_description}</p>}</> : <><h2>{selected > today && !isAdmin ? 'Этот день ещё закрыт' : 'День пока не загружен'}</h2><p className="lead">{dayData?.error || (configured ? 'Тема появится здесь после подключения календаря.' : 'Подключите Supabase для просмотра публикаций.')}</p></>}
      <div className="add-track-card"><div className="section-heading"><span className="section-icon">♫</span><div><h3>Добавить трек</h3><p>Найдите композицию или вставьте ссылку</p></div></div>{session ? (!profile?.nickname ? <form className="inline-form" onSubmit={saveNickname}><label>Выберите никнейм<input value={nickname} onChange={e=>setNickname(e.target.value)} minLength={3} maxLength={20} required/></label><button className="primary-button">Сохранить никнейм</button></form> : <><p className="muted">Вы вошли как <strong>{profile.nickname}</strong> · email не подтверждён</p><div className="mode-switch"><button className={trackMode==='search'?'selected':''} onClick={()=>setTrackMode('search')}>Яндекс Музыка</button><button className={trackMode==='link'?'selected':''} onClick={()=>setTrackMode('link')}>Ссылка</button></div>{trackMode==='search'?<form className="inline-form" onSubmit={searchYandex}><label>Название или исполнитель<input placeholder="Например, Молчат Дома — Судно" value={musicQuery} onChange={e=>setMusicQuery(e.target.value)} minLength={2} maxLength={120} required/></label><button className="primary-button" disabled={trackBusy}>{trackBusy?'Ищем…':'Найти'}</button></form>:<form className="inline-form" onSubmit={previewTrack}><label>Ссылка на трек<input type="url" placeholder="https://…" value={trackUrl} onChange={e=>setTrackUrl(e.target.value)} required/></label><button className="primary-button" disabled={trackBusy}>{trackBusy?'Проверяем…':'Проверить ссылку'} <span>↗</span></button></form>}</>) : <button className="primary-button" onClick={()=>setAuthOpen(true)}>Войти, чтобы добавить трек <span>↗</span></button>}{musicResults.length>0&&<div className="search-results">{musicResults.map(item=><button className="search-result" key={item.id} onClick={()=>{setTrackUrl(item.external_url);setTrackPreview(item);setMusicResults([])}}>{item.cover_url?<img src={item.cover_url} alt=""/>:<span className="result-placeholder">♫</span>}<span><strong>{item.title}</strong><small>{item.artist||'Исполнитель не указан'}</small></span><span className="result-add">Выбрать</span></button>)}</div>}</div>
      {trackError&&<p className="error">{trackError}</p>}{trackPreview&&<article className="preview"><div>{trackPreview.cover_url&&<img className="cover" src={trackPreview.cover_url} alt=""/>}<strong>{trackPreview.title}</strong><small>{trackPreview.artist||'Исполнитель не указан'}</small></div><button className="primary-button" onClick={publishTrack} disabled={trackBusy}>Опубликовать</button></article>}
      {isAdmin&&<><form className="admin-day" onSubmit={saveDay}><h3>Редактор дня</h3><label>Тема<input value={dayData?.theme_title||''} onChange={e=>setDayData({...dayData,theme_title:e.target.value})}/></label><label>Описание<input value={dayData?.theme_description||''} onChange={e=>setDayData({...dayData,theme_description:e.target.value})}/></label><label>Иконка вместо числа<input maxLength={12} value={dayData?.special_icon||''} onChange={e=>setDayData({...dayData,special_icon:e.target.value})}/></label><label>Цвет акцента<input type="color" value={dayData?.accent_color||'#c5775e'} onChange={e=>setDayData({...dayData,accent_color:e.target.value})}/></label><button className="primary-button">Сохранить день</button></form><button className="outline-button" onClick={async()=>{const client=supabase;const dayDate=selected;if(!client||!dayDate)return;await client.rpc('admin_fill_dates',{p_dates:[dayDate]});const {data}=await client.rpc('get_day',{p_day_date:dayDate});setDayData(data)}}>Случайно назначить тему этому дню</button></>}
      <h3>Публикации</h3>{dayData?.tracks?.length ? dayData.tracks.map((t:any)=><article className="track" key={t.id}><div>{t.cover_url&&<img className="cover" src={t.cover_url} alt=""/>}<strong>{t.title}</strong><small>{t.artist} · {t.nickname}</small></div><div className="track-actions"><button onClick={()=>toggleLike(t.id)} aria-label="Поставить или снять лайк">♡ {t.like_count}</button>{(session?.user?.id===t.user_id||isAdmin)&&<button onClick={()=>removeTrack(t.id)} aria-label="Удалить трек">Удалить</button>}<a href={t.external_url} target="_blank" rel="noopener noreferrer">Открыть ↗</a></div></article>) : <p className="muted">Пока никто не добавил трек.</p>}</section></div>}
    {authOpen&&<div className="scrim auth-scrim" onMouseDown={e=>{if(e.target===e.currentTarget)setAuthOpen(false)}}><section className="auth-panel" role="dialog" aria-modal="true"><button className="close-button" onClick={()=>setAuthOpen(false)} aria-label="Закрыть">×</button><p className="eyebrow">TRACKADVENT ACCOUNT</p><h2>С возвращением.</h2><p className="muted">Email не подтверждается на первом запуске.</p><form onSubmit={authenticate}><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email"/></label><label>Пароль<input type="password" minLength={6} value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label>{authError&&<p className="error">{authError}</p>}<div className="auth-buttons"><button type="submit" className="primary-button" disabled={!configured}>Войти</button><button type="button" className="outline-button" disabled={!configured} onClick={register}>Создать аккаунт</button></div></form></section></div>}
    {adminOpen&&<div className="scrim" onMouseDown={e=>{if(e.target===e.currentTarget)setAdminOpen(false)}}><section className="auth-panel admin-panel" role="dialog" aria-modal="true"><button className="close-button" onClick={()=>setAdminOpen(false)} aria-label="Закрыть">×</button><p className="eyebrow">ADMIN · THEME POOL</p><h2>Пул тем</h2><form onSubmit={saveTheme}><label>Новая тема<input value={themeDraft.title} onChange={e=>setThemeDraft({...themeDraft,title:e.target.value})} maxLength={120} required/></label><label>Уточнение<input value={themeDraft.description} onChange={e=>setThemeDraft({...themeDraft,description:e.target.value})} maxLength={500}/></label><label>Вес<input type="number" min="1" max="1000" value={themeDraft.weight} onChange={e=>setThemeDraft({...themeDraft,weight:Number(e.target.value)})}/></label><label className="check-label"><input type="checkbox" checked={themeDraft.repeat} onChange={e=>setThemeDraft({...themeDraft,repeat:e.target.checked})}/>Разрешить повтор в следующем месяце</label><button className="primary-button">Добавить тему</button></form><div className="theme-list">{adminThemes.map(t=><article key={t.id}><span>{t.title} <small>вес {t.weight} · {t.is_active?'активна':'выключена'}</small></span><div><button onClick={()=>editTheme(t)}>{t.is_active?'Выключить':'Включить'}</button><button onClick={()=>deleteTheme(t.id)}>Удалить</button></div></article>)}</div></section></div>}
    {notice&&<div className="toast" role="status">{notice}</div>}
  </main>
}
