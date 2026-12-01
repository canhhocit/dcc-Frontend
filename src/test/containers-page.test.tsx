import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppStatusProvider } from '@/contexts/AppStatusContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { ContainersPage } from '@/pages/ContainersPage';
import { apiClient } from '@/lib/api-client';
import type { ContainerSummary, DockerStatus } from '@/types/api';

const onlineDocker: DockerStatus = {
  available: true,
  engineVersion: '27.3.1',
  apiVersion: '1.47',
  os: 'linux',
  architecture: 'x86_64',
  containersRunning: 1,
  containersPaused: 0,
  containersStopped: 1,
  imagesCount: 4,
  message: 'Connected',
};

const mockContainers: ContainerSummary[] = [
  {
    id: 'aaa111222333',
    shortId: 'aaa111222333',
    name: 'api-gateway',
    image: 'nginx:alpine',
    state: 'running',
    status: 'Up 3 hours',
    createdAt: '2026-12-01T04:00:00Z',
    ports: ['0.0.0.0:8080->80/tcp'],
  },
  {
    id: 'bbb444555666',
    shortId: 'bbb444555666',
    name: 'worker-batch',
    image: 'redis:7-alpine',
    state: 'exited',
    status: 'Exited (0) 2 hours ago',
    createdAt: '2026-12-01T02:00:00Z',
    ports: [],
  },
];

function setupMocks() {
  vi.spyOn(apiClient, 'getSystemHealth').mockResolvedValue({
    status: 'UP',
    version: '0.1.0',
    uptimeSeconds: 100,
    timestamp: '2026-12-01T07:00:00Z',
  });
  vi.spyOn(apiClient, 'getSystemOverview').mockRejectedValue(new Error('unused'));
  vi.spyOn(apiClient, 'getSettings').mockRejectedValue(new Error('unused'));
  vi.spyOn(apiClient, 'getDockerStatus').mockResolvedValue(onlineDocker);
  vi.spyOn(apiClient, 'getContainers').mockResolvedValue(mockContainers);
  vi.spyOn(apiClient, 'getAllContainerStats').mockResolvedValue([
    {
      containerId: 'aaa111222333',
      name: 'api-gateway',
      cpuPercent: 3.4,
      memoryUsageBytes: 42 * 1024 * 1024,
      memoryLimitBytes: 512 * 1024 * 1024,
      memoryPercent: 8.2,
      netInputBytes: 1024,
      netOutputBytes: 2048,
      blockInputBytes: 0,
      blockOutputBytes: 0,
      pids: 4,
    },
  ]);
}

describe('ContainersPage', () => {
  it('filters containers by state and search query, and requires confirmation before stopping', async () => {
    setupMocks();
    const stopSpy = vi.spyOn(apiClient, 'stopContainer').mockResolvedValue({
      containerId: 'aaa111222333',
      action: 'stop',
      success: true,
      message: 'Stopped',
    });
    const startSpy = vi.spyOn(apiClient, 'startContainer').mockResolvedValue({
      containerId: 'bbb444555666',
      action: 'start',
      success: true,
      message: 'Started',
    });

    const user = userEvent.setup();

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ToastProvider>
          <AppStatusProvider>
            <ContainersPage />
          </AppStatusProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('api-gateway')).toBeInTheDocument();
      expect(screen.getByText('worker-batch')).toBeInTheDocument();
    });

    // Filter to Running only
    await user.click(screen.getByRole('button', { name: /Running/i }));
    expect(screen.getByText('api-gateway')).toBeInTheDocument();
    expect(screen.queryByText('worker-batch')).not.toBeInTheDocument();

    // Filter to Stopped only and trigger Start
    await user.click(screen.getByRole('button', { name: /Stopped/i }));
    expect(screen.queryByText('api-gateway')).not.toBeInTheDocument();
    expect(screen.getByText('worker-batch')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Start worker-batch' }));
    await waitFor(() => {
      expect(startSpy).toHaveBeenCalledWith('bbb444555666', 'local');
    });

    // Switch back to All, search for api-gateway, and verify Stop opens confirmation modal
    await user.click(screen.getByRole('button', { name: /All/i }));
    await user.type(screen.getByLabelText('Search containers'), 'api-gateway');
    expect(screen.getByText('api-gateway')).toBeInTheDocument();
    expect(screen.queryByText('worker-batch')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Stop api-gateway' }));
    expect(stopSpy).not.toHaveBeenCalled();
    expect(screen.getByText('Stop container "api-gateway"?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Stop Container' }));
    await waitFor(() => {
      expect(stopSpy).toHaveBeenCalledWith('aaa111222333', 'local');
    });
  });
});
