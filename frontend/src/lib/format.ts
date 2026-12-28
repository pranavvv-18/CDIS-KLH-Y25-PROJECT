const LOCALE = 'en-IN'

const dateFmt = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' })
const dateTimeFmt = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})
const timeFmt = new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit' })
const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' })

export function formatDate(iso: string) {
  return dateFmt.format(new Date(iso))
}

export function formatDateTime(iso: string) {
  return dateTimeFmt.format(new Date(iso))
}

export function formatTime(iso: string) {
  return timeFmt.format(new Date(iso))
}

export function formatRelative(iso: string, now = Date.now()) {
  const diff = new Date(iso).getTime() - now
  const abs = Math.abs(diff)
  const min = 60_000
  const hour = 60 * min
  const day = 24 * hour
  if (abs < min) return 'just now'
  if (abs < hour) return rtf.format(Math.round(diff / min), 'minute')
  if (abs < day) return rtf.format(Math.round(diff / hour), 'hour')
  if (abs < 7 * day) return rtf.format(Math.round(diff / day), 'day')
  return formatDate(iso)
}

export function daysBetween(fromIso: string, toIso: string) {
  return (new Date(toIso).getTime() - new Date(fromIso).getTime()) / 86_400_000
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatNumber(n: number) {
  return n.toLocaleString(LOCALE)
}

/** yyyy-mm-dd in local time. */
export function toISODate(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function greeting(now = new Date()) {
  const h = now.getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

/** "Due in 3 days", "4 days overdue". */
export function formatDue(dueAt: string, now = Date.now()) {
  const days = (new Date(dueAt).getTime() - now) / 86_400_000
  if (days < 0) {
    const n = Math.floor(-days)
    return n === 0 ? 'Overdue today' : `${n} ${n === 1 ? 'day' : 'days'} overdue`
  }
  const n = Math.ceil(days)
  return n <= 1 ? 'Due within a day' : `Due in ${n} days`
}
