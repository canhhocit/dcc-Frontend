import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppStatusProvider } from '@/contexts/AppStatusContext';
import { EnvironmentProvider } from '@/contexts/EnvironmentContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { ArgoCdPage } from '@/pages/ArgoCdPage';
import { CicdPage } from '@/pages/CicdPage';
import { ServersPage } from '@/pages/ServersPage';
import { ServicesPage } from '@/pages/ServicesPage';
import { AppShell } from '@/components/layout/AppShell';
import { OverviewPage } from '@/pages/OverviewPage';
import { ContainersPage } from '@/pages/ContainersPage';
import { ImagesPage } from '@/pages/ImagesPage';
import { LogsPage } from '@/pages/LogsPage';
import { AuditPage } from '@/pages/AuditPage';
import { SettingsPage } from '@/pages/SettingsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/servers" element={<ServersPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/cicd" element={<CicdPage />} />
        <Route path="/argocd" element={<ArgoCdPage />} />
        <Route path="/containers" element={<ContainersPage />} />
        <Route path="/images" element={<ImagesPage />} />
        <Route path="/logs" element={<LogsPage />} />
        <Route path="/audit" element={<AuditPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <EnvironmentProvider>
          <AppStatusProvider>
            <AppRoutes />
          </AppStatusProvider>
        </EnvironmentProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
