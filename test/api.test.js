import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import request from 'supertest'
import { MongoMemoryServer } from 'mongodb-memory-server'

let mongod, api
before(async () => {
  mongod = process.env.TEST_MONGO_URI ? null : await MongoMemoryServer.create()
  process.env.MONGODB_URI = process.env.TEST_MONGO_URI || mongod.getUri('pos_test')
  const { connectDB } = await import('../src/config/db.js')
  await connectDB(process.env.MONGODB_URI)
  await mongoose.connection.dropDatabase()
  const Seller = (await import('../src/models/Seller.js')).default
  const Receipt = (await import('../src/models/Receipt.js')).default
  await Seller.init(); await Receipt.init()
  const { createApp } = await import('../src/app.js')
  api = request.agent(createApp())
  const r = await api.post('/api/auth/signup').send({ name: 'Boss', mobile: '9876500000', password: 'password1', role: 'admin' }).expect(201)
  api.set('Authorization', `Bearer ${r.body.token}`)
})
after(async () => { await mongoose.disconnect(); await mongod?.stop() })

const ids = {}

test('health', async () => {
  const r = await api.get('/api/health').expect(200)
  assert.equal(r.body.status, 'ok')
})

test('products: create, validate, list, search, update, delete', async () => {
  await api.post('/api/products').send({ name: 'Baby Lotion', category: 'Baby Care', price: -5 }).expect(400)
  await api.post('/api/products').send({ name: 'Baby Lotion', category: 'Nope', price: 5 }).expect(400)
  const a = await api.post('/api/products').send({ name: 'Baby Lotion', category: 'Baby Care', price: 215 }).expect(201)
  const b = await api.post('/api/products').send({ name: 'Face Wash', category: 'Skin Care', price: 185 }).expect(201)
  ids.lotion = a.body.data._id; ids.wash = b.body.data._id
  assert.equal((await api.get('/api/products').expect(200)).body.count, 2)
  assert.equal((await api.get('/api/products?search=lot(').expect(200)).body.count, 0) // regex chars are escaped
  assert.equal((await api.get('/api/products?search=lot').expect(200)).body.count, 1)
  assert.equal((await api.get('/api/products?category=Skin Care').expect(200)).body.data[0].name, 'Face Wash')
  const u = await api.put(`/api/products/${ids.wash}`).send({ price: 199 }).expect(200)
  assert.equal(u.body.data.price, 199)
  await api.put(`/api/products/${ids.wash}`).send({ price: -1 }).expect(400)
  await api.get('/api/products/not-an-id').expect(400)
  await api.get('/api/products/64b64c4f8f1b2a0012345678').expect(404)
  const tmp = await api.post('/api/products').send({ name: 'Temp', category: 'Cosmetics', price: 1 }).expect(201)
  await api.delete(`/api/products/${tmp.body.data._id}`).expect(200)
  await api.delete(`/api/products/${tmp.body.data._id}`).expect(404)
})

test('sellers: create, duplicate (any case), list', async () => {
  const s = await api.post('/api/sellers').send({ name: 'Asha' }).expect(201)
  ids.asha = s.body.data._id
  await api.post('/api/sellers').send({ name: 'asha' }).expect(409)
  await api.post('/api/sellers').send({ name: '  ' }).expect(400)
  assert.equal((await api.get('/api/sellers').expect(200)).body.count, 1)
})

test('receipts: totals computed on server, stored under seller, numbered', async () => {
  const r1 = await api.post('/api/receipts').send({
    sellerId: ids.asha,
    items: [{ productId: ids.lotion, qty: 2, price: 250 }, { productId: ids.wash }, { name: 'Custom soap', price: 0.1, qty: 3 }],
  }).expect(201)
  // 2*250 + 199 + 3*0.10 = 699.30
  assert.equal(r1.body.data.total, 699.3)
  assert.equal(r1.body.data.itemCount, 6)
  assert.equal(r1.body.data.sellerName, 'Asha')
  assert.match(r1.body.data.receiptNo, /^\d{8}-0001$/)
  const r2 = await api.post('/api/receipts').send({ sellerName: 'Ravi', items: [{ name: 'X', price: 100, qty: 1 }] }).expect(201) // new seller on the fly
  assert.match(r2.body.data.receiptNo, /-0002$/)
  ids.r2 = r2.body.data._id
  await api.post('/api/receipts').send({ items: [{ name: 'No seller', price: 50, qty: 1 }] }).expect(201)
  assert.equal((await api.get('/api/sellers').expect(200)).body.count, 2)

  await api.post('/api/receipts').send({ items: [] }).expect(400)
  await api.post('/api/receipts').send({ items: [{ name: 'a', price: -1, qty: 1 }] }).expect(400)
  await api.post('/api/receipts').send({ items: [{ name: 'a', price: 1, qty: 0 }] }).expect(400)
  await api.post('/api/receipts').send({ items: [{ name: 'a', price: 1, qty: 1.5 }] }).expect(400)
  await api.post('/api/receipts').send({ items: [{ productId: '64b64c4f8f1b2a0012345678', qty: 1 }] }).expect(400)
  await api.post('/api/receipts').send({ sellerId: '64b64c4f8f1b2a0012345678', items: [{ name: 'a', price: 1 }] }).expect(404)
})

