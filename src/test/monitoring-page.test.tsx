import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { apiClient } from '@/lib/api-client';
import { MonitoringPage } from '@/pages/MonitoringPage';
import type { EnvironmentDto, SystemMetricsSnapshot } from '@/types/api';

const activeEnvironment: EnvironmentDto = {
  id: 'server-1',
  name: 'Production Server',
  type: 'SSH_LINUX',
  host: '192.0.2.10',
  port: 22,
  username: 'ops',
  authType: 'PASSWORD',
  keyPath: null,
  hostFingerprint: null,
  dockerEnabled: false,
  jumpEnvId: null,
  pinnedServices: [],
  healthCheckUrl: null,
  hasSecret: true,
  hasPassphrase: false,
  isDefault: false,
  createdAt: null,
  updatedAt: null,
};

const metricHistory: SystemMetricsSnapshot[] = [
  {
    timestamp: '2026-12-03T02:00:00Z',
    cpuUsagePercent: 20,
    memoryUsedBytes: 4 * 1024 ** 3,
    memoryTotalBytes: 8 * 1024 ** 3,
    memoryUsagePercent: 50,
    diskUsedBytes: 20 * 1024 ** 3,
    diskTotalBytes: 100 * 1024 ** 3,
    diskUsagePercent: 20,
    networkRxBytesPerSec: 1024,
    networkTxBytesPerSec: 2048,
    disks: [],
  },
  {
    timestamp: '2026-12-03T02:00:02Z',
    cpuUsagePercent: 60,
    memoryUsedBytes: 5 * 1024 ** 3,
    memoryTotalBytes: 8 * 1024 ** 3,
    memoryUsagePercent: 62.5,
    diskUsedBytes: 21 * 1024 ** 3,
    diskTotalBytes: 100 * 1024 ** 3,
    diskUsagePercent: 21,
    networkRxBytesPerSec: 4096,
    networkTxBytesPerSec: 3072,
    disks: [],
  },
];

vi.mock('@/contexts/EnvironmentContext', () => ({
  useEnvironment: () => ({ activeEnv: activeEnvironment, activeEnvId: activeEnvironment.id }),
}));

vi.mock('@/contexts/AppStatusContext', () => ({
  useAppStatus: () => ({ refreshTick: 0 }),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <LanguageProvider>
        <ToastProvider>
          <MonitoringPage />
        </ToastProvider>
      </LanguageProvider>
    </MemoryRouter>,
  );
}

describe('MonitoringPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    vi.spyOn(apiClient, 'getSystemHistory').mockImplementation(async (limit = 60, envId = 'local') => {
      expect(envId).toBe('server-1');
      return metricHistory.slice(-limit);
    });
  });

  it('loads the selected server history and renders time-series charts', async () => {
    renderPage();

    expect(await screen.findByText('Production Server')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'CPU Usage' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Memory' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Disk Usage' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Network I/O' })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText('60.0%').length).toBeGreaterThan(0);
    });
    expect(apiClient.getSystemHistory).toHaveBeenCalledWith(60, 'server-1');
  });

  it('reloads history when the visible sample range changes', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('img', { name: 'CPU Usage' });

    await user.click(screen.getByRole('button', { name: '120 samples' }));

    await waitFor(() => {
      expect(apiClient.getSystemHistory).toHaveBeenCalledWith(120, 'server-1');
    });
    expect(screen.getByRole('button', { name: '120 samples' })).toHaveAttribute('aria-pressed', 'true');
  });
});
