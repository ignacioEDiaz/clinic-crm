import { ClinicUseCases } from './application/ClinicUseCases.js';
import type { CrudService } from './application/CrudService.js';
import type { ActivityLogger, Clock } from './application/ports/index.js';
import { buildCrudServices, RESOURCES, type Repos, type ResourceName } from './application/resources.js';
import { JsonStore } from './infrastructure/persistence/JsonStore.js';
import { seed } from './infrastructure/seed.js';

export interface Container {
  crud: Record<ResourceName, CrudService>;
  clinic: ClinicUseCases;
}

/** Composicion de dependencias (raiz de la arquitectura hexagonal). */
export async function createContainer(opts: { dataFile?: string; withSeed?: boolean }): Promise<Container> {
  const store = new JsonStore(opts.dataFile);
  const fresh = store.isEmpty;
  const repos = Object.fromEntries(RESOURCES.map((n) => [n, store.repository(n)])) as Repos;
  const settingsRepo = store.repository('settings');
  const clock: Clock = { now: () => new Date() };
  let nextLog = 0;
  const logger: ActivityLogger = {
    async log(e) {
      if (!nextLog) nextLog = (await repos.logs.findAll()).reduce((m, r) => Math.max(m, Number(r.id) || 0), 0);
      const now = clock.now().toISOString();
      await repos.logs.save({ id: String(++nextLog), createdAt: now, updatedAt: now, user: 'admin@clinic.local', priority: 'low', status: 'success', ...e });
    },
  };
  const crud = buildCrudServices(repos, clock, logger);
  if (opts.withSeed && fresh) await seed(crud, settingsRepo, clock);
  return { crud, clinic: new ClinicUseCases(repos, crud, settingsRepo, clock, logger) };
}
