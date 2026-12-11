import { Router } from 'express'
import Settings from '../models/Settings.js'
import { wrap } from '../middleware/common.js'
import { badRequest } from '../utils/httpError.js'

const router = Router()
const FIELDS = ['shopName', 'address', 'phone', 'thankYouMessage', 'receiptWidth', 'signupEnabled']

const load = () => Settings.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })

// GET /api/settings
router.get('/', wrap(async (req, res) => res.json({ data: await load() })))

// PUT or PATCH /api/settings   (send only the fields you want to change)
const update = wrap(async (req, res) => {
  const data = {}
  for (const k of FIELDS) if (req.body?.[k] !== undefined) data[k] = req.body[k]
  if (Object.keys(data).length === 0) throw badRequest(`Send at least one of: ${FIELDS.join(', ')}`)
  const s = await Settings.findOneAndUpdate({ key: 'main' }, { $set: data, $setOnInsert: { key: 'main' } }, { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true })
  res.json({ data: s })
})
router.put('/', update)
router.patch('/', update)

export default router
