// Money is calculated in integer paise to avoid floating point errors.
export const toPaise = (v) => Math.round((Number(v) || 0) * 100)
export const fromPaise = (p) => p / 100
export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100
