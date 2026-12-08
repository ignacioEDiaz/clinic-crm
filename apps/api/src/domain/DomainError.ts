export type DomainErrorCode = 'VALIDATION' | 'NOT_FOUND' | 'CONFLICT';

/** Error de negocio. El adaptador HTTP traduce cada codigo a un status (400/404/409). */
export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'DomainError';
  }

  static validation(message: string): DomainError {
    return new DomainError('VALIDATION', message);
  }

  static notFound(entity: string, id: string): DomainError {
    return new DomainError('NOT_FOUND', `${entity} ${id} no existe`);
  }

  static conflict(message: string): DomainError {
    return new DomainError('CONFLICT', message);
  }
}
