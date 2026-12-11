import { env } from './config/env.js'
import { connectDB } from './config/db.js'
import { createApp } from './app.js'
import Receipt from './models/Receipt.js'
import Seller from './models/Seller.js'

await connectDB(env.mongoUri)
await Promise.all([Receipt.init(), Seller.init()]) // make sure indexes exist
const app = createApp()
app.listen(env.port, () => console.log(`POS API running on http://192.168.29.79:${env.port}/api  (timezone ${env.timezone})`))
