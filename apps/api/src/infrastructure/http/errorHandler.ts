import type { ErrorRequestHandler } from 'express';
import { DomainError, type DomainErrorCode } from '../../domain/DomainError.js';

const STATUS: Record<DomainErrorCode, number> = { VALIDATION: 400, NOT_FOUND: 404, CONFLICT: 409 };

/** Traduce errores de dominio a HTTP. Lo inesperado es 500 sin filtrar detalles. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof DomainError) {
    res.status(STATUS[err.code]).json({ error: err.code, message: err.message });
    return;
  }
  if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'VALIDATION', message: 'JSON mal formado' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'INTERNAL', message: 'Error interno' });
};
