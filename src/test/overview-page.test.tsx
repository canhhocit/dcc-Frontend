import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppStatusProvider } from '@/contexts/AppStatusContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { OverviewPage } from '@/pages/OverviewPage';
import { apiClient } from '@/lib/api-client';
import type {
  AppSettings,
  DockerStatus,
  IntegrationStatus,
  SystemHealth,
  SystemMetricsSnapshot,
  SystemOverview,
} from '@/types/api';

const mockSnapshot: SystemMetricsSnapshot = {
  timestamp: '2026-12-01T07:30:00Z',
  cpuUsagePercent: 24.5,
  memoryUsedBytes: 8 * 1024 ** 3,
  memoryTotalBytes: 16 * 1024 ** 3,
  memoryUsagePercent: 50.0,
  diskUsedBytes: 250 * 1024 ** 3,
  diskTotalBytes: 500 * 1024 ** 3,
  diskUsagePercent: 50.0,
  networkRxBytesPerSec: 128_000,
  networkTxBytesPerSec: 64_000,
  disks: [
    {
      name: 'Local Disk (C:)',
      mount: 'C:\\',
      totalBytes: 500 * 1024 ** 3,
      usedBytes: 250 * 1024 ** 3,
      usagePercent: 50.0,
    },
  ],
};

const mockOverview: SystemOverview = {
  host: {
    hostname: 'dev-workstation',
    osName: 'Windows',
    osVersion: '11 Pro',
    architecture: 'amd64',
    cpuModel: 'AMD Ryzen 9 7950X',
    physicalCores: 16,
    logicalCores: 32,
    uptimeSeconds: 90061,
  },
  snapshot: mockSnapshot,
};

const mockHealth: SystemHealth = {
  status: 'UP',
  version: '0.1.0',
  uptimeSeconds: 120,
  timestamp: '2026-12-01T07:30:00Z',
};

const mockSettings: AppSettings = {
  metricsIntervalSeconds: 2,
  metricsHistorySize: 60,
  defaultLogTail: 200,
  dockerCommandTimeoutSeconds: 15,
  dockerCliPath: 'docker',
  theme: 'dark',
};

const mockIntegrations: IntegrationStatus[] = [
  {
    id: 'local-system',
    name: 'Local System Telemetry',
    category: 'Monitoring',
    status: 'connected',
    available: true,
    phase: 'Phase 1',
    description: 'OSHI host metrics',
  },
  {
    id: 'jenkins',
    name: 'Jenkins CI',
    category: 'CI/CD',
    status: 'planned',
    available: false,
    phase: 'Phase 4',
    description: 'Planned Jenkins pipeline integration',
  },
];

describe('OverviewPage', () => {
  it('renders host metrics and disk table seamlessly even when Docker Engine is offline', async () => {
    const offlineDocker: DockerStatus = {
      available: false,
      engineVersion: null,
      apiVersion: null,
      os: null,
      architecture: null,
      containersRunning: 0,
      containersPaused: 0,
      containersStopped: 0,
      imagesCount: 0,
      message: 'Cannot connect to the Docker daemon.',
    };

    vi.spyOn(apiClient, 'getSystemHealth').mockResolvedValue(mockHealth);
    vi.spyOn(apiClient, 'getSystemOverview').mockResolvedValue(mockOverview);
    vi.spyOn(apiClient, 'getSystemHistory').mockResolvedValue([mockSnapshot]);
    vi.spyOn(apiClient, 'getDockerStatus').mockResolvedValue(offlineDocker);
    vi.spyOn(apiClient, 'getIntegrations').mockResolvedValue(mockIntegrations);
    vi.spyOn(apiClient, 'getSettings').mockResolvedValue(mockSettings);

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ToastProvider>
          <AppStatusProvider>
            <OverviewPage />
          </AppStatusProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('24.5%').length).toBeGreaterThan(0);
    });

    // Host metrics & details still work
    expect(screen.getAllByText('dev-workstation').length).toBeGreaterThan(0);
    expect(screen.getByText('AMD Ryzen 9 7950X')).toBeInTheDocument();
    expect(screen.getByText('Local Disk (C:)')).toBeInTheDocument();

    // Docker diagnostics stay in the Docker summary instead of a separate warning banner.
    expect(screen.queryByText(/Docker Engine offline/i)).not.toBeInTheDocument();
    expect(screen.getByText('Configure Docker CLI path')).toBeInTheDocument();
    expect(screen.getByText('Jenkins CI')).toBeInTheDocument();
    expect(screen.queryByText(/Phase \d+/i)).not.toBeInTheDocument();
  });
});
