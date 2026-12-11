// import mongoose from 'mongoose'

// export async function connectDB(uri) {
//   mongoose.set('strictQuery', true)
//   await mongoose.connect(uri)
//   // Accounts used to be keyed by email. That unique index would reject every new
//   // mobile-number account (all would have email = null), so remove it if it is still there.
//   try { await mongoose.connection.collection('users').dropIndex('email_1') } catch { /* no such index / collection – fine */ }
//   return mongoose.connection
// }


import mongoose from 'mongoose'
import dns from 'node:dns'

dns.setServers(['8.8.8.8', '8.8.4.4'])

export async function connectDB(uri) {
  try {
    await mongoose.connect(uri)
    console.log('MongoDB connected successfully')
  } catch (error) {
    console.error('MongoDB connection failed:', error.message)
    process.exit(1)
  }
}
