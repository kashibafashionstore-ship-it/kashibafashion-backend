import { badRequest } from './httpError.js'

// today = 1 day, week = last 7 days, month = last 30 days, year = last 365 days
// (today counts as day 1, same as the dashboard in the web app)
const DAYS = { today: 1, week: 7, month: 30, year: 365 }

export function resolveRange({ period, from, to } = {}) {
  // explicit dates win over a named period
  if (from || to) {
    const f = from ? new Date(from) : null
    const t = to ? new Date(to) : null
    if ((f && isNaN(f)) || (t && isNaN(t))) throw badRequest('from/to must be valid dates (YYYY-MM-DD or ISO)')
    // a bare date as "to" means the whole day
    if (t && /^\d{4}-\d{2}-\d{2}$/.test(to)) t.setHours(23, 59, 59, 999)
    return { period: 'custom', from: f, to: t }
  }
  const p = period || 'all'
  if (p === 'all') return { period: 'all', from: null, to: null }
  if (!DAYS[p]) throw badRequest(`period must be one of: today, week, month, year, all`)
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (DAYS[p] - 1))
  return { period: p, from: start, to: null }
}

export function dateFilter({ from, to }) {
  if (!from && !to) return {}
  const d = {}
  if (from) d.$gte = from
  if (to) d.$lte = to
  return { date: d }
}
