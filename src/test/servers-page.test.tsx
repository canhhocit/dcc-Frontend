import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/lib/api-client';
import { EnvironmentProvider } from '@/contexts/EnvironmentContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { ServersPage } from '@/pages/ServersPage';
import type { EnvironmentDto } from '@/types/api';

const LOCAL_ENV: EnvironmentDto = {
  id: 'local',
  name: 'Local Machine',
  type: 'LOCAL',
  host: '127.0.0.1',
  port: null,
  username: null,
  authType: 'NONE',
  keyPath: null,
  hostFingerprint: null,
  dockerEnabled: true,
  jumpEnvId: null,
  pinnedServices: [],
  healthCheckUrl: null,
  hasSecret: false,
  hasPassphrase: false,
  isDefault: true,
  createdAt: null,
  updatedAt: null,
};

const REMOTE_ENV: EnvironmentDto = {
  id: 'env-ubuntu-1',
  name: 'Ubuntu VPS',
  type: 'SSH_LINUX',
  host: '203.0.113.10',
  port: 22,
  username: 'ubuntu',
  authType: 'PASSWORD',
  keyPath: null,
  hostFingerprint: 'SHA256:abcdef123456',
  dockerEnabled: true,
  jumpEnvId: null,
  pinnedServices: [],
  healthCheckUrl: null,
  hasSecret: true,
  hasPassphrase: false,
  isDefault: false,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};

function renderServersPage() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <EnvironmentProvider>
          <ServersPage />
        </EnvironmentProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('ServersPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('adds, tests, and deletes a remote SSH server from the UI', async () => {
    const user = userEvent.setup({ delay: null });
    let currentEnvs = [LOCAL_ENV];

    vi.spyOn(apiClient, 'getEnvironments').mockImplementation(async () => currentEnvs);
    vi.spyOn(apiClient, 'getDeployMonitors').mockResolvedValue([]);
    const testSpy = vi.spyOn(apiClient, 'testEnvironment').mockResolvedValue({
      reachable: true,
      hostname: 'ubuntu-vps',
      osName: 'Ubuntu 24.04.1 LTS',
      kernel: '6.8.0-45-generic',
      dockerAvailable: true,
      dockerVersion: '27.3.1',
      hostFingerprint: 'SHA256:abcdef123456',
      latencyMs: 32,
      message: 'Connected to ubuntu-vps',
    });
    const createSpy = vi.spyOn(apiClient, 'createEnvironment').mockImplementation(async () => {
      currentEnvs = [LOCAL_ENV, REMOTE_ENV];
      return REMOTE_ENV;
    });
    const deleteSpy = vi.spyOn(apiClient, 'deleteEnvironment').mockImplementation(async (id) => {
      currentEnvs = [LOCAL_ENV];
      return { id, deleted: true, message: 'Deleted' };
    });

    renderServersPage();

    expect(await screen.findByText('No remote SSH servers configured')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /Add SSH Server/i })[0]);
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText(/Server Name/i), 'Ubuntu VPS');
    await user.type(within(dialog).getByLabelText(/Host \/ Public IP/i), '203.0.113.10');
    await user.type(within(dialog).getByLabelText(/^Username/i), 'ubuntu');

    await user.click(within(dialog).getByRole('button', { name: 'Password' }));
    await user.type(within(dialog).getByLabelText(/^SSH Password/i), 'super-secret');

    await user.click(within(dialog).getByRole('button', { name: /Test Connection/i }));
    await waitFor(() => {
      expect(testSpy).toHaveBeenCalledTimes(1);
    });
    expect(await within(dialog).findByText(/Ubuntu 24.04.1 LTS/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /Add Server/i }));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByText('Ubuntu VPS')).toBeInTheDocument();
    expect(screen.getAllByText('ubuntu@203.0.113.10:22').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /Delete Ubuntu VPS/i }));
    const confirmDialog = await screen.findByRole('dialog');
    await user.click(within(confirmDialog).getByRole('button', { name: /Delete Server/i }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('env-ubuntu-1');
    });
    expect(await screen.findByText('No remote SSH servers configured')).toBeInTheDocument();
  }, 15_000);

  it('displays VM cards and checks latest Jenkins build status', async () => {
    const user = userEvent.setup();
    const vmEnv: EnvironmentDto = {
      ...REMOTE_ENV,
      id: 'env-vm-1',
      name: 'vm-api-01',
      host: '192.168.131.20',
      jumpEnvId: REMOTE_ENV.id,
      pinnedServices: ['dcc-backend.service'],
    };

    vi.spyOn(apiClient, 'getEnvironments').mockResolvedValue([LOCAL_ENV, REMOTE_ENV, vmEnv]);
    vi.spyOn(apiClient, 'getDeployMonitors').mockResolvedValue([
      {
        id: 'mon-1',
        name: 'API Deploy Monitor',
        jenkinsConnectionId: 'jen-1',
        jobName: 'dcc-backend-pipeline',
        environmentId: 'env-vm-1',
        serviceName: 'dcc-backend.service',
        healthUrl: null,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
    ]);
    const statusSpy = vi.spyOn(apiClient, 'getDeployMonitorStatus').mockResolvedValue({
      monitorId: 'mon-1',
      name: 'API Deploy Monitor',
      jobName: 'dcc-backend-pipeline',
      jenkinsConnected: true,
      lastBuildNumber: 42,
      lastBuildResult: 'SUCCESS',
      lastBuildBuilding: false,
      lastBuildTimestamp: Date.now() - 120_000,
      lastBuildDurationMs: 45_000,
      serviceChecked: true,
      serviceUnit: 'dcc-backend.service',
      serviceActiveState: 'active',
      serviceSubState: 'running',
      serviceActiveSince: null,
      healthChecked: false,
      healthStatusCode: null,
      healthHealthy: false,
      healthLatencyMs: null,
      healthBodySnippet: null,
      overallStatus: 'HEALTHY',
      checkedAt: '2026-12-02T08:00:00Z',
      message: 'OK',
    });

    renderServersPage();

    expect(await screen.findByText('vm-api-01')).toBeInTheDocument();
    expect(screen.getByText('dcc-backend-pipeline')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Check Build/i }));
    await waitFor(() => {
      expect(statusSpy).toHaveBeenCalledWith('mon-1');
    });
    expect(await screen.findByText(/#42 SUCCESS/i)).toBeInTheDocument();
  }, 15_000);
});
