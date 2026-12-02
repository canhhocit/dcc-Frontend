import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { apiClient } from '@/lib/api-client';
import { CloudAppsPage } from '@/pages/CloudAppsPage';
import type { CloudConnectionDto, CloudResourceDto } from '@/types/api';

const connection: CloudConnectionDto = {
  id: 'cloud-1',
  name: 'Production Vercel',
  provider: 'VERCEL',
  layer: 'FE',
  baseUrl: 'https://api.vercel.com',
  projectRef: null,
  healthCheckUrl: null,
  hasToken: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const resources: CloudResourceDto[] = [
  {
    id: 'project-fe',
    connectionId: 'cloud-1',
    connectionName: 'Production Vercel',
    provider: 'VERCEL',
    layer: 'FE',
    name: 'Marketing Site',
    status: 'READY',
    url: 'https://marketing.example.com',
    branch: 'main',
    commit: 'abc123',
    region: null,
    updatedAt: '2026-01-01T00:00:00Z',
    details: null,
    redeployable: true,
  },
  {
    id: 'service-be',
    connectionId: 'cloud-2',
    connectionName: 'Render Production',
    provider: 'RENDER',
    layer: 'BE',
    name: 'Public API',
    status: 'BUILDING',
    url: null,
    branch: null,
    commit: null,
    region: 'oregon',
    updatedAt: null,
    details: null,
    redeployable: true,
  },
  {
    id: 'project-db',
    connectionId: 'cloud-3',
    connectionName: 'Neon Main',
    provider: 'NEON',
    layer: 'DB',
    name: 'Application DB',
    status: 'ACTIVE',
    url: null,
    branch: 'main',
    commit: null,
    region: 'us-east-1',
    updatedAt: null,
    details: '1 branch, 1 endpoint',
    redeployable: false,
  },
];

function renderPage() {
  return render(
    <MemoryRouter>
      <LanguageProvider>
        <ToastProvider>
          <CloudAppsPage />
        </ToastProvider>
      </LanguageProvider>
    </MemoryRouter>,
  );
}

describe('CloudAppsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    vi.spyOn(apiClient, 'getCloudConnections').mockResolvedValue([connection]);
    vi.spyOn(apiClient, 'getCloudResources').mockResolvedValue(resources);
  });

  it('renders FE, BE, and DB resource groups with provider statuses', async () => {
    renderPage();

    expect(await screen.findByText('Marketing Site')).toBeInTheDocument();
    expect(screen.getByText('Public API')).toBeInTheDocument();
    expect(screen.getByText('Application DB')).toBeInTheDocument();
    expect(screen.getAllByText('FE').length).toBeGreaterThan(0);
    expect(screen.getAllByText('BE').length).toBeGreaterThan(0);
    expect(screen.getAllByText('DB').length).toBeGreaterThan(0);
    expect(screen.getByText('READY')).toBeInTheDocument();
    expect(screen.getByText('BUILDING')).toBeInTheDocument();
  });

  it('tests and saves a new cloud connection', async () => {
    const user = userEvent.setup();
    const created: CloudConnectionDto = { ...connection, id: 'cloud-new', name: 'New Vercel' };
    const createSpy = vi.spyOn(apiClient, 'createCloudConnection').mockResolvedValue(created);
    const testSpy = vi.spyOn(apiClient, 'testCloudConnection').mockResolvedValue({
      reachable: true,
      latencyMs: 42,
      message: 'Connection successful',
    });

    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Add Connection' }));
    fireEvent.change(screen.getByLabelText('Connection name'), { target: { value: 'New Vercel' } });
    fireEvent.change(screen.getByLabelText('API token / key'), { target: { value: 'vercel-token' } });
    await user.click(screen.getByRole('button', { name: 'Test Connection' }));
    await waitFor(() => expect(testSpy).toHaveBeenCalled());
    await user.click(screen.getByRole('button', { name: 'Save Connection' }));

    await waitFor(() => expect(createSpy).toHaveBeenCalledWith(expect.objectContaining({
      name: 'New Vercel',
      provider: 'VERCEL',
      layer: 'FE',
      apiToken: 'vercel-token',
    })));
  });

  it('deletes a connection only after confirmation', async () => {
    const user = userEvent.setup();
    const deleteSpy = vi.spyOn(apiClient, 'deleteCloudConnection').mockResolvedValue({
      id: connection.id,
      deleted: true,
    });
    renderPage();

    const deleteButtons = await screen.findAllByRole('button', { name: 'Delete Production Vercel' });
    await user.click(deleteButtons[0]);
    expect(screen.getByText('Delete cloud connection?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Delete$/i }));
    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith(connection.id));
  });
});
