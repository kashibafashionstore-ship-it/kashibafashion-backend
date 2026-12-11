import { Router } from 'express'
import crypto from 'node:crypto'
import User from '../models/User.js'
import Seller from '../models/Seller.js'
import { auth, sign } from '../middleware/auth.js'
import { wrap } from '../middleware/common.js'
import { HttpError, badRequest, conflict } from '../utils/httpError.js'
import { resolveSeller } from './receipts.js'
import Settings from '../models/Settings.js'
const router = Router()
const hash = (pw, salt = crypto.randomBytes(16).toString('hex')) => `${salt}:${crypto.scryptSync(pw, salt, 64).toString('hex')}`
const out = (u) => ({ name: u.name, mobile: u.mobile, role: u.role })
// 10-digit Indian mobile number; accepts spaces/dashes and a +91 / 0 prefix
export const cleanMobile = (v) => {
  let d = String(v || '').replace(/\D/g, '')
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2)
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
  return /^[6-9]\d{9}$/.test(d) ? d : ''
}
const signupEnabled = async () => (await Settings.findOne({ key: 'main' }).lean())?.signupEnabled !== false

// Public: no auth middleware
router.get('/signup-status', wrap(async (req, res) => {
  res.json({ data: { signupEnabled: await signupEnabled() } })
}))
router.post('/signup', wrap(async (req, res) => {
  if (!(await signupEnabled()) && (await User.estimatedDocumentCount()) > 0) throw new HttpError(403, 'Signup is currently disabled')
  const { name, password, role, code } = req.body
  const mobile = cleanMobile(req.body.mobile)
  if (!String(name || '').trim()) throw badRequest('Name is required')
  if (!mobile) throw badRequest('Enter a valid 10-digit mobile number')
  if (String(password || '').length < 8) throw badRequest('Password must be 8+ characters')
  if (!['admin', 'seller'].includes(role)) throw badRequest('role must be admin or seller')
  // first admin is free; later admins need ADMIN_SIGNUP_CODE
  if (role === 'admin' && (await User.exists({ role })) && (!process.env.ADMIN_SIGNUP_CODE || code !== process.env.ADMIN_SIGNUP_CODE)) throw new HttpError(403, 'Valid admin code required')
  if (await User.exists({ mobile })) throw conflict('Mobile number already registered')
  let seller = null
  if (role === 'seller') {
    seller = await resolveSeller({ sellerName: name })
    if (await User.exists({ seller: seller._id })) throw conflict('That seller name already has an account')
  }
  const u = await User.create({ name, mobile, role, password: hash(String(password)), seller: seller?._id })
  res.status(201).json({ token: sign(u.id), user: out(u) })
}))
router.post('/login', wrap(async (req, res) => {
  const u = await User.findOne({ mobile: cleanMobile(req.body.mobile) || 'invalid' })
  if (!u || hash(String(req.body.password || ''), u.password.split(':')[0]) !== u.password) throw new HttpError(401, 'Wrong mobile number or password')
  // a seller removed by the admin can never log in again (also cleans up accounts orphaned before this fix)
  if (u.role === 'seller' && !(await Seller.exists({ _id: u.seller }))) {
    await u.deleteOne()
    throw new HttpError(401, 'This seller account has been removed')
  }
  res.json({ token: sign(u.id), user: out(u) })
}))
router.get('/me', auth, (req, res) => res.json({ user: out(req.user) }))
export default router
