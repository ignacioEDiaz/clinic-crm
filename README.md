# Clinic CRM

Panel de gestión para clínicas: citas, calendario, pacientes, doctores, recepcionistas, clínicas, servicios, sesiones de atención, encuentros (historia clínica con recetas y seguimientos), plantillas, impuestos, facturación, reportes, registro de actividad y configuración.

> **UI basada en KiviCare, recreada desde cero.** El código, el CSS, los íconos y la marca son propios de este proyecto; no incluye código, imágenes ni logos de KiviCare. El inventario de funcionalidades relevado está en [FEATURES.md](FEATURES.md).

## Stack

- **API**: Node.js + Express 5 + TypeScript, Clean Architecture / Hexagonal, persistencia en un archivo JSON (`apps/api/data/db.json`) con datos de demo.
- **Web**: React 19 + Vite + React Router + TypeScript, sin librerías de UI (gráficos SVG e íconos propios).

## Cómo correrlo

Requiere Node 20 o superior.

```powershell
npm install
```

```powershell
npm run dev
```

- Web: http://localhost:5174
- API: http://localhost:3002/api (puerto configurable con `API_PORT`)

Otros comandos:

| Comando | Qué hace |
| --- | --- |
| `npm run build` | Compila la API (`apps/api/dist`) y la web (`apps/web/dist`) |
| `npm run typecheck` | Chequeo de tipos de ambos proyectos |
| `npm run reset-data` | Borra la base JSON; al volver a levantar la API se recrean los datos de demo |

## Arquitectura

```
apps/api/src
  domain/          Entidades y reglas puras (turnos libres, superposición de citas, feriados, totales e impuestos de facturas)
  application/     Casos de uso: CrudService genérico + reglas por recurso (resources.ts) y ClinicUseCases
                   (slots, cerrar encuentro, aplicar plantilla, facturar encuentro, tablero, reportes, configuración)
    ports/         Interfaces Repository, Clock y ActivityLogger
  infrastructure/  Adaptadores: JsonStore (persistencia), HTTP Express (createApp), seed de demo
  container.ts     Composición de dependencias
apps/web/src
  domain/          Tipos que consume la UI
  application/     Puerto ClinicGateway
  infrastructure/  HttpClinicGateway (adaptador fetch)
  ui/              Layout, componentes, páginas; resources.tsx define columnas, filtros y formularios de cada módulo
```

Cada alta, edición o baja queda en el **Registro de actividad**. La API valida obligatorios, impide citas superpuestas o en feriados, impide borrar registros con dependencias y calcula cargos, impuestos y totales.

## Personalizar

- **Colores, tipografía, radios y sombras**: variables `--brand-*` y demás al principio de `apps/web/src/ui/theme.css` (incluye modo oscuro).
- **Nombre de la marca, moneda, listados (especialidades, categorías, grupos sanguíneos, medios de pago)**: desde *Configuración* en el propio panel.
- **Agregar un módulo CRUD**: sumar el nombre en `RESOURCES` (`apps/api/src/application/resources.ts`) con sus reglas, y su definición de columnas/campos en `apps/web/src/ui/resources.tsx`.

## Fuera de alcance (respecto del panel de referencia)

Integraciones externas: envío de emails/SMS/WhatsApp, Google Calendar/Meet, Zoom, pasarelas de pago, webhooks, app móvil, importación de datos, permisos por rol (el selector de rol es solo visual) y formularios/campos personalizados. Tampoco hay login: el panel abre directo como administrador de demo.
