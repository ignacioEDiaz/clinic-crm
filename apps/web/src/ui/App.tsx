import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './layout/Layout';
import { AppointmentForm } from './pages/AppointmentForm';
import { BillForm, BillView } from './pages/Bills';
import { Calendar } from './pages/Calendar';
import { Dashboard } from './pages/Dashboard';
import { EncounterDashboard } from './pages/EncounterDashboard';
import { Reports } from './pages/Reports';
import { ResourceForm } from './pages/ResourceForm';
import { ResourceList } from './pages/ResourceList';
import { ActivityLogs, Help, PatientProfile, SettingsPage } from './pages/System';
import { RESOURCE_DEFS } from './resources';

export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/appointments/add" element={<AppointmentForm />} />
        <Route path="/appointments/edit/:id" element={<AppointmentForm />} />
        <Route path="/bills/add" element={<BillForm />} />
        <Route path="/bills/edit/:id" element={<BillForm />} />
        <Route path="/bills/view/:id" element={<BillView />} />
        <Route path="/encounters/dashboard/:id" element={<EncounterDashboard />} />
        <Route path="/patients/profile/:id" element={<PatientProfile />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/logs" element={<ActivityLogs />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/:section" element={<SettingsPage />} />
        <Route path="/help" element={<Help />} />
        {RESOURCE_DEFS.filter((d) => d.name !== 'holidays').map((d) => [
          <Route key={d.name} path={`/${d.name}`} element={<ResourceList key={d.name} def={d} />} />,
          !d.customForm && <Route key={`${d.name}-add`} path={`/${d.name}/add`} element={<ResourceForm key={`${d.name}-add`} def={d} />} />,
          !d.customForm && <Route key={`${d.name}-edit`} path={`/${d.name}/edit/:id`} element={<ResourceForm key={`${d.name}-edit`} def={d} />} />,
        ])}
        <Route path="/holidays/add" element={<ResourceForm def={RESOURCE_DEFS.find((d) => d.name === 'holidays')!} />} />
        <Route path="/holidays/edit/:id" element={<ResourceForm def={RESOURCE_DEFS.find((d) => d.name === 'holidays')!} />} />
        <Route path="/holidays" element={<Navigate to="/settings/holidays" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Layout>
  );
}
