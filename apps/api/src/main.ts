import { fileURLToPath } from 'node:url';
import { createContainer } from './container.js';
import { createApp } from './infrastructure/http/createApp.js';

const port = Number(process.env.API_PORT ?? 3002);
const dataFile = process.env.DATA_FILE ?? fileURLToPath(new URL('../data/db.json', import.meta.url));
const app = createApp(await createContainer({ withSeed: true, dataFile }));

app.listen(port, () => {
  console.log(`Clinic CRM API escuchando en http://localhost:${port}/api (datos: ${dataFile})`);
});
