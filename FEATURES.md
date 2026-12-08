# Inventario de funcionalidades (demo de referencia: KiviCare, panel de administrador)

Relevado navegando el demo con el usuario administrador. Abajo, qué hace cada sección y qué implementa Clinic CRM.
Leyenda: ✅ implementado · ➖ fuera de alcance (integraciones externas / plugin de WordPress).

## Layout general
- **Sidebar** blanca (~265px) con logo, grupos con título en mayúsculas (MAIN, USERS, CLINIC, FINANCIAL, SYSTEM, SUPPORT), ítems con ícono, submenús desplegables (Appointments, Encounters), ítem activo con fondo azul claro y radio 6px, botón para colapsar, tarjeta de usuario abajo. ✅
- **Header** superior con accesos rápidos (Sync App, Booking Widget, Explore products), selector de rol, idioma, modo claro/oscuro, pantalla completa. ✅ (rol, tema claro/oscuro, pantalla completa; Sync App / Booking widget ➖)
- **Breadcrumb** "Home » Sección" sobre cada página, título de tarjeta y acciones a la derecha. ✅
- Estilo: fondo gris claro (#F5F6FA), tarjetas blancas sin borde con sombra suave, primario azul (#5670CC), acento coral para filtros/agregar, tipografía Inter, encabezado de tablas en primario con texto blanco, badges de estado de color, avatares con iniciales. ✅

## MAIN
### Dashboard ✅
- Selector de rango de fechas + botón "Apply Filter".
- 6 tarjetas KPI con ícono: total de citas, pacientes, clínicas, doctores, servicios activos, ingresos totales.
- Widgets: próximas citas (paciente, fecha/hora, clínica, servicios, doctor; "View All"), top doctores (por cantidad de citas), estado de reservas (Booked / Check-in / Check-out / Pending / Cancelled con cantidad y %), historial de pagos (tabla: paciente, fecha, doctor, clínica, servicios, cargo, medio de pago, estado).

### Calendar ✅
- Calendario de citas con vistas Month / Week / Day, botón Today, navegación anterior/siguiente, zona horaria.
- Eventos "Dr. X - Paciente" y "Follow-up: Paciente", "+N more" por día. Filtros (clínica, doctor). Click en evento → editar cita.

### Appointments
- **Appointment List** ✅: pestaña/selector Upcoming / Past / All, rango de fechas, búsqueda libre, exportar (CSV), checkbox de selección masiva, columnas: detalle (paciente, doctor, clínica), fecha y hora, servicio, cargos, medio de pago, estado, acciones (editar, cambiar estado, eliminar, iniciar encuentro). "Add Appointment", "Import Data" (➖), "Filters" (clínica, doctor, estado). Paginación.
- **Formulario de cita** (página /add) ✅: clínica*, doctor*, servicios* (multi), paciente*, ¿es seguimiento?, fecha* (calendario), horario disponible* (slots según sesiones del doctor y citas ocupadas), estado*, descripción, resumen lateral de servicios con total.
- **Follow-ups** ✅: lista con detalle (paciente/doctor/clínica), fecha, prioridad (Routine/Urgent…), motivo, cadena de tratamiento, estado, acciones. Filtros upcoming/rango/búsqueda.

### Encounters
- **Encounters List** ✅: ID, detalle (paciente/doctor/clínica), fecha, estado (Open/Closed), acciones (editar, abrir dashboard del encuentro, eliminar). "Add Encounter", filtro por estado y fecha, búsqueda, paginación.
- **Encounter dashboard** ✅: resumen (sobre paciente, sobre clínica, descripción), selector de plantilla de encuentro, pestañas Clinical Details (problemas, observaciones, notas, recetas), Body Chart (➖ se reemplaza por notas por zona), Follow-Up (crear seguimiento). Botones Print, Close Encounter, Back. Generar factura desde el encuentro.
- **Encounter Templates** ✅: lista ID / nombre / acciones, búsqueda, "Add Template" (problemas, observaciones, notas y recetas predefinidas).

## USERS
- **Patients** ✅: ID, paciente (nombre + email), clínica, teléfono, fecha de alta, estado (switch activo/inactivo), acciones (perfil, editar, eliminar). Filtros, búsqueda, rango de fechas. Formulario: nombre*, apellido*, clínicas*, email*, teléfono*, fecha de nacimiento, estado*, grupo sanguíneo, género*, dirección, ciudad, país, código postal. **Perfil de paciente** con citas, encuentros y facturas.
- **Doctors** ✅: ID, doctor, clínicas, teléfono, especialidades (chips +N), estado, acciones. Formulario: nombre*, apellido*, email*, clínicas*, teléfono*, nacimiento, especialidades*, años de experiencia, estado*, género*, descripción, dirección, ciudad, país, CP, calificaciones.
- **Receptionists** ✅: ID, recepcionista, clínica, teléfono, estado, acciones. Formulario similar.

## CLINIC
- **Clinics** ✅: ID, clínica (nombre + email), admin de la clínica, teléfono, especialidades, dirección, estado, acciones. Formulario: nombre*, email*, teléfono*, estado*, especialidades*, dirección*, país*, ciudad*, CP*, URL de mapa + datos del admin (nombre, apellido, email, teléfono, nacimiento, género).
- **Services** ✅: ID, servicio, clínica y doctor, cargo, duración, categoría, estado, acciones. Formulario: categoría*, nombre*, cargo*, telemedicina*, clínica*, doctor*, duración, estado*, multi selección al reservar, servicio público.
- **Doctor Sessions** ✅: ID, doctor, clínica, días, duración del turno (time slot), acciones. Formulario: doctor, clínica, días de la semana, duración del slot, horario mañana/tarde. Se usan para calcular slots libres.

## FINANCIAL
- **Taxes** ✅: ID, nombre, tasa (% o fija), clínica, doctor, servicio, estado, acciones. Filtro.
- **Billing Records** ✅: Bill ID, detalle (paciente/doctor/clínica), fecha, servicios, importe (precio, descuento, total), estado (Paid/Unpaid), acciones (ver, ir al encuentro, editar, eliminar). "Add Bill".
- **Detalle de factura** ✅: datos de factura, paciente, doctor, clínica, tabla de servicios, subtotal, descuento, impuestos aplicados, total. Print Bill (➖ Email).
- **Reports** ✅: filtros clínica / doctor / mes / año; gráficos: ingresos por clínica (dona), ingresos por mes y clínica (barras), ingresos por doctor, cantidad de citas por clínica y por doctor; Export CSV en cada uno.

## SYSTEM
- **Activity Logs** ✅: fecha/hora, prioridad, categoría, usuario, acción, estado, ver detalle; exportar, reset. Se registra cada alta/edición/baja de la API.
- **Settings** ✅ parcial: General (prefijo/sufijo de moneda, código de país, mostrar género "otro", permitir editar encuentro cerrado), Appointment Setting (duración por defecto, permitir reservar mismo día), Holidays (CRUD de feriados de clínica/doctor que bloquean slots), Listings (especialidades, categorías de servicio, grupos sanguíneos), Branding (nombre, colores). ➖ Email/SMS/WhatsApp templates, Google Calendar/Meet, Zoom, Webhooks, Payment gateways, App configuration, Permissions, Custom forms/fields, Consent, Widget.

## SUPPORT
- Get Help / Request Features / documentación ➖ (enlaces externos del vendedor; en Clinic CRM se reemplazan por una página "Ayuda" simple).
