import mongoose from 'mongoose'
import { badRequest } from '../utils/httpError.js'
import { dateFilter, resolveRange } from '../utils/period.js'

// Builds the Mongo filter shared by /receipts and /sales
//   sellerId = <id> | none     period = today|week|month|year|all     from / to = dates
export function buildFilter(query, forceSellerId) {
  const range = resolveRange(query)
  const filter = { ...dateFilter(range) }
  const sellerId = forceSellerId ?? query.sellerId
  if (sellerId) {
    if (sellerId === 'none') filter.seller = null
    else if (mongoose.isValidObjectId(sellerId)) filter.seller = new mongoose.Types.ObjectId(sellerId)
    else throw badRequest('sellerId must be a seller id or "none"')
  }
  return { filter, range }
}
