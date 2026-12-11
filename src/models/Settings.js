import mongoose from 'mongoose'

// One document only (key = "main")
const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'main', unique: true },
    shopName: { type: String, trim: true, maxlength: 100, default: 'Glow & Care Beauty Store' },
    address: { type: String, trim: true, maxlength: 300, default: 'Shop No. 12, Main Market,\nLucknow, Uttar Pradesh' },
    phone: { type: String, trim: true, maxlength: 30, default: '+91 98765 43210' },
    thankYouMessage: { type: String, trim: true, maxlength: 150, default: 'Thank you! Visit again :)' },
    receiptWidth: { type: Number, enum: { values: [58, 80], message: 'receiptWidth must be 58 or 80' }, default: 58 },
    signupEnabled: { type: Boolean, default: true },
  },
  { timestamps: true },
)

export default mongoose.model('Settings', settingsSchema)
