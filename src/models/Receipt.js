import mongoose from 'mongoose'

const itemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null }, // null = custom item
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    qty: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const receiptSchema = new mongoose.Schema(
  {
    receiptNo: { type: String, required: true, unique: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'Seller', default: null },
    sellerName: { type: String, default: '' }, // snapshot, so old bills keep the name even if the seller is deleted
    items: { type: [itemSchema], validate: [(v) => v.length > 0, 'a receipt needs at least one item'] },
    itemCount: { type: Number, required: true },
    total: { type: Number, required: true, min: 0 },
    paperWidth: { type: Number, enum: [58, 80], default: 58 },
    date: { type: Date, default: Date.now },
  },
  { timestamps: true },
)
receiptSchema.index({ date: -1 })
receiptSchema.index({ seller: 1, date: -1 })

export default mongoose.model('Receipt', receiptSchema)
