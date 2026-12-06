import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppStatusProvider } from '@/contexts/AppStatusContext';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { EnvironmentProvider } from '@/contexts/EnvironmentContext';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { ArgoCdPage } from '@/pages/ArgoCdPage';
import { CicdPage } from '@/pages/CicdPage';
import { DockerPage } from '@/pages/DockerPage';
import { LoginPage } from '@/pages/LoginPage';
import { ServersPage } from '@/pages/ServersPage';
import { ServicesPage } from '@/pages/ServicesPage';
import { AppShell } from '@/components/layout/AppShell';
import { OverviewPage } from '@/pages/OverviewPage';
import { LogsPage } from '@/pages/LogsPage';
import { AuditPage } from '@/pages/AuditPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { CloudAppsPage } from '@/pages/CloudAppsPage';
import { MonitoringPage } from '@/pages/MonitoringPage';
import { PortalAnalyticsPage } from '@/pages/PortalAnalyticsPage';
import { LogViewerPage } from '@/pages/LogViewerPage';
import { MinioStoragePage } from '@/pages/MinioStoragePage';
import { WebTerminalPage } from '@/pages/WebTerminalPage';
import { DcDrTopologyPage } from '@/pages/DcDrTopologyPage';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-xs text-muted-foreground">
        Loading workspace...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/" element={<OverviewPage />} />
        <Route path="/dcdr-topology" element={<DcDrTopologyPage />} />
        <Route path="/servers" element={<ServersPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/cicd" element={<CicdPage />} />
        <Route path="/cloud-apps" element={<CloudAppsPage />} />
        <Route path="/monitoring" element={<MonitoringPage />} />
        <Route path="/portal-analytics" element={<PortalAnalyticsPage />} />
        <Route path="/argocd" element={<ArgoCdPage />} />
        <Route path="/docker" element={<DockerPage />} />
        <Route path="/containers" element={<Navigate to="/docker?tab=containers" replace />} />
        <Route path="/images" element={<Navigate to="/docker?tab=images" replace />} />
        <Route path="/storage" element={<MinioStoragePage />} />
        <Route path="/web-terminal" element={<WebTerminalPage />} />
        <Route path="/logs" element={<LogsPage />} />
        <Route path="/logs-viewer" element={<LogViewerPage />} />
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
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <EnvironmentProvider>
              <AppStatusProvider>
                <AppRoutes />
              </AppStatusProvider>
            </EnvironmentProvider>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}

export default App;
