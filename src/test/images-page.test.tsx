import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppStatusProvider } from '@/contexts/AppStatusContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { ImagesPage } from '@/pages/ImagesPage';
import { apiClient } from '@/lib/api-client';

describe('ImagesPage', () => {
  it('validates pull reference and requires confirmation with optional force flag before removing an image', async () => {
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
      containersRunning: 0,
      containersPaused: 0,
      containersStopped: 0,
      imagesCount: 1,
      message: 'Connected',
    });
    vi.spyOn(apiClient, 'getImages').mockResolvedValue([
      {
        id: 'sha256:1234567890abcdef',
        shortId: '1234567890ab',
        repository: 'nginx',
        tag: 'alpine',
        sizeBytes: 42 * 1024 * 1024,
        createdAt: '2026-11-30T10:00:00Z',
      },
    ]);
    const pullSpy = vi.spyOn(apiClient, 'pullImage').mockResolvedValue({
      reference: 'redis:7-alpine',
      status: 'Pulled',
      outputLines: ['Status: Downloaded newer image for redis:7-alpine'],
    });
    const removeSpy = vi.spyOn(apiClient, 'removeImage').mockResolvedValue({
      imageId: 'sha256:1234567890abcdef',
      removed: true,
      message: 'Removed',
    });

    const user = userEvent.setup();

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ToastProvider>
          <AppStatusProvider>
            <ImagesPage />
          </AppStatusProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('nginx')).toBeInTheDocument();
    });

    // Open Pull dialog and test invalid reference
    await user.click(screen.getByRole('button', { name: /Pull Image/i }));
    const pullDialog = screen.getByRole('dialog');
    const refInput = within(pullDialog).getByLabelText('Image Reference');
    await user.type(refInput, 'bad;ref');
    await user.click(within(pullDialog).getByRole('button', { name: /Pull Image/i }));
    expect(within(pullDialog).getByText(/invalid characters/i)).toBeInTheDocument();
    expect(pullSpy).not.toHaveBeenCalled();

    // Valid pull
    await user.clear(refInput);
    await user.type(refInput, 'redis:7-alpine');
    await user.click(within(pullDialog).getByRole('button', { name: /Pull Image/i }));
    await waitFor(() => {
      expect(pullSpy).toHaveBeenCalledWith('redis:7-alpine', 'local');
    });
    await user.click(within(pullDialog).getByRole('button', { name: 'Close' }));

    // Remove image with force checkbox
    await user.click(screen.getByRole('button', { name: 'Remove nginx:alpine' }));
    expect(removeSpy).not.toHaveBeenCalled();
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Remove Image' }));

    await waitFor(() => {
      expect(removeSpy).toHaveBeenCalledWith('sha256:1234567890abcdef', true, 'local');
    });
  });
});
