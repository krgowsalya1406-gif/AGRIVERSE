import { z } from 'zod';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const fail = (status, message) => { throw new HttpError(status, message); };

export const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const parse = (schema, data) => {
  const r = schema.safeParse(data);
  if (!r.success) {
    const i = r.error.issues[0];
    fail(400, `${i.path.join('.') || 'input'}: ${i.message}`);
  }
  return r.data;
};

export const str = (max = 200) => z.string().trim().min(1).max(max);
export const opt = (max = 200) => z.string().trim().max(max).optional().nullable().transform((v) => v || null);
export const num = z.coerce.number().finite().positive().max(1e9);
export const optNum = z.preprocess((v) => (v === '' || v === undefined ? null : v), z.coerce.number().finite().min(-1e9).max(1e9).nullable());
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD')
  .refine((v) => { const d = new Date(v + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().startsWith(v); }, 'not a real date');
export const optDate = z.preprocess((v) => v || null, date.nullable());
export const id = (v) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 2147483647) fail(404, 'Not found');
  return n;
};

export const auth = (...roles) => (req, res, next) => {
  if (!req.user) return next(new HttpError(401, 'Please sign in'));
  if (roles.length && !roles.includes(req.user.role)) return next(new HttpError(403, 'Your account type cannot do this'));
  next();
};
