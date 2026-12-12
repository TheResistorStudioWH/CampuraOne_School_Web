// Semester dates are local calendar dates, with no time-of-day or offset.
export function teachingWeeks(term) {
  if (!term) return []
  const first = Date.parse(term.firstMonday)
  const last = Date.parse(term.endDate)
  const day = 86400000
  if (!Number.isFinite(first) || !Number.isFinite(last) || last < first) return []
  const dateKey = value => new Date(value).toISOString().slice(0, 10)
  const count = Math.min(54, Math.floor((last - first) / (7 * day)) + 1)
  return Array.from({ length: count }, (_, index) => {
    const start = first + index * 7 * day
    return { start: dateKey(start), end: dateKey(Math.min(last, start + 6 * day)) }
  })
}
