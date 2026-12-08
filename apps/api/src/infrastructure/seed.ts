import type { CrudService, Row } from '../application/CrudService.js';
import type { Clock, Repository } from '../application/ports/index.js';
import type { ResourceName } from '../application/resources.js';

/** Datos de demo coherentes (fechas relativas a hoy) para ver el panel con contenido. */
export async function seed(crud: Record<ResourceName, CrudService>, settings: Repository<Row>, clock: Clock): Promise<void> {
  const now = clock.now();
  const day = (offset: number) => new Date(now.getTime() + offset * 86400000).toISOString().slice(0, 10);
  const iso = now.toISOString();

  await settings.save({
    id: 'general',
    createdAt: iso,
    updatedAt: iso,
    brandName: 'Clinic CRM',
    currencyPrefix: '$',
    currencyPostfix: '',
    countryCode: '+54',
    showOtherGender: true,
    allowEditClosedEncounter: false,
    defaultSlotMinutes: 30,
    allowSameDayBooking: true,
    specialties: ['Medicina general', 'Pediatria', 'Dermatologia', 'Cardiologia', 'Ginecologia', 'Traumatologia', 'Radiologia'],
    serviceCategories: ['Consulta', 'Control', 'Estudio', 'Procedimiento', 'Telemedicina'],
    bloodGroups: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
    paymentModes: ['Manual', 'Efectivo', 'Tarjeta', 'Transferencia', 'Mercado Pago'],
  });

  const clinics = [
    ['Clinica Central', 'Medicina general', 'Av. Corrientes 1234', 'Buenos Aires', 'Laura', 'Gomez'],
    ['Centro Salud Norte', 'Pediatria', 'Av. Cabildo 2200', 'Buenos Aires', 'Martin', 'Ruiz'],
    ['Consultorios del Sol', 'Dermatologia', 'San Martin 450', 'Cordoba', 'Paula', 'Diaz'],
    ['Instituto Cardio Sur', 'Cardiologia', 'Belgrano 980', 'Rosario', 'Diego', 'Sosa'],
  ];
  for (const [i, [name, spec, address, city, af, al]] of clinics.entries()) {
    await crud.clinics.create({
      name, email: `contacto${i + 1}@clinica.demo`, phone: `11${4000 + i}5566`, specialties: [spec], address, city,
      country: 'Argentina', postalCode: `${1000 + i * 100}`, adminFirstName: af, adminLastName: al, adminEmail: `admin${i + 1}@clinica.demo`, adminPhone: `11${5000 + i}7788`,
    });
  }

  const doctors: [string, string, 'male' | 'female', string[], string[]][] = [
    ['Ana', 'Fernandez', 'female', ['1', '2'], ['Medicina general']],
    ['Carlos', 'Mendez', 'male', ['1'], ['Cardiologia']],
    ['Sofia', 'Lopez', 'female', ['2'], ['Pediatria']],
    ['Javier', 'Torres', 'male', ['3'], ['Dermatologia', 'Medicina general']],
    ['Valeria', 'Romero', 'female', ['4'], ['Cardiologia']],
    ['Lucas', 'Herrera', 'male', ['1', '3'], ['Traumatologia', 'Radiologia']],
  ];
  for (const [i, [firstName, lastName, gender, clinicIds, specialties]] of doctors.entries()) {
    await crud.doctors.create({
      firstName, lastName, gender, clinicIds, specialties, email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@clinica.demo`,
      phone: `11${6000 + i}1234`, experience: 5 + i * 2, qualifications: 'Medico/a - UBA', city: 'Buenos Aires', country: 'Argentina',
    });
  }

  const patients: [string, string, 'male' | 'female', string, string][] = [
    ['Martina', 'Acosta', 'female', '1', 'A+'], ['Joaquin', 'Benitez', 'male', '1', 'O+'], ['Camila', 'Castro', 'female', '2', 'B+'],
    ['Mateo', 'Dominguez', 'male', '3', 'O-'], ['Lucia', 'Molina', 'female', '4', 'AB+'], ['Tomas', 'Suarez', 'male', '1', 'A-'],
    ['Valentina', 'Rios', 'female', '2', 'O+'], ['Nicolas', 'Paz', 'male', '3', 'B-'],
  ];
  for (const [i, [firstName, lastName, gender, clinic, bloodGroup]] of patients.entries()) {
    await crud.patients.create({
      firstName, lastName, gender, bloodGroup, clinicIds: [clinic], email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@mail.demo`,
      phone: `11${7000 + i}4321`, dob: `${1970 + i * 4}-0${(i % 9) + 1}-15`, address: `Calle ${i + 1} 123`, city: 'Buenos Aires', country: 'Argentina',
    });
  }

  await crud.receptionists.create({ firstName: 'Rocio', lastName: 'Vega', gender: 'female', email: 'rocio.vega@clinica.demo', phone: '1170001111', clinicId: '1' });
  await crud.receptionists.create({ firstName: 'Pablo', lastName: 'Ortiz', gender: 'male', email: 'pablo.ortiz@clinica.demo', phone: '1170002222', clinicId: '2' });

  // doctorId -> clinicId principal
  const home: Record<string, string> = { '1': '1', '2': '1', '3': '2', '4': '3', '5': '4', '6': '1' };
  const svcDefs: [string, string, number, number][] = [
    ['Consulta general', 'Consulta', 8000, 30], ['Control', 'Control', 5000, 15], ['Electrocardiograma', 'Estudio', 12000, 30], ['Teleconsulta', 'Telemedicina', 6000, 20],
  ];
  for (const doctorId of Object.keys(home)) {
    for (const [name, category, charges, duration] of svcDefs) {
      await crud.services.create({ name, category, charges, duration, doctorId, clinicId: home[doctorId], telemed: category === 'Telemedicina' });
    }
    await crud.sessions.create({
      doctorId, clinicId: home[doctorId], days: ['mon', 'tue', 'wed', 'thu', 'fri'], slotMinutes: 30,
      morningStart: '09:00', morningEnd: '13:00', eveningStart: '15:00', eveningEnd: '19:00',
    });
  }
  const svcOf = (doctorId: string, idx: number) => String((Number(doctorId) - 1) * 4 + idx + 1);

  const statuses = ['booked', 'booked', 'checkin', 'checkout', 'pending', 'checkout', 'booked', 'cancelled'];
  const modes = ['Manual', 'Efectivo', 'Tarjeta', 'Mercado Pago'];
  const appts: Row[] = [];
  for (let i = 0; i < 16; i++) {
    const doctorId = String((i % 6) + 1);
    const patientId = String((i % 8) + 1);
    let date = day(i - 6);
    const dow = new Date(`${date}T12:00:00Z`).getUTCDay();
    if (dow === 0 || dow === 6) date = day(i - 6 + (dow === 6 ? 2 : 1));
    const hour = 9 + (i % 4);
    const past = date < day(0);
    appts.push(
      await crud.appointments.create({
        clinicId: home[doctorId], doctorId, patientId, serviceIds: [svcOf(doctorId, i % 2), ...(i % 3 === 0 ? [svcOf(doctorId, 1)] : [])].filter((v, k, a) => a.indexOf(v) === k),
        date, start: `${String(hour).padStart(2, '0')}:00`, end: `${String(hour).padStart(2, '0')}:30`,
        status: past ? (i % 2 ? 'checkout' : 'checkin') : statuses[i % statuses.length], paymentMode: modes[i % 4], isFollowUp: i % 5 === 0,
        description: 'Consulta de rutina',
      }),
    );
  }

  await crud.templates.create({
    name: 'Control general', problems: ['Hipertension arterial'], observations: ['TA 130/85', 'FC 72 lpm'], notes: ['Control en 30 dias'],
    prescriptions: [{ name: 'Enalapril 10mg', frequency: '1 cada 12 hs', duration: '30 dias', instruction: 'Despues de las comidas' }],
  });
  await crud.templates.create({ name: 'Consulta pediatrica', problems: [], observations: ['Peso y talla en percentil normal'], notes: ['Calendario de vacunas al dia'], prescriptions: [] });

  await crud.taxes.create({ name: 'IVA servicios', type: 'percent', rate: 10.5 });
  await crud.taxes.create({ name: 'Insumos descartables', type: 'fixed', rate: 500, serviceId: '3' });

  const past = appts.filter((a) => String(a.date) < day(0) && a.status !== 'cancelled');
  for (const [i, a] of past.entries()) {
    const enc = await crud.encounters.create({
      patientId: a.patientId, doctorId: a.doctorId, clinicId: a.clinicId, appointmentId: a.id, date: a.date,
      description: 'Consulta y examen fisico', status: i % 2 ? 'closed' : 'open',
      problems: i % 2 ? ['Cefalea tensional'] : [], observations: ['Paciente lucido, buen estado general'], notes: [],
      prescriptions: i % 2 ? [{ name: 'Ibuprofeno 400mg', frequency: 'cada 8 hs', duration: '5 dias' }] : [],
    });
    const services = (a.serviceIds as string[]).map(async (id) => crud.services.get(id));
    const items = (await Promise.all(services)).map((s) => ({ serviceId: s.id, name: s.name, price: s.charges, quantity: 1, discount: 0 }));
    await crud.bills.create({
      encounterId: enc.id, appointmentId: a.id, patientId: a.patientId, doctorId: a.doctorId, clinicId: a.clinicId, date: a.date,
      items, status: i % 3 === 2 ? 'unpaid' : 'paid', paymentMode: a.paymentMode,
    });
  }
  // facturas historicas para que los reportes muestren varios meses
  for (let m = 1; m <= 10; m++) {
    const doctorId = String((m % 6) + 1);
    const date = `${now.getFullYear()}-${String(m).padStart(2, '0')}-1${m % 9}`;
    await crud.bills.create({
      patientId: String((m % 8) + 1), doctorId, clinicId: home[doctorId], date, status: 'paid', paymentMode: 'Tarjeta',
      items: [{ serviceId: svcOf(doctorId, 0), name: 'Consulta general', price: 8000, quantity: 1 + (m % 3), discount: 0 }],
    });
  }

  await crud.followups.create({ patientId: '1', doctorId: '2', clinicId: '1', date: day(7), priority: 'routine', reason: 'Control de presion arterial', treatmentChain: 'Hipertension (#1)' });
  await crud.followups.create({ patientId: '3', doctorId: '3', clinicId: '2', date: day(3), priority: 'urgent', reason: 'Revisar resultados de laboratorio', treatmentChain: 'Anemia (#2)' });
  await crud.followups.create({ patientId: '5', doctorId: '5', clinicId: '4', date: day(14), priority: 'routine', reason: 'Ecocardiograma de control' });

  await crud.holidays.create({ scope: 'clinic', refId: '1', from: `${now.getFullYear()}-12-25`, to: `${now.getFullYear()}-12-25`, reason: 'Navidad' });
}
