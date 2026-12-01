import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppStatusProvider } from '@/contexts/AppStatusContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { SettingsPage } from '@/pages/SettingsPage';
import { apiClient } from '@/lib/api-client';
import type { AppSettings } from '@/types/api';

const defaultSettings: AppSettings = {
  metricsIntervalSeconds: 2,
  metricsHistorySize: 60,
  defaultLogTail: 200,
  dockerCommandTimeoutSeconds: 15,
  dockerCliPath: 'docker',
  theme: 'dark',
};

describe('SettingsPage', () => {
  it('validates invalid numeric ranges and Docker CLI path before saving, then persists valid changes', async () => {
    vi.spyOn(apiClient, 'getSystemHealth').mockResolvedValue({
      status: 'UP',
      version: '0.1.0',
      uptimeSeconds: 10,
      timestamp: '2026-12-01T07:00:00Z',
    });
    vi.spyOn(apiClient, 'getSystemOverview').mockRejectedValue(new Error('unused'));
    vi.spyOn(apiClient, 'getDockerStatus').mockRejectedValue(new Error('unused'));
    vi.spyOn(apiClient, 'getSettings').mockResolvedValue(defaultSettings);
    vi.spyOn(apiClient, 'getIntegrations').mockResolvedValue([
      {
        id: 'jenkins',
        name: 'Jenkins CI',
        category: 'CI/CD',
        status: 'planned',
        available: false,
        phase: 'Phase 4',
        description: 'Build pipeline visibility',
      },
      {
        id: 'argocd',
        name: 'ArgoCD',
        category: 'GitOps',
        status: 'planned',
        available: false,
        phase: 'Phase 5',
        description: 'GitOps sync monitoring',
      },
    ]);
    const updateSpy = vi.spyOn(apiClient, 'updateSettings').mockResolvedValue({
      ...defaultSettings,
      metricsIntervalSeconds: 5,
      theme: 'light',
    });

    const user = userEvent.setup();

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ToastProvider>
          <AppStatusProvider>
            <SettingsPage />
          </AppStatusProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    const intervalInput = await screen.findByLabelText(/Metrics Sampling Interval/i);
    const cliInput = screen.getByLabelText(/Docker CLI Path/i);

    // Enter invalid values
    await user.clear(intervalInput);
    await user.type(intervalInput, '99');
    await user.clear(cliInput);
    await user.type(cliInput, 'docker;rm -rf /');

    await user.click(screen.getByRole('button', { name: /Save Settings/i }));

    expect(screen.getByText(/between 1 and 30 seconds/i)).toBeInTheDocument();
    expect(screen.getByText(/disallowed shell characters/i)).toBeInTheDocument();
    expect(updateSpy).not.toHaveBeenCalled();

    // Enter valid values and save
    await user.clear(intervalInput);
    await user.type(intervalInput, '5');
    await user.clear(cliInput);
    await user.type(cliInput, 'docker');
    await user.selectOptions(screen.getByLabelText(/Interface Theme/i), 'light');

    await user.click(screen.getByRole('button', { name: /Save Settings/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith({
        ...defaultSettings,
        metricsIntervalSeconds: 5,
        theme: 'light',
      });
    });

    expect(screen.getByText(/Settings saved successfully/i)).toBeInTheDocument();
    expect(screen.getByText('Jenkins CI')).toBeInTheDocument();
    expect(screen.getByText('ArgoCD')).toBeInTheDocument();
  });
});
