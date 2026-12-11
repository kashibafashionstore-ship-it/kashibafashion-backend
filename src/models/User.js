import mongoose from 'mongoose'
const s = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  mobile: { type: String, required: true, trim: true }, // 10 digits, e.g. 9876543210
  password: { type: String, required: true },
  role: { type: String, enum: ['admin', 'seller'], required: true },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'Seller', default: null },
}, { timestamps: true })
// partial index: old email-only accounts (no mobile yet) don't collide with each other
s.index({ mobile: 1 }, { unique: true, partialFilterExpression: { mobile: { $type: 'string' } } })
export default mongoose.model('User', s)
