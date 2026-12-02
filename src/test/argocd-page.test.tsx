import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/lib/api-client';
import { ToastProvider } from '@/contexts/ToastContext';
import { ArgoCdPage } from '@/pages/ArgoCdPage';

describe('ArgoCdPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('lists applications and syncs with confirmation dialog', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'getArgoCdConnections').mockResolvedValue([
      {
        id: 'argo-1',
        name: 'ArgoCD Dev',
        baseUrl: 'https://argocd.example.com',
        authType: 'TOKEN',
        username: null,
        insecureTls: true,
        hasToken: true,
        hasPassword: false,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
    ]);
    vi.spyOn(apiClient, 'getArgoCdApplications').mockResolvedValue([
      {
        name: 'manage-wifi-be',
        project: 'default',
        namespace: 'manage-wifi',
        repoUrl: 'https://git.dnt.group/k8s/k8s-gitops.git',
        path: 'apps/manage-wifi/backend',
        targetRevision: 'main',
        syncStatus: 'OutOfSync',
        healthStatus: 'Healthy',
        currentRevision: 'abcdef1234567',
        operationPhase: 'Succeeded',
      },
    ]);
    const syncSpy = vi.spyOn(apiClient, 'syncArgoCdApplication').mockResolvedValue({
      connectionId: 'argo-1',
      applicationName: 'manage-wifi-be',
      synced: true,
      message: 'Triggered sync for manage-wifi-be',
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <ArgoCdPage />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('manage-wifi-be', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText('OutOfSync')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Sync/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Sync Application/i }));

    await waitFor(() => expect(syncSpy).toHaveBeenCalledWith('argo-1', 'manage-wifi-be'));
  });
});
