import { Router } from 'express'
import Receipt from '../models/Receipt.js'
import { wrap } from '../middleware/common.js'
import { env } from '../config/env.js'
import { buildFilter } from '../services/receiptQuery.js'
import { round2 } from '../utils/money.js'

const router = Router()

async function summarize(filter) {
  const [r] = await Receipt.aggregate([
    { $match: filter },
    {
      $facet: {
        totals: [{ $group: { _id: null, sales: { $sum: '$total' }, bills: { $sum: 1 }, items: { $sum: '$itemCount' } } }],
        bySeller: [
          { $group: { _id: '$seller', sellerName: { $last: '$sellerName' }, bills: { $sum: 1 }, items: { $sum: '$itemCount' }, total: { $sum: '$total' } } },
          { $sort: { total: -1 } },
        ],
        byDay: [
          { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$date', timezone: env.timezone } }, bills: { $sum: 1 }, total: { $sum: '$total' } } },
          { $sort: { _id: 1 } },
        ],
      },
    },
  ])
  const t = r.totals[0] || { sales: 0, bills: 0, items: 0 }
  return {
    totals: { sales: round2(t.sales), bills: t.bills, items: t.items, averageBill: t.bills ? round2(t.sales / t.bills) : 0 },
    bySeller: r.bySeller.map((s) => ({
      sellerId: s._id,
      sellerName: s.sellerName || 'No seller',
      bills: s.bills,
      items: s.items,
      total: round2(s.total),
    })),
    byDay: r.byDay.map((d) => ({ date: d._id, bills: d.bills, total: round2(d.total) })),
  }
}

// GET /api/sales/summary?period=today|week|month|year|all&sellerId=<id|none>&from=&to=
router.get('/summary', wrap(async (req, res) => {
  const { filter, range } = buildFilter(req.query)
  res.json({ period: range.period, from: range.from, to: range.to, ...(await summarize(filter)) })
}))

// GET /api/sales?period=...&sellerId=...   → everything the dashboard shows: totals, per-seller, per-day and the receipts
router.get('/', wrap(async (req, res) => {
  const { filter, range } = buildFilter(req.query)
  const limit = Math.min(1000, Math.max(1, parseInt(req.query.limit) || 500))
  const [summary, receipts] = await Promise.all([summarize(filter), Receipt.find(filter).sort({ date: -1 }).limit(limit)])
  res.json({ period: range.period, from: range.from, to: range.to, ...summary, receipts })
}))

export default router
