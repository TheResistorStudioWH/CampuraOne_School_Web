import { translateUi, uiLocale } from '../localization.js'

export const FALLBACK_LOCALE = 'en'

export function validTimeZone(value) {
  if (typeof value !== 'string' || !value) return null
  try {
    new Intl.DateTimeFormat(FALLBACK_LOCALE, { timeZone: value }).format()
    return value
  } catch {
    return null
  }
}

export function validCurrency(value) {
  if (typeof value !== 'string' || !/^[A-Za-z]{3}$/.test(value)) return null
  try {
    new Intl.NumberFormat(FALLBACK_LOCALE, {
      style: 'currency',
      currency: value.toUpperCase(),
    }).format(0)
    return value.toUpperCase()
  } catch {
    return null
  }
}

export function createRuntime(system = {}) {
  return {
    timezone: validTimeZone(system.timezone),
    currency: validCurrency(system.currency),
  }
}

export function formatDate(value, runtime, options, locale = uiLocale) {
  if (!value) return translateUi("没有日期")
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return translateUi("没有日期")
  return new Intl.DateTimeFormat(locale, {
    ...options,
    ...(runtime?.timezone ? { timeZone: runtime.timezone } : {}),
  }).format(date)
}

export function dateKey(value, runtime) {
  const date = value instanceof Date ? value : new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-US', {
    ...(runtime?.timezone ? { timeZone: runtime.timezone } : {}),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const part = (type) => parts.find((item) => item.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function currentHour(runtime) {
  const parts = new Intl.DateTimeFormat('en-US', {
    ...(runtime?.timezone ? { timeZone: runtime.timezone } : {}),
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date())
  return Number(parts.find((item) => item.type === 'hour')?.value)
}

export function formatCurrency(value, runtime, locale = uiLocale, currency = runtime?.currency) {
  const missing = locale.toLowerCase().startsWith('zh') ? '未报价' : 'Not quoted'
  if (value === null || value === undefined || value === '') return missing
  const amount = Number(value)
  if (!Number.isFinite(amount)) return missing
  const resolvedCurrency = validCurrency(currency) ?? validCurrency(runtime?.currency)
  if (!resolvedCurrency) return amount.toLocaleString(locale)
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: resolvedCurrency,
  }).format(amount)
}

export function localDateTime(value, runtime) {
  if (!value) return ''
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  if (!runtime?.timezone) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: runtime.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const part = (type) => parts.find((item) => item.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`
}

export function zonedDateTimeToISO(value, runtime) {
  if (!value) return undefined
  if (!runtime?.timezone) return undefined
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!match) return undefined
  const [, year, month, day, hour, minute] = match
  const target = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
  )
  let guess = target
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: runtime.timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(guess))
    const part = (type) => Number(parts.find((item) => item.type === type)?.value)
    const represented = Date.UTC(
      part('year'),
      part('month') - 1,
      part('day'),
      part('hour'),
      part('minute'),
    )
    guess += target - represented
  }
  return new Date(guess).toISOString()
}

export function serverDateTime(value, runtime) {
  if (!value || !runtime?.timezone) return value
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(value)
  if (!match) return value
  const [, year, month, day, hour, minute, second] = match
  const target = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  )
  let guess = target
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: runtime.timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(guess))
    const part = (type) => Number(parts.find((item) => item.type === type)?.value)
    const represented = Date.UTC(
      part('year'),
      part('month') - 1,
      part('day'),
      part('hour'),
      part('minute'),
      part('second'),
    )
    guess += target - represented
  }
  return new Date(guess).toISOString()
}
