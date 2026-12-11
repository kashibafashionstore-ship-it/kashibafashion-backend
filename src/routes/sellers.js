import { Router } from 'express'
import Seller from '../models/Seller.js'
import Receipt from '../models/Receipt.js'
import User from '../models/User.js'
import { validId, wrap } from '../middleware/common.js'
import { badRequest, conflict, notFound } from '../utils/httpError.js'
import { listReceipts } from './receipts.js'

const router = Router()
router.param('id', validId)

const cleanName = (b) => {
  const n = typeof b?.name === 'string' ? b.name.trim() : ''
  if (!n) throw badRequest('name is required')
  return n
}

// GET /api/sellers
router.get('/', wrap(async (req, res) => {
  const data = await Seller.find().sort({ name: 1 }).collation({ locale: 'en', strength: 2 })
  res.json({ count: data.length, data })
}))

// GET /api/sellers/:id
router.get('/:id', wrap(async (req, res) => {
  const s = await Seller.findById(req.params.id)
  if (!s) throw notFound('Seller not found')
  res.json({ data: s })
}))

// GET /api/sellers/:id/receipts?period=week   → every receipt stored under this seller
router.get('/:id/receipts', wrap(async (req, res) => {
  if (!(await Seller.exists({ _id: req.params.id }))) throw notFound('Seller not found')
  return listReceipts(req, res, req.params.id)
}))

// POST /api/sellers   { name }
router.post('/', wrap(async (req, res) => {
  const name = cleanName(req.body)
  try {
    const s = await Seller.create({ name })
    res.status(201).json({ data: s })
  } catch (e) {
    if (e.code === 11000) throw conflict(`Seller "${name}" already exists`)
    throw e
  }
}))

// PUT or PATCH /api/sellers/:id   { name }   (old receipts are renamed too)
const rename = wrap(async (req, res) => {
  const name = cleanName(req.body)
  try {
    const s = await Seller.findByIdAndUpdate(req.params.id, { name }, { returnDocument: 'after', runValidators: true })
    if (!s) throw notFound('Seller not found')
    await Receipt.updateMany({ seller: s._id }, { sellerName: s.name })
    await User.updateMany({ seller: s._id }, { name: s.name }) // the seller's login shows this name
    res.json({ data: s })
  } catch (e) {
    if (e.code === 11000) throw conflict(`Seller "${name}" already exists`)
    throw e
  }
})
router.put('/:id', rename)
router.patch('/:id', rename)

// DELETE /api/sellers/:id  (their receipts are kept, with the seller name saved on each one;
// their login account is deleted too, so they can no longer log in)
router.delete('/:id', wrap(async (req, res) => {
  const s = await Seller.findByIdAndDelete(req.params.id)
  if (!s) throw notFound('Seller not found')
  await User.deleteMany({ seller: s._id })
  res.json({ message: 'Seller deleted. Their login was removed; their receipts are kept.', data: s })
}))

export default router
