import express from 'express'
import cors from 'cors'
import { env } from './config/env.js'
import { apiKey, errorHandler, notFoundHandler } from './middleware/common.js'
import authRoutes from './routes/auth.js'
import categories from './routes/categories.js'
import { auth, admin, adminWrite, adminExceptAdd, adminExceptList } from './middleware/auth.js'
import products from './routes/products.js'
import sellers from './routes/sellers.js'
import receipts from './routes/receipts.js'
import sales from './routes/sales.js'
import settings from './routes/settings.js'

export function createApp() {
  const app = express()
  const origins = env.corsOrigin === '*' ? '*' : env.corsOrigin.split(',').map((s) => s.trim())
  app.use(cors({ origin: origins }))
  app.use(express.json({ limit: '1mb' }))

  app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }))

  app.use('/api', apiKey)
  app.use('/api/auth', authRoutes)
  app.use('/api/categories', auth, adminExceptAdd, categories)
  app.use('/api/products', auth, adminExceptAdd, products)
  app.use('/api/sellers', auth, adminExceptList, sellers)
  app.use('/api/receipts', auth, receipts)
  app.use('/api/sales', auth, admin, sales)
  app.use('/api/settings', auth, adminWrite, settings)

  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
