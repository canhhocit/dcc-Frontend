import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppStatusProvider } from '@/contexts/AppStatusContext';
import { ToastProvider } from '@/contexts/ToastContext';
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
        <AppStatusProvider>
          <AppRoutes />
        </AppStatusProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