test('receipt numbers stay unique under parallel requests', async () => {
  const rs = await Promise.all(Array.from({ length: 15 }, () =>
    api.post('/api/receipts').send({ sellerId: ids.asha, items: [{ name: 'p', price: 1, qty: 1 }] })))
  const nos = rs.map((r) => r.body.data.receiptNo)
  assert.equal(new Set(nos).size, 15)
})

test('old bills keep their data after the product is deleted', async () => {
  await api.delete(`/api/products/${ids.lotion}`).expect(200)
  const list = await api.get(`/api/sellers/${ids.asha}/receipts?limit=100`).expect(200)
  const first = list.body.data.find((r) => r.items.some((i) => i.name === 'Baby Lotion'))
  assert.ok(first)
})

test('receipts + sales filters by seller and period', async () => {
  const Receipt = (await import('../src/models/Receipt.js')).default
  const day = 86400000, now = Date.now()
  const old = (ago, total, sellerName, seller) => Receipt.create({
    receiptNo: `OLD-${ago}-${total}`, seller, sellerName, items: [{ name: 'x', price: total, qty: 1, lineTotal: total }],
    itemCount: 1, total, date: new Date(now - ago * day),
  })
  await old(3, 200, 'Asha', ids.asha)       // inside 1 week
  await old(20, 300, 'Asha', ids.asha)      // inside 1 month
  await old(200, 400, 'Asha', ids.asha)     // inside 1 year
  await old(500, 999, 'Asha', ids.asha)     // older than a year

  const ashaToday = (await api.get(`/api/sales/summary?period=today&sellerId=${ids.asha}`).expect(200)).body
  const get = async (period) => (await api.get(`/api/sales/summary?period=${period}&sellerId=${ids.asha}`).expect(200)).body.totals.sales
  const base = ashaToday.totals.sales // 699.30 + 15
  assert.equal(base, 714.3)
  assert.equal(await get('week'), 914.3)
  assert.equal(await get('month'), 1214.3)
  assert.equal(await get('year'), 1614.3)
  assert.equal(await get('all'), 2613.3)

  const all = (await api.get('/api/sales?period=today').expect(200)).body
  assert.equal(all.totals.bills, 15 + 3)
  assert.equal(all.bySeller.length, 3) // Asha, Ravi, No seller
  assert.ok(all.bySeller.some((s) => s.sellerName === 'No seller' && s.total === 50))
  assert.equal(all.receipts.length, 18)
  assert.ok(all.byDay.length >= 1)

  const none = (await api.get('/api/sales/summary?period=today&sellerId=none').expect(200)).body
  assert.equal(none.totals.sales, 50)
  await api.get('/api/sales/summary?period=decade').expect(400)
  await api.get('/api/sales/summary?sellerId=zzz').expect(400)
  const custom = (await api.get(`/api/receipts?sellerId=${ids.asha}&from=2000-01-01&to=2000-01-02`).expect(200)).body
  assert.equal(custom.total, 0)
})

test('seller rename updates old receipts; delete keeps receipts', async () => {
  await api.put(`/api/sellers/${ids.asha}`).send({ name: 'Asha K' }).expect(200)
  const r = await api.get(`/api/sellers/${ids.asha}/receipts?limit=1`).expect(200)
  assert.equal(r.body.data[0].sellerName, 'Asha K')
  await api.delete(`/api/sellers/${ids.asha}`).expect(200)
  const kept = await api.get('/api/receipts?limit=1').expect(200)
  assert.ok(kept.body.total > 0)
})

