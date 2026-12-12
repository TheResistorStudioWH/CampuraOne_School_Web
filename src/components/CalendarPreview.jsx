import { translateUi as t, uiLocale } from '../localization.js'
import CampusIcon from './CampusIcon.jsx'

// All inputs are school-local date keys. UTC here keeps calendar arithmetic
// independent of browser time zones and daylight-saving changes.
const monthFormat = new Intl.DateTimeFormat(uiLocale, { year: 'numeric', month: 'long', timeZone: 'UTC' })
const weekdayFormat = new Intl.DateTimeFormat(uiLocale, { weekday: uiLocale === 'zh-CN' ? 'narrow' : 'short', timeZone: 'UTC' })
const weekdays = Array.from({ length: 7 }, (_, i) => weekdayFormat.format(Date.UTC(2024, 0, 1 + i)))

export default function CalendarPreview({ today, events, onOpen, selection, onSelect }) {
  const current = today.slice(0, 7)
  const selectedMonth = (selection?.weekStart || selection?.date)?.slice(0, 7)
  const [year, month] = (selectedMonth || current).split('-').map(Number)
  const first = new Date(Date.UTC(year, month - 1, 1))
  const offset = (first.getUTCDay() + 6) % 7
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const cells = Array.from({ length: Math.ceil((days + offset) / 7) * 7 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1, 1 - offset + index))
    return { key: date.toISOString().slice(0, 10), day: date.getUTCDate(), outside: date.getUTCMonth() !== month - 1 }
  })
  function move(by) {
    onSelect({ date: new Date(Date.UTC(year, month - 1 + by, 1)).toISOString().slice(0, 7) })
  }
  return (
    <article className="info-card calendar-preview">
      <div className="overview-heading">
        <h2>{t('校历')}</h2>
        <button type="button" className="text-link" aria-label={t('打开校历管理')} onClick={onOpen}>{t('管理')}<CampusIcon name="arrow" size={15} /></button>
      </div>
      <div className="month-control">
        <strong aria-live="polite">{monthFormat.format(first)}</strong>
        {selection && <button className="text-link" type="button" onClick={() => onSelect(null)}>{t('今天')}</button>}
        <button className="icon-button" type="button" aria-label={t('上个月')} onClick={() => move(-1)}><CampusIcon name="left" size={17} /></button>
        <button className="icon-button" type="button" aria-label={t('下个月')} onClick={() => move(1)}><CampusIcon name="right" size={17} /></button>
      </div>
      <div className="month-grid">
        {weekdays.map(day => <small key={day}>{day}</small>)}
        {cells.map(cell => {
          const items = events.filter(event => event.key === cell.key)
          const inWeek = cell.key >= selection?.weekStart && cell.key <= selection?.weekEnd
          return <time key={cell.key} dateTime={cell.key} className={inWeek ? 'in-week' : cell.key === selection?.date ? 'selected' : cell.outside ? 'outside' : ''}
            aria-current={cell.key === today ? 'date' : undefined} title={items.map(item => item.title).join(', ')}>
            <span>{cell.day}</span>{items.length > 0 && <i />}
          </time>
        })}
      </div>
      <div className="event-preview" aria-label={t('校历安排')} role="group">
        {events.length > 0 && <span>{t('校历安排')}</span>}
        {events.map(event => (
          <button key={event.id} type="button" aria-pressed={selection?.date === event.key} onClick={() => onSelect(selection?.date === event.key ? null : { date: event.key })} disabled={!event.key}>
            <strong>{event.title}</strong>
            <span>{event.time}</span>
          </button>
        ))}
        {!events.length && <p className="overview-empty">{t('暂无校历安排')}</p>}
      </div>
    </article>
  )
}
