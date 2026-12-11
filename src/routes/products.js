import { Router } from 'express'
import Product from '../models/Product.js'
import { validId, wrap } from '../middleware/common.js'
import { badRequest, notFound } from '../utils/httpError.js'

import Category from '../models/Category.js'

const router = Router()
router.param('id', validId)

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const pick = (body) => {
  const out = {}
  for (const k of ['name', 'category', 'price']) if (body[k] !== undefined) out[k] = body[k]
  return out
}

// GET /api/products/categories
router.get('/categories', (req, res) => res.redirect('/api/categories'))

// GET /api/products?search=lotion&category=Baby Care   (all products when no filter)
router.get('/', wrap(async (req, res) => {
  const filter = {}
  if (req.query.category && req.query.category !== 'All Products') filter.category = req.query.category
  if (req.query.search) filter.name = { $regex: escapeRegex(String(req.query.search).trim()), $options: 'i' }
  const data = await Product.find(filter).sort({ name: 1 })
  res.json({ count: data.length, data })
}))

// GET /api/products/:id
router.get('/:id', wrap(async (req, res) => {
  const p = await Product.findById(req.params.id)
  if (!p) throw notFound('Product not found')
  res.json({ data: p })
}))

// POST /api/products   { name, category, price }
router.post('/', wrap(async (req, res) => {
  const data = pick(req.body)
  if (data.price !== undefined && typeof data.price !== 'number') throw badRequest('price must be a number')
  if (!(await Category.exists({ name: data.category }))) throw badRequest('Unknown category')
  const p = await Product.create(data)
  res.status(201).json({ data: p })
}))

// PUT or PATCH /api/products/:id   (any of name, category, price)
const update = wrap(async (req, res) => {
  const data = pick(req.body)
  if (Object.keys(data).length === 0) throw badRequest('Send at least one of: name, category, price')
  if (data.price !== undefined && typeof data.price !== 'number') throw badRequest('price must be a number')
  if (data.category !== undefined && !(await Category.exists({ name: data.category }))) throw badRequest('Unknown category')
  const p = await Product.findByIdAndUpdate(req.params.id, data, { returnDocument: 'after', runValidators: true })
  if (!p) throw notFound('Product not found')
  res.json({ data: p })
})
router.put('/:id', update)
router.patch('/:id', update)

// DELETE /api/products/:id  (old receipts keep their own copy of the item name and price)
router.delete('/:id', wrap(async (req, res) => {
  const p = await Product.findByIdAndDelete(req.params.id)
  if (!p) throw notFound('Product not found')
  res.json({ message: 'Product deleted', data: p })
}))

export default router
