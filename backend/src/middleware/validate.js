import { AppError } from '../utils/AppError.js';

export function validate(schema, target = 'body') {
  return function validateMiddleware(req, _res, next) {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new AppError(details[0]?.message || 'Validation failed.', 400, 'VALIDATION_ERROR', details));
    }
    req[target] = result.data;
    return next();
  };
}
