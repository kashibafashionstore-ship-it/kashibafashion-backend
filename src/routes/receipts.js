import { Router } from 'express'
import Receipt from '../models/Receipt.js'
import Product from '../models/Product.js'
import Seller from '../models/Seller.js'
import Settings from '../models/Settings.js'
import { nextSeq } from '../models/Counter.js'
import { admin } from '../middleware/auth.js'
import { validId, wrap } from '../middleware/common.js'
import { badRequest, notFound } from '../utils/httpError.js'
import { fromPaise, toPaise } from '../utils/money.js'
import { buildFilter } from '../services/receiptQuery.js'

const router = Router()
router.param('id', validId)

const pad = (n, l = 2) => String(n).padStart(l, '0')
const dateKey = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`

// find the seller by id, or by name (creating it if it is new)
export async function resolveSeller({ sellerId, sellerName, create = true }) {
  if (sellerId) {
    const s = await Seller.findById(sellerId)
    if (!s) throw notFound('Seller not found')
    return s
  }
  const name = typeof sellerName === 'string' ? sellerName.trim() : ''
  if (!name) return null
  const find = () => Seller.findOne({ name }).collation({ locale: 'en', strength: 2 })
  let s = await find()
  if (!s && !create) throw notFound(`Seller "${name}" not found`)
  if (!s) {
    try { s = await Seller.create({ name }) } catch (e) { if (e.code === 11000) s = await find(); else throw e }
  }
  return s
}

// Receipt list with filters + paging. Also used by GET /api/sellers/:id/receipts
export async function listReceipts(req, res, forceSellerId) {
  const { filter, range } = buildFilter(req.query, forceSellerId)
  const page = Math.max(1, parseInt(req.query.page) || 1)
  const limit = Math.min(500, Math.max(1, parseInt(req.query.limit) || 50))
  const [data, total] = await Promise.all([
    Receipt.find(filter).sort({ date: -1 }).skip((page - 1) * limit).limit(limit),
    Receipt.countDocuments(filter),
  ])
  res.json({ period: range.period, page, limit, total, pages: Math.ceil(total / limit), data })
}

// GET /api/receipts?sellerId=&period=today|week|month|year|all&from=&to=&page=&limit=
router.get('/', admin, wrap((req, res) => listReceipts(req, res)))

// GET /api/receipts/:id
router.get('/:id', admin, wrap(async (req, res) => {
  const r = await Receipt.findById(req.params.id)
  if (!r) throw notFound('Receipt not found')
  res.json({ data: r })
}))

// POST /api/receipts   (call this on "Complete & Print")
// {
//   "sellerId": "...",  or  "sellerName": "Priya",     (optional – creates the seller if new)
//   "items": [ { "productId": "...", "qty": 2, "price": 250 },        price optional (defaults to product price)
//              { "name": "Custom item", "price": 50, "qty": 1 } ],
//   "date": "2026-12-08T10:00:00Z"   (optional, defaults to now),
//   "paperWidth": 58                 (optional)
// }
router.post('/', wrap(async (req, res) => {
  const { sellerId, sellerName, items, date, paperWidth } = req.body
  if (!Array.isArray(items) || items.length === 0) throw badRequest('items must be a non-empty array')
  if (items.length > 200) throw badRequest('Too many items in one receipt (max 200)')

  const when = date ? new Date(date) : new Date()
  if (isNaN(when)) throw badRequest('date is not valid')

  // load referenced products in one query
  const ids = [...new Set(items.map((i) => i?.productId).filter(Boolean).map(String))]
  const products = ids.length ? await Product.find({ _id: { $in: ids } }) : []
  const byId = new Map(products.map((p) => [String(p._id), p]))

  let totalP = 0
  let itemCount = 0
  const lines = items.map((raw, idx) => {
    const at = `items[${idx}]`
    const product = raw?.productId ? byId.get(String(raw.productId)) : null
    if (raw?.productId && !product) throw badRequest(`${at}: productId not found`)

    const name = (raw?.name ?? product?.name ?? '').toString().trim()
    if (!name) throw badRequest(`${at}: name is required for custom items`)

    const price = raw?.price ?? product?.price
    if (typeof price !== 'number' || !isFinite(price) || price < 0) throw badRequest(`${at}: price must be a number, 0 or more`)

    const qty = raw?.qty ?? 1
    if (!Number.isInteger(qty) || qty < 1) throw badRequest(`${at}: qty must be a whole number, 1 or more`)

    const lineP = toPaise(price) * qty
    totalP += lineP
    itemCount += qty
    return { product: product?._id ?? null, name, price, qty, lineTotal: fromPaise(lineP) }
  })

  // admins may create a new seller by name; a seller login can pick any existing seller (default: themselves)
  let seller
  if (req.user.role === 'seller') {
    seller = sellerId || sellerName ? await resolveSeller({ sellerId, sellerName, create: false }) : await resolveSeller({ sellerId: req.user.seller })
  } else seller = await resolveSeller({ sellerId, sellerName })
  const width = paperWidth ?? (await Settings.findOne({ key: 'main' }))?.receiptWidth ?? 58

  // unique, human-friendly number: 20261208-0001 (counter restarts every day)
  const key = dateKey(when)
  const receiptNo = `${key}-${pad(await nextSeq(`receipt-${key}`), 4)}`

  const receipt = await Receipt.create({
    receiptNo,
    seller: seller?._id ?? null,
    sellerName: seller?.name ?? '',
    items: lines,
    itemCount,
    total: fromPaise(totalP),
    paperWidth: width,
    date: when,
  })
  res.status(201).json({ data: receipt })
}))

// DELETE /api/receipts/:id
router.delete('/:id', admin, wrap(async (req, res) => {
  const r = await Receipt.findByIdAndDelete(req.params.id)
  if (!r) throw notFound('Receipt not found')
  res.json({ message: 'Receipt deleted', data: r })
}))

export default router