test('receipt delete', async () => {
  await api.delete(`/api/receipts/${ids.r2}`).expect(200)
  await api.get(`/api/receipts/${ids.r2}`).expect(404)
})

test('settings: defaults, update, validate', async () => {
  const g = await api.get('/api/settings').expect(200)
  assert.equal(g.body.data.receiptWidth, 58)
  const u = await api.put('/api/settings').send({ shopName: 'My Shop', receiptWidth: 80 }).expect(200)
  assert.equal(u.body.data.shopName, 'My Shop')
  assert.equal((await api.get('/api/settings')).body.data.receiptWidth, 80)
  await api.put('/api/settings').send({ receiptWidth: 70 }).expect(400)
  await api.put('/api/settings').send({}).expect(400)
  // new receipts now default to the saved paper width
  const r = await api.post('/api/receipts').send({ items: [{ name: 'a', price: 1 }] }).expect(201)
  assert.equal(r.body.data.paperWidth, 80)
})

test('unknown route and bad JSON', async () => {
  await api.get('/api/nothing').expect(404)
  await api.post('/api/products').set('Content-Type', 'application/json').send('{bad').expect(400)
})

test('auth: mobile-number signup/login; deleted seller cannot log in again', async () => {
  const anon = request(createApp())
  await anon.post('/api/auth/signup').send({ name: 'Meena', mobile: 'meena@x.com', password: 'password1', role: 'seller' }).expect(400)
  const su = await anon.post('/api/auth/signup').send({ name: 'Meena', mobile: '+91 98765-43210', password: 'password1', role: 'seller' }).expect(201)
  assert.equal(su.body.user.mobile, '9876543210')
  await anon.post('/api/auth/signup').send({ name: 'Other', mobile: '9876543210', password: 'password1', role: 'seller' }).expect(409)
  await anon.post('/api/auth/login').send({ mobile: '9876543210', password: 'wrongpass1' }).expect(401)
  const li = await anon.post('/api/auth/login').send({ mobile: '9876543210', password: 'password1' }).expect(200)
  const token = li.body.token
  await anon.get('/api/auth/me').set('Authorization', `Bearer ${token}`).expect(200)

  // seller may add products + categories, but not edit/delete them
  const auth = { Authorization: `Bearer ${token}` }
  await anon.post('/api/categories').set(auth).send({ name: 'Gifts' }).expect(201)
  const p = await anon.post('/api/products').set(auth).send({ name: 'Gift box', category: 'Gifts', price: 10 }).expect(201)
  await anon.put(`/api/products/${p.body.data._id}`).set(auth).send({ price: 1 }).expect(403)
  await anon.delete(`/api/products/${p.body.data._id}`).set(auth).expect(403)

  // seller can list sellers and pick one per receipt (existing only), defaulting to themselves
  const list = await anon.get('/api/sellers').set(auth).expect(200)
  assert.ok(list.body.count >= 1)
  await anon.post('/api/sellers').set(auth).send({ name: 'Hacker' }).expect(403)
  await anon.get(`/api/sellers/${list.body.data[0]._id}`).set(auth).expect(403)
  const own = await anon.post('/api/receipts').set(auth).send({ items: [{ name: 'A', price: 1, qty: 1 }] }).expect(201)
  assert.equal(own.body.data.sellerName, 'Meena')
  const pick = list.body.data.find((x) => x.name !== 'Meena') || list.body.data[0]
  const other = await anon.post('/api/receipts').set(auth).send({ sellerId: pick._id, items: [{ name: 'A', price: 1, qty: 1 }] }).expect(201)
  assert.equal(other.body.data.sellerName, pick.name)
  await anon.post('/api/receipts').set(auth).send({ sellerName: 'Nobody New', items: [{ name: 'A', price: 1, qty: 1 }] }).expect(404)

  // admin deletes the seller → login account is gone too
  const User = (await import('../src/models/User.js')).default
  const sellerId = (await User.findOne({ mobile: '9876543210' })).seller
  await api.delete(`/api/sellers/${sellerId}`).expect(200)
  assert.equal(await User.countDocuments({ mobile: '9876543210' }), 0)
  await anon.get('/api/auth/me').set(auth).expect(401)
  await anon.post('/api/auth/login').send({ mobile: '9876543210', password: 'password1' }).expect(401)
  // and the same person can sign up again fresh
  await anon.post('/api/auth/signup').send({ name: 'Meena', mobile: '9876543210', password: 'password1', role: 'seller' }).expect(201)
})
