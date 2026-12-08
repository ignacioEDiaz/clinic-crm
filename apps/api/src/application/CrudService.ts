import { DomainError } from '../domain/DomainError.js';
import type { Entity } from '../domain/entities.js';
import type { ActivityLogger, Clock, Repository } from './ports/index.js';

export type Row = Entity & Record<string, unknown>;

export interface CrudOptions {
  /** Nombre legible para mensajes y auditoria ("Paciente"). */
  label: string;
  /** Categoria del Activity Log. */
  category: string;
  /** Campos obligatorios en alta. */
  required?: string[];
  /** Valores por defecto en alta. */
  defaults?: Record<string, unknown>;
  /** Regla/calculo previo a guardar: puede completar campos o lanzar DomainError. */
  prepare?: (row: Row, isNew: boolean) => Promise<Row> | Row;
  /** Chequeo antes de eliminar (p. ej. integridad referencial). */
  beforeDelete?: (row: Row) => Promise<void>;
  /** Texto para identificar el registro en el log. */
  describe?: (row: Row) => string;
}

const isEmpty = (v: unknown): boolean => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

/** Caso de uso CRUD generico con ids numericos correlativos (como en el panel de referencia). */
export class CrudService {
  constructor(
    private readonly repo: Repository<Row>,
    private readonly clock: Clock,
    private readonly logger: ActivityLogger,
    readonly opts: CrudOptions,
  ) {}

  async list(): Promise<Row[]> {
    return (await this.repo.findAll()).sort((a, b) => Number(b.id) - Number(a.id));
  }

  async get(id: string): Promise<Row> {
    const row = await this.repo.findById(id);
    if (!row) throw DomainError.notFound(this.opts.label, id);
    return row;
  }

  async create(input: Record<string, unknown>): Promise<Row> {
    const missing = (this.opts.required ?? []).filter((f) => isEmpty(input[f]));
    if (missing.length) throw DomainError.validation(`Faltan campos obligatorios: ${missing.join(', ')}`);
    const now = this.clock.now().toISOString();
    const all = await this.repo.findAll();
    const nextId = String(all.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1);
    let row: Row = { ...this.opts.defaults, ...input, id: nextId, createdAt: now, updatedAt: now };
    if (this.opts.prepare) row = await this.opts.prepare(row, true);
    await this.repo.save(row);
    await this.audit('Crear', row);
    return row;
  }

  async update(id: string, changes: Record<string, unknown>): Promise<Row> {
    const current = await this.get(id);
    const { id: _i, createdAt: _c, ...rest } = changes;
    let row: Row = { ...current, ...rest, id, createdAt: current.createdAt, updatedAt: this.clock.now().toISOString() };
    const missing = (this.opts.required ?? []).filter((f) => isEmpty(row[f]));
    if (missing.length) throw DomainError.validation(`Faltan campos obligatorios: ${missing.join(', ')}`);
    if (this.opts.prepare) row = await this.opts.prepare(row, false);
    await this.repo.save(row);
    await this.audit('Editar', row);
    return row;
  }

  async remove(id: string): Promise<void> {
    const row = await this.get(id);
    await this.opts.beforeDelete?.(row);
    await this.repo.delete(id);
    await this.audit('Eliminar', row, 'medium');
  }

  private async audit(verb: string, row: Row, priority: 'high' | 'medium' | 'low' = 'low'): Promise<void> {
    const name = this.opts.describe?.(row) ?? `#${row.id}`;
    await this.logger.log({ action: `${verb} ${this.opts.label}`, detail: name, category: this.opts.category, priority });
  }
}
