import type { Entity } from '../../domain/entities.js';

/** Puerto de persistencia generico. La infraestructura decide donde se guardan las filas. */
export interface Repository<T extends Entity> {
  findAll(): Promise<T[]>;
  findById(id: string): Promise<T | undefined>;
  save(row: T): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface Clock {
  now(): Date;
}

/** Registro de auditoria (Activity Logs). */
export interface ActivityLogger {
  log(entry: { action: string; detail: string; category: string; priority?: 'high' | 'medium' | 'low'; status?: 'success' | 'failed' }): Promise<void>;
}
