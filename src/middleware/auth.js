import crypto from 'node:crypto'
import User from '../models/User.js'
import Seller from '../models/Seller.js'
import { HttpError } from '../utils/httpError.js'
const secret = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex') // set JWT_SECRET to stay logged in across restarts
const mac = (v) => crypto.createHmac('sha256', secret).update(v).digest('base64url')
export const sign = (id) => { const p = `${id}.${Date.now() + 7 * 864e5}`; return `${p}.${mac(p)}` }
export async function auth(req, res, next) {
  const [id, exp, sig = ''] = (req.get('authorization') || '').replace('Bearer ', '').split('.')
  const good = Buffer.from(mac(`${id}.${exp}`)), got = Buffer.from(sig)
  if (got.length !== good.length || !crypto.timingSafeEqual(got, good) || Date.now() > Number(exp)) return next(new HttpError(401, 'Please log in'))
  req.user = await User.findById(id)
  // a deleted seller's token stops working immediately
  if (req.user?.role === 'seller' && !(await Seller.exists({ _id: req.user.seller }))) {
    await req.user.deleteOne()
    req.user = null
  }
  next(req.user ? undefined : new HttpError(401, 'Please log in'))
}
export const admin = (req, res, next) => next(req.user.role === 'admin' ? undefined : new HttpError(403, 'Admin only'))
// sellers may only read the seller list (to pick who a bill is for); everything else stays admin-only
export const adminExceptList = (req, res, next) => (req.method === 'GET' && req.path === '/' ? next() : admin(req, res, next))
export const adminWrite = (req, res, next) => (req.method === 'GET' ? next() : admin(req, res, next))
// sellers may add (POST) products/categories; changing or deleting them stays admin-only
export const adminExceptAdd = (req, res, next) => (req.method === 'GET' || req.method === 'POST' ? next() : admin(req, res, next))
