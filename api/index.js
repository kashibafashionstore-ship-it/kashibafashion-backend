import { env } from '../src/config/env.js'
import { connectDB } from '../src/config/db.js'
import { createApp } from '../src/app.js'
import Receipt from '../src/models/Receipt.js'
import Seller from '../src/models/Seller.js'

const app = createApp()
let ready // cached across warm invocations

function init() {
  return connectDB(env.mongoUri)
    .then(() => Promise.all([Receipt.init(), Seller.init()]))
    .catch((e) => { ready = null; throw e })
}

export default async function handler(req, res) {
  try {
    ready ||= init()
    await ready
  } catch (e) {
    console.error('DB connect failed:', e.message)
    return res.status(500).json({ error: 'Database connection failed' })
  }
  return app(req, res)
}
