// npm run seed  → adds the demo products, default settings and sample sellers (only if the products collection is empty)
import { env } from './config/env.js'
import { connectDB } from './config/db.js'
import Product from './models/Product.js'
import Seller from './models/Seller.js'
import Settings from './models/Settings.js'

const P = (name, category, price) => ({ name, category, price })
export const DEMO_PRODUCTS = [
  P('Matte Lipstick – Ruby Red', 'Cosmetics', 349), P('Kajal Smudge-proof', 'Cosmetics', 149), P('Compact Powder 20g', 'Cosmetics', 225),
  P('Liquid Foundation 30ml', 'Cosmetics', 499), P('Nail Polish', 'Cosmetics', 99), P('Mascara Volumizing', 'Cosmetics', 299),
  P('Baby Lotion 200ml', 'Baby Care', 215), P('Baby Powder 200g', 'Baby Care', 145), P('Baby Shampoo 100ml', 'Baby Care', 130),
  P('Baby Wipes (72 pcs)', 'Baby Care', 199), P('Diaper Pants M (20 pcs)', 'Baby Care', 349), P('Baby Oil 100ml', 'Baby Care', 110),
  P('Face Wash 100ml', 'Skin Care', 185), P('Sunscreen SPF 50 50g', 'Skin Care', 399), P('Moisturizer Cream 100g', 'Skin Care', 275),
  P('Vitamin C Serum 30ml', 'Skin Care', 549), P('Aloe Vera Gel 150g', 'Skin Care', 160),
  P('Shampoo 340ml', 'Hair Care', 320), P('Conditioner 180ml', 'Hair Care', 245), P('Hair Oil 200ml', 'Hair Care', 180), P('Hair Serum 100ml', 'Hair Care', 299),
  P('Body Wash 250ml', 'Personal Care', 235), P('Deodorant Spray 150ml', 'Personal Care', 199), P('Toothpaste 150g', 'Personal Care', 95), P('Hand Wash Refill 750ml', 'Personal Care', 125),
]

const conn = await connectDB(env.mongoUri)
if ((await Product.countDocuments()) === 0) {
  await Product.insertMany(DEMO_PRODUCTS)
  console.log(`Added ${DEMO_PRODUCTS.length} demo products`)
} else console.log('Products already exist – skipped')
await Settings.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true, setDefaultsOnInsert: true })
await Seller.init()
for (const name of ['Asha', 'Ravi']) await Seller.updateOne({ name }, { $setOnInsert: { name } }, { upsert: true, collation: { locale: 'en', strength: 2 } })
console.log('Seed done')
await conn.close()
