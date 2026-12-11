import mongoose from 'mongoose'

// Atomic counters, used for receipt numbers (one counter per day)
const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } })

export default mongoose.model('Counter', counterSchema)

export async function nextSeq(id) {
  const c = await mongoose.model('Counter').findOneAndUpdate(
    { _id: id },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' },
  )
  return c.seq
}
