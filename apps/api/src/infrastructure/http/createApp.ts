import cors from 'cors';
import express, { Router, type Request } from 'express';
import type { Container } from '../../container.js';
import { RESOURCES, type ResourceName } from '../../application/resources.js';
import { errorHandler } from './errorHandler.js';

const str = (req: Request, key: string): string | undefined => {
  const v = req.query[key];
  return typeof v === 'string' && v !== '' ? v : undefined;
};

/** Adaptador de entrada HTTP: rutas especificas + CRUD generico para cada recurso. */
export function createApp(c: Container) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  const api = Router();

  api.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  api.get('/dashboard', async (req, res) => {
    res.json(await c.clinic.dashboard({ from: str(req, 'from'), to: str(req, 'to') }));
  });
  api.get('/reports', async (req, res) => {
    res.json(
      await c.clinic.reports({
        year: str(req, 'year') ?? String(new Date().getFullYear()),
        month: str(req, 'month'),
        clinicId: str(req, 'clinicId'),
        doctorId: str(req, 'doctorId'),
      }),
    );
  });
  api.get('/appointments/slots', async (req, res) => {
    const doctorId = str(req, 'doctorId');
    const clinicId = str(req, 'clinicId');
    const date = str(req, 'date');
    if (!doctorId || !clinicId || !date) {
      res.json([]);
      return;
    }
    res.json(await c.clinic.availableSlots({ doctorId, clinicId, date, excludeId: str(req, 'excludeId') }));
  });
  api.post('/encounters/:id/close', async (req, res) => {
    res.json(await c.clinic.closeEncounter(req.params.id));
  });
  api.post('/encounters/:id/apply-template', async (req, res) => {
    res.json(await c.clinic.applyTemplate(req.params.id, String(req.body?.templateId ?? '')));
  });
  api.post('/encounters/:id/bill', async (req, res) => {
    res.status(201).json(await c.clinic.billEncounter(req.params.id));
  });
  api.put('/encounters/:id', async (req, res) => {
    res.json(await c.clinic.updateEncounter(req.params.id, req.body ?? {}));
  });
  api.get('/settings', async (_req, res) => {
    res.json(await c.clinic.getSettings());
  });
  api.put('/settings', async (req, res) => {
    res.json(await c.clinic.updateSettings(req.body ?? {}));
  });
  api.delete('/logs', async (_req, res) => {
    await c.clinic.clearLogs();
    res.status(204).end();
  });

  for (const name of RESOURCES) api.use(`/${name}`, crudRouter(c, name));

  app.use('/api', api);
  app.use(errorHandler);
  return app;
}

function crudRouter(c: Container, name: ResourceName): Router {
  const s = c.crud[name];
  const r = Router();
  r.get('/', async (_req, res) => {
    res.json(await s.list());
  });
  r.get('/:id', async (req, res) => {
    res.json(await s.get(req.params.id));
  });
  r.post('/', async (req, res) => {
    res.status(201).json(await s.create(req.body ?? {}));
  });
  r.put('/:id', async (req, res) => {
    res.json(await s.update(req.params.id, req.body ?? {}));
  });
  r.delete('/:id', async (req, res) => {
    await s.remove(req.params.id);
    res.status(204).end();
  });
  return r;
}
