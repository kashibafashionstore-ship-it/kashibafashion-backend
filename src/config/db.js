import mongoose from 'mongoose'
import dns from 'node:dns'

// Helps with mongodb+srv:// lookups on networks with flaky DNS
dns.setServers(['8.8.8.8', '8.8.4.4'])

let connecting
export function connectDB(uri) {
  if (mongoose.connection.readyState === 1) return Promise.resolve(mongoose.connection)
  connecting ||= mongoose
    .connect(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 5 })
    .then((m) => { console.log('MongoDB connected successfully'); return m.connection })
    .catch((e) => { connecting = null; throw e }) // never process.exit() – breaks serverless
  return connecting
}
