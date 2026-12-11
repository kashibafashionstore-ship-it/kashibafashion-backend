import mongoose from 'mongoose'

const sellerSchema = new mongoose.Schema(
  { name: { type: String, required: [true, 'name is required'], trim: true, maxlength: 80 } },
  { timestamps: true },
)
// seller names are unique, ignoring upper/lower case
sellerSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } })

export default mongoose.model('Seller', sellerSchema)
