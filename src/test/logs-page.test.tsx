import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppStatusProvider } from '@/contexts/AppStatusContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { LogsPage } from '@/pages/LogsPage';
import { apiClient } from '@/lib/api-client';

describe('LogsPage', () => {
  it('loads static container logs and filters by stream and keyword', async () => {
    vi.spyOn(apiClient, 'getSystemHealth').mockResolvedValue({
      status: 'UP',
      version: '0.1.0',
      uptimeSeconds: 100,
      timestamp: '2026-12-01T07:00:00Z',
    });
    vi.spyOn(apiClient, 'getSystemOverview').mockRejectedValue(new Error('unused'));
    vi.spyOn(apiClient, 'getSettings').mockRejectedValue(new Error('unused'));
    vi.spyOn(apiClient, 'getDockerStatus').mockResolvedValue({
      available: true,
      engineVersion: '27.3.1',
      apiVersion: '1.47',
      os: 'linux',
      architecture: 'x86_64',
      containersRunning: 1,
      containersPaused: 0,
      containersStopped: 0,
      imagesCount: 1,
      message: 'Connected',
    });
    vi.spyOn(apiClient, 'getContainers').mockResolvedValue([
      {
        id: 'c1',
        shortId: 'c1',
        name: 'backend-api',
        image: 'node:22',
        state: 'running',
        status: 'Up 1h',
        createdAt: '2026-12-01T06:00:00Z',
        ports: [],
      },
    ]);
    vi.spyOn(apiClient, 'getContainerLogs').mockResolvedValue({
      containerId: 'c1',
      tail: 200,
      truncated: false,
      lines: [
        { timestamp: '2026-12-01T07:01:00Z', stream: 'stdout', message: 'Server started on port 8080' },
        { timestamp: '2026-12-01T07:01:05Z', stream: 'stderr', message: 'ERROR database timeout' },
        { timestamp: '2026-12-01T07:01:10Z', stream: 'stdout', message: 'Health check OK' },
      ],
    });

    const user = userEvent.setup();

    render(
      <MemoryRouter
        initialEntries={['/logs?container=c1']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <ToastProvider>
          <AppStatusProvider>
            <LogsPage />
          </AppStatusProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    await waitFor(
      () => {
        expect(screen.getByText('Server started on port 8080')).toBeInTheDocument();
        expect(screen.getByText('ERROR database timeout')).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    // Filter by stderr only
    await user.click(screen.getByRole('button', { name: 'stderr' }));
    expect(screen.getByText('ERROR database timeout')).toBeInTheDocument();
    expect(screen.queryByText('Server started on port 8080')).not.toBeInTheDocument();

    // Switch back to All and filter by keyword
    await user.click(screen.getByRole('button', { name: 'All' }));
    await user.type(screen.getByLabelText('Filter logs by keyword'), 'Health check');
    expect(screen.getByText('Health check OK')).toBeInTheDocument();
    expect(screen.queryByText('ERROR database timeout')).not.toBeInTheDocument();
  });
});
