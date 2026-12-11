import mongoose from 'mongoose'
const s = new mongoose.Schema({ name: { type: String, required: true, trim: true, maxlength: 60 } })
s.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } })
export default mongoose.model('Category', s)
