import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';

export const notFoundMiddleware = (req, _res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`, [], 'NOT_FOUND'));
};

export const errorHandlerMiddleware = (err, _req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';
  const code = err.code || (statusCode === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR');

  res.status(statusCode).json({
    success: false,
    statusCode,
    code,
    message,
    errors: err.errors || [],
    ...(env.nodeEnv === 'development' && statusCode === 500 ? { stack: err.stack } : {}),
  });
};
