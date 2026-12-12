import english from './messages.en.json' with { type: 'json' }

export function resolveLocale(languages) {
  for (const language of languages) {
    const normalized = String(language).trim()
    if (/^zh(?:-|$)/i.test(normalized)) return 'zh-CN'
    if (/^en(?:-[a-z0-9]{2,8})*$/i.test(normalized)) return normalized
  }
  return 'en'
}

const requested = typeof window === 'undefined'
  ? null
  : new URLSearchParams(window.location.search).get('lang')

export const uiLocale = resolveLocale([
  ...(requested ? [requested] : []),
  ...(typeof window === 'undefined' ? [] : window.navigator.languages),
])
const isChinese = uiLocale === 'zh-CN'

export function translateUi(source, ...values) {
  const message = !isChinese && Object.hasOwn(english, source) ? english[source] : source
  return message.replace(/\{(\d+)\}/g, (token, position) =>
    Number(position) <= values.length ? String(values[Number(position) - 1]) : token)
}

export function translateCount(source, singular, plural, count) {
  if (isChinese) return translateUi(source, count)
  const text = new Intl.PluralRules(uiLocale).select(count) === 'one' ? singular : plural
  return text.replace('{1}', new Intl.NumberFormat(uiLocale).format(count))
}
