import { useLayoutEffect, useRef } from 'react'
import { translateUi as t, uiLocale } from '../localization.js'
import { teachingWeeks } from './teachingWeeks.js'

const date = new Intl.DateTimeFormat(uiLocale, { month: 'short', day: 'numeric', timeZone: 'UTC' })

export default function TeachingWeeks({ term, today, selection, onSelect }) {
  const track = useRef(null)
  const weeks = teachingWeeks(term)
  const current = weeks.findIndex(week => today >= week.start && today <= week.end)
  const picked = weeks.findIndex(week => selection?.weekStart === week.start ||
    (selection?.date?.length === 10 && selection.date >= week.start && selection.date <= week.end))
  const selected = picked >= 0 ? picked : current
  const active = weeks[selected]
  const semester = term?.season === 'autumn' ? t('秋季学期') : t('春季学期')

  useLayoutEffect(() => {
    const strip = track.current
    const button = strip?.children[Math.max(0, selected)]
    if (!button) return
    function centerSelection() {
      strip.scrollLeft = button.offsetLeft - (strip.clientWidth - button.clientWidth) / 2
    }
    const observer = new ResizeObserver(centerSelection)
    observer.observe(strip)
    centerSelection()
    return () => observer.disconnect()
  }, [selected, weeks.length])

  if (!weeks.length) return null

  function pick(index) {
    const { start, end } = weeks[index]
    onSelect({ weekStart: start, weekEnd: end })
  }

  function handleKey(event, index) {
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: weeks.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const clamped = Math.max(0, Math.min(next, weeks.length - 1))
    track.current.children[clamped].focus()
    pick(clamped)
  }

  return (
    <section className="term-ruler" aria-label={t('教学周')}>
      <div className="term-caption">
        <span>{term.schoolYear} · {semester}</span>
        <strong aria-live="polite">
          {active ? t('第 {1} 教学周', selected + 1) : t('共 {1} 个教学周', weeks.length)}
          {active && <small>{date.format(Date.parse(active.start))} – {date.format(Date.parse(active.end))}</small>}
        </strong>
      </div>
      <div ref={track} className="week-track" role="group" aria-label={t('在校历中查看教学周')}>
        {weeks.map(({ start, end }, index) => {
          const label = t('第 {1} 周', index + 1) + ' · ' + date.format(Date.parse(start)) + ' – ' + date.format(Date.parse(end))
          return (
            <button key={start} type="button" title={label} aria-label={label}
              tabIndex={index === Math.max(0, selected) ? 0 : -1}
              aria-current={current === index ? 'date' : undefined}
              aria-pressed={selection ? picked === index : current === index}
              className={index < current ? 'past' : ''}
              onKeyDown={event => handleKey(event, index)} onClick={() => pick(index)}>
              <span aria-hidden="true" className="tick" />
              <span aria-hidden="true" className="week-number">{String(index + 1).padStart(2, '0')}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
