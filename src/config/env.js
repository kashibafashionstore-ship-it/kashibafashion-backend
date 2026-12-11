import 'dotenv/config'

// Day boundaries ("today", "last 7 days"...) are computed in the shop's timezone.
process.env.TZ = process.env.TIMEZONE || 'Asia/Kolkata'

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/shop_pos',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  apiKey: process.env.API_KEY || '',
  timezone: process.env.TZ,
}
