import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Row } from '../../application/CrudService.js';
import type { Repository } from '../../application/ports/index.js';

/**
 * Adaptador de persistencia: todas las tablas en un unico archivo JSON (sin dependencias).
 * Sin archivo funciona solo en memoria. Cada escritura reemplaza el archivo de forma atomica.
 */
export class JsonStore {
  private readonly data: Record<string, Record<string, Row>>;

  constructor(private readonly file?: string) {
    this.data = file && existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as typeof this.data) : {};
  }

  get isEmpty(): boolean {
    return Object.values(this.data).every((t) => Object.keys(t).length === 0);
  }

  repository(name: string): Repository<Row> {
    const rows = (this.data[name] ??= {});
    return {
      findAll: async () => Object.values(rows).map((r) => structuredClone(r)),
      findById: async (id) => (rows[id] ? structuredClone(rows[id]) : undefined),
      save: async (row) => {
        rows[row.id] = structuredClone(row);
        this.persist();
      },
      delete: async (id) => {
        delete rows[id];
        this.persist();
      },
      clear: async () => {
        for (const k of Object.keys(rows)) delete rows[k];
        this.persist();
      },
    };
  }

  private persist(): void {
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.data));
    renameSync(tmp, this.file);
  }
}
