import mongoose from 'mongoose'

export const CATEGORIES = ['Cosmetics', 'Baby Care', 'Skin Care', 'Hair Care', 'Personal Care']

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'name is required'], trim: true, maxlength: 120 },
    category: { type: String, required: [true, 'category is required'], trim: true },
    price: { type: Number, required: [true, 'price is required'], min: [0, 'price cannot be negative'] },
  },
  { timestamps: true },
)
productSchema.index({ name: 1 })
productSchema.index({ category: 1 })

export default mongoose.model('Product', productSchema)
