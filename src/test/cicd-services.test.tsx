import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/lib/api-client';
import { EnvironmentProvider } from '@/contexts/EnvironmentContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { CicdPage } from '@/pages/CicdPage';
import { ServicesPage } from '@/pages/ServicesPage';

describe('CicdPage and ServicesPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('shows empty state on ServicesPage when Local Machine is active', async () => {
    vi.spyOn(apiClient, 'getEnvironments').mockResolvedValue([]);
    render(
      <MemoryRouter>
        <ToastProvider>
          <EnvironmentProvider>
            <ServicesPage />
          </EnvironmentProvider>
        </ToastProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByText('Select a remote Linux SSH server')).toBeInTheDocument();
  });

  it('renders deploy monitors and verifies status on CicdPage', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'getEnvironments').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getJenkinsConnections').mockResolvedValue([
      {
        id: 'j-1',
        name: 'Jenkins .46',
        baseUrl: 'http://192.168.1.46:8080',
        username: 'admin',
        insecureTls: false,
        hasToken: true,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
    ]);
    vi.spyOn(apiClient, 'getJenkinsJobs').mockResolvedValue([
      {
        name: 'manage-wifi-be',
        url: 'http://192.168.1.46:8080/job/manage-wifi-be',
        color: 'blue',
        buildable: true,
        inQueue: false,
        lastBuildNumber: 87,
        lastBuildResult: 'SUCCESS',
        lastBuildBuilding: false,
        lastBuildTimestamp: 1000,
        lastBuildDurationMs: 5000,
        lastBuildUrl: null,
      },
    ]);
    vi.spyOn(apiClient, 'getDeployMonitors').mockResolvedValue([
      {
        id: 'm-1',
        name: 'DCDR Backend',
        jenkinsConnectionId: 'j-1',
        jobName: 'manage-wifi-be',
        environmentId: 'env-dc-app-01',
        serviceName: 'wifi-backend.service',
        healthUrl: 'https://wifi-haiphong-uat.duckdns.org/api/portal/init',
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
    ]);
    const verifySpy = vi.spyOn(apiClient, 'getDeployMonitorStatus').mockResolvedValue({
      monitorId: 'm-1',
      name: 'DCDR Backend',
      jobName: 'manage-wifi-be',
      jenkinsConnected: true,
      lastBuildNumber: 87,
      lastBuildResult: 'SUCCESS',
      lastBuildBuilding: false,
      lastBuildTimestamp: 1000,
      lastBuildDurationMs: 5000,
      serviceChecked: true,
      serviceUnit: 'wifi-backend.service',
      serviceActiveState: 'active',
      serviceSubState: 'running',
      serviceActiveSince: 'now',
      healthChecked: true,
      healthStatusCode: 200,
      healthHealthy: true,
      healthLatencyMs: 30,
      healthBodySnippet: '{"status":"UP"}',
      overallStatus: 'HEALTHY',
      checkedAt: '2026-12-01T00:00:00Z',
      message: 'Status verified',
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <EnvironmentProvider>
            <CicdPage />
          </EnvironmentProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('DCDR Backend')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Verify$/i }));
    await waitFor(() => expect(verifySpy).toHaveBeenCalledWith('m-1'));
    expect(await screen.findByText('HEALTHY')).toBeInTheDocument();
    expect(screen.getByText('active/running')).toBeInTheDocument();
  });
});
