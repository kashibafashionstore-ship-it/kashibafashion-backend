import { Router } from 'express'
import Category from '../models/Category.js'
import Product, { CATEGORIES } from '../models/Product.js'
import { validId, wrap } from '../middleware/common.js'
import { badRequest, conflict, notFound } from '../utils/httpError.js'
const router = Router()
router.param('id', validId)
const clean = (b) => { const n = String(b?.name || '').trim(); if (!n) throw badRequest('name is required'); return n }
router.get('/', wrap(async (req, res) => {
  await Category.init()
  if (!(await Category.countDocuments())) await Category.insertMany(CATEGORIES.map((name) => ({ name })), { ordered: false }).catch(() => {})
  res.json({ data: await Category.find().sort({ name: 1 }) })
}))
router.post('/', wrap(async (req, res) => res.status(201).json({ data: await Category.create({ name: clean(req.body) }) })))
router.put('/:id', wrap(async (req, res) => {
  const c = await Category.findById(req.params.id)
  if (!c) throw notFound()
  const old = c.name
  c.name = clean(req.body)
  await c.save()
  await Product.updateMany({ category: old }, { category: c.name })
  res.json({ data: c })
}))
router.delete('/:id', wrap(async (req, res) => {
  const c = await Category.findById(req.params.id)
  if (!c) throw notFound()
  if (await Product.exists({ category: c.name })) throw conflict('Move or delete its products first')
  await c.deleteOne()
  res.json({ data: c })
}))
export default router
