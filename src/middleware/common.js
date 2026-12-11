import mongoose from 'mongoose'
import { env } from '../config/env.js'
import { HttpError, badRequest } from '../utils/httpError.js'

// async route handlers: forward rejections to the error handler
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

// router.param('id', validId)
export const validId = (req, res, next, id) =>
  mongoose.isValidObjectId(id) ? next() : next(badRequest(`Invalid id: ${id}`))

export function apiKey(req, res, next) {
  if (!env.apiKey) return next()
  if (req.get('x-api-key') === env.apiKey) return next()
  next(new HttpError(401, 'Missing or invalid x-api-key'))
}

export const notFoundHandler = (req, res, next) => next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`))

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let status = err.status || 500
  let message = err.message || 'Server error'
  let details = err.details

  if (err instanceof mongoose.Error.ValidationError) {
    status = 400
    details = Object.values(err.errors).map((e) => e.message)
    message = details[0]
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400
    message = `Invalid value for ${err.path}`
  } else if (err.code === 11000) {
    status = 409
    message = 'Duplicate value – that record already exists'
  } else if (err.type === 'entity.parse.failed') {
    status = 400
    message = 'Request body is not valid JSON'
  }

  if (status >= 500) console.error(err)
  res.status(status).json({ error: { message: status >= 500 ? 'Server error' : message, details } })
}
