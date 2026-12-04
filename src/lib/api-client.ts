import type {
  ApiResponse,
  AppSettings,
  ArgoCdApplicationDto,
  ArgoCdConnectionDto,
  ArgoCdSyncResultDto,
  ArgoCdTestRequest,
  ArgoCdTestResultDto,
  ArgoCdUpsertRequest,
  AuditPage,
  AuthResultDto,
  AuthUserDto,
  BackendLogsDto,
  BackupScope,
  ContainerActionResult,
  ContainerDetail,
  ContainerLogsResponse,
  ContainerStats,
  ContainerSummary,
  CloudActionResultDto,
  CloudConnectionDto,
  CloudConnectionTestRequest,
  CloudConnectionTestResultDto,
  CloudConnectionUpsertRequest,
  CloudResourceDto,
  DeployMonitorDto,
  DeployMonitorStatusDto,
  DeployMonitorUpsertRequest,
  DiscoveredVmDto,
  DockerHubImageDto,
  DockerImage,
  DockerStatus,
  DockerVolumeDto,
  EnvironmentDeleteResult,
  EnvironmentDto,
  EnvironmentSummaryDto,
  EnvironmentTestRequest,
  EnvironmentTestResultDto,
  EnvironmentUpsertRequest,
  ExcelImportResultDto,
  FailoverEventDto,
  ImagePullResult,
  ImageRemoveResult,
  ImportDiscoveredVmRequest,
  IntegrationStatus,
  JenkinsBuildTriggerResultDto,
  JenkinsConnectionDto,
  JenkinsConsoleDto,
  JenkinsJobDto,
  JenkinsTestRequest,
  JenkinsTestResultDto,
  JenkinsUpsertRequest,
  SiteStatusDto,
  SystemHealth,
  SystemMetricsSnapshot,
  SystemOverview,
  VmLogsResponse,
  VmServiceDetailDto,
  VmServiceDto,
  VmTelemetryDto,
} from '@/types/api';

const DEFAULT_BASE_URL = 'http://127.0.0.1:8080';
export const AUTH_TOKEN_STORAGE_KEY = 'dcc.auth.token';

export function getAuthToken(): string | null {
  try {
    const token = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    return token && token.trim() ? token.trim() : null;
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token && token.trim()) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token.trim());
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getApiBaseUrl(): string {
  const envUrl = import.meta.env.VITE_API_BASE_URL;
  if (envUrl !== undefined) {
    return envUrl.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.hostname !== '127.0.0.1' && window.location.hostname !== 'localhost') {
    return '';
  }
  return import.meta.env.PROD ? '' : DEFAULT_BASE_URL;
}

export function buildApiUrl(path: string, query?: Record<string, string | number | boolean | undefined>): string {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') {
        params.set(key, String(value));
      }
    }
  }
  const qs = params.toString();
  const fullUrl = `${base}${normalizedPath}${qs ? `?${qs}` : ''}`;
  if (normalizedPath.includes('/stream') || normalizedPath.endsWith('-stream')) {
    const token = getAuthToken();
    if (token) {
      return `${fullUrl}${qs ? '&' : '?'}token=${encodeURIComponent(token)}`;
    }
  }
  return fullUrl;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown> | null;

  constructor(
    message: string,
    status: number,
    code = 'API_ERROR',
    details?: Record<string, unknown> | null,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(
  path: string,
  options?: RequestInit & { query?: Record<string, string | number | boolean | undefined> },
): Promise<T> {
  const { query, headers, ...fetchOptions } = options ?? {};
  const url = buildApiUrl(path, query);

  let response: Response;
  const authToken = getAuthToken();
  try {
    response = await fetch(url, {
      ...fetchOptions,
      headers: {
        Accept: 'application/json',
        ...(fetchOptions.body ? { 'Content-Type': 'application/json' } : {}),
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...headers,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to connect to DCC backend';
    throw new ApiClientError(
      `Cannot reach backend API (${msg}). Ensure dcc-backend is running at ${getApiBaseUrl() || window.location.origin}.`,
      0,
      'NETWORK_ERROR',
    );
  }

  let payload: ApiResponse<T> | null = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      payload = (await response.json()) as ApiResponse<T>;
    } catch {
      throw new ApiClientError(
        `Invalid JSON response from server (HTTP ${response.status})`,
        response.status,
        'INVALID_JSON',
      );
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/api/v1/auth/')) {
      setAuthToken(null);
      window.dispatchEvent(new CustomEvent('dcc:unauthorized'));
    }
    const errorCode = payload?.error?.code ?? `HTTP_${response.status}`;
    const errorMessage =
      payload?.error?.message ?? `Request failed with status ${response.status} ${response.statusText}`;
    throw new ApiClientError(errorMessage, response.status, errorCode, payload?.error?.details);
  }

  if (!payload) {
    throw new ApiClientError(
      `Unexpected empty response from server (HTTP ${response.status})`,
      response.status,
      'EMPTY_RESPONSE',
    );
  }

  if (!payload.success) {
    throw new ApiClientError(
      payload.error?.message ?? 'API returned an unsuccessful response',
      response.status,
      payload.error?.code ?? 'API_ERROR',
      payload.error?.details,
    );
  }

  return payload.data as T;
}

export const apiClient = {
  // Environments (Local & Remote SSH Servers)
  getEnvironments: () => request<EnvironmentDto[]>('/api/v1/environments'),
  testEnvironment: (payload: EnvironmentTestRequest) =>
    request<EnvironmentTestResultDto>('/api/v1/environments/test', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createEnvironment: (payload: EnvironmentUpsertRequest) =>
    request<EnvironmentDto>('/api/v1/environments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateEnvironment: (id: string, payload: EnvironmentUpsertRequest) =>
    request<EnvironmentDto>(`/api/v1/environments/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteEnvironment: (id: string) =>
    request<EnvironmentDeleteResult>(`/api/v1/environments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  updatePinnedServices: (id: string, pinnedServices: string[]) =>
    request<EnvironmentDto>(`/api/v1/environments/${encodeURIComponent(id)}/pinned-services`, {
      method: 'PUT',
      body: JSON.stringify(pinnedServices),
    }),
  discoverVms: (hostEnvId: string) =>
    request<DiscoveredVmDto[]>(`/api/v1/environments/${encodeURIComponent(hostEnvId)}/discover-vms`),
  importDiscoveredVm: (hostEnvId: string, payload: ImportDiscoveredVmRequest) =>
    request<EnvironmentDto>(`/api/v1/environments/${encodeURIComponent(hostEnvId)}/import-vm`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getVmTelemetry: (hostEnvId: string) =>
    request<VmTelemetryDto[]>(`/api/v1/environments/${encodeURIComponent(hostEnvId)}/vm-telemetry`),
  getEnvironmentSummary: (envId: string) =>
    request<EnvironmentSummaryDto>(`/api/v1/environments/${encodeURIComponent(envId)}/summary`),

  // System
  getSystemHealth: () => request<SystemHealth>('/api/v1/system/health'),
  getSystemOverview: (envId = 'local') =>
    request<SystemOverview>('/api/v1/system/overview', { query: { envId } }),
  getSystemHistory: (limit = 60, envId = 'local') =>
    request<SystemMetricsSnapshot[]>('/api/v1/system/history', { query: { envId, limit } }),
  getSystemMetricsStreamUrl: (envId = 'local') =>
    buildApiUrl('/api/v1/system/metrics/stream', { envId }),
  getRootServerStatusStreamUrl: () =>
    buildApiUrl('/api/v1/environments/status-stream'),

  // Portal Analytics (In-Memory, Zero DB)
  getPortalAnalyticsSummary: (app?: string, minutes = 60) =>
    request<{
      activeUsers5m: number;
      uniqueSessions: number;
      totalVisits: number;
      totalActions: number;
      totalEvents: number;
      apps: string[];
      topEvents: Array<{ name: string; count: number }>;
      topPages: Array<{ name: string; count: number }>;
      topApis: Array<{ name: string; count: number }>;
      timeline: Array<{
        time: string;
        visits: number;
        actions: number;
        total: number;
        topAction: string;
      }>;
      recentEvents: Array<{
        app: string;
        sessionId: string;
        userId: string;
        event: string;
        page: string;
        label: string;
        timestamp: string;
      }>;
    }>('/api/v1/portal-analytics/summary', { query: { app, minutes } }),

  // API Monitoring (new — structured per-request telemetry)
  getApiMonitoringSummary: (minutes = 60) =>
    request<{
      totalRequests: number;
      successCount: number;
      failureCount: number;
      uniqueSessions: number;
      avgLatencyMs: number;
      p95LatencyMs: number;
      dcRequests: number;
      drRequests: number;
      unknownSiteRequests: number;
      topEndpoints: Array<{
        method: string;
        endpoint: string;
        totalRequests: number;
        successCount: number;
        failureCount: number;
        avgLatencyMs: number;
        p95LatencyMs: number;
        dcRequests: number;
        drRequests: number;
      }>;
      statusCodes: Array<{ statusCode: number; count: number }>;
      recentRequests: Array<{
        sessionId: string;
        requestId: string;
        method: string;
        endpoint: string;
        statusCode: number;
        success: boolean;
        durationMs: number;
        deploymentSite: string | null;
        timestamp: string;
      }>;
    }>('/api/v1/portal-analytics/api-summary', { query: { minutes } }),

  clearPortalAnalytics: () =>
    request<null>('/api/v1/portal-analytics/clear', { method: 'DELETE' }),
  sendPortalAnalyticsTestEvent: (payload: {
    app: string;
    sessionId: string;
    userId?: string;
    event: string;
    page: string;
    label?: string;
  }) =>
    request<null>('/api/v1/portal-analytics/collect', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Docker Status & Containers
  getDockerStatus: (envId = 'local') =>
    request<DockerStatus>('/api/v1/docker/status', { query: { envId } }),
  getContainers: (all = true, envId = 'local') =>
    request<ContainerSummary[]>('/api/v1/docker/containers', { query: { all, envId } }),
  getContainerDetail: (id: string, envId = 'local') =>
    request<ContainerDetail>(`/api/v1/docker/containers/${encodeURIComponent(id)}`, {
      query: { envId },
    }),
  startContainer: (id: string, envId = 'local') =>
    request<ContainerActionResult>(`/api/v1/docker/containers/${encodeURIComponent(id)}/start`, {
      method: 'POST',
      query: { envId },
    }),
  stopContainer: (id: string, envId = 'local') =>
    request<ContainerActionResult>(`/api/v1/docker/containers/${encodeURIComponent(id)}/stop`, {
      method: 'POST',
      query: { envId },
    }),
  restartContainer: (id: string, envId = 'local') =>
    request<ContainerActionResult>(`/api/v1/docker/containers/${encodeURIComponent(id)}/restart`, {
      method: 'POST',
      query: { envId },
    }),
  getAllContainerStats: (envId = 'local') =>
    request<ContainerStats[]>('/api/v1/docker/containers/stats', { query: { envId } }),
  getContainerStats: (id: string, envId = 'local') =>
    request<ContainerStats>(`/api/v1/docker/containers/${encodeURIComponent(id)}/stats`, {
      query: { envId },
    }),

  // Docker Images
  getImages: (envId = 'local') =>
    request<DockerImage[]>('/api/v1/docker/images', { query: { envId } }),
  pullImage: (reference: string, envId = 'local') =>
    request<ImagePullResult>('/api/v1/docker/images/pull', {
      method: 'POST',
      query: { envId },
      body: JSON.stringify({ reference }),
    }),
  removeImage: (id: string, force = false, envId = 'local') =>
    request<ImageRemoveResult>(`/api/v1/docker/images/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      query: { force, envId },
    }),
  getVolumes: (envId = 'local') =>
    request<DockerVolumeDto[]>('/api/v1/docker/volumes', { query: { envId } }),
  removeVolume: (name: string, envId = 'local') =>
    request<{ volumeName: string; removed: boolean; message: string }>(
      `/api/v1/docker/volumes/${encodeURIComponent(name)}`,
      { method: 'DELETE', query: { envId } },
    ),
  searchDockerHub: (q: string, envId = 'local') =>
    request<DockerHubImageDto[]>('/api/v1/docker/hub/search', { query: { q, envId } }),

  // Logs
  getContainerLogs: (id: string, tail = 200, timestamps = true, envId = 'local') =>
    request<ContainerLogsResponse>(`/api/v1/logs/containers/${encodeURIComponent(id)}`, {
      query: { tail, timestamps, envId },
    }),
  getContainerLogStreamUrl: (id: string, tail = 100, timestamps = true, envId = 'local') =>
    buildApiUrl(`/api/v1/logs/containers/${encodeURIComponent(id)}/stream`, {
      tail,
      timestamps,
      envId,
    }),

  // Settings
  getSettings: () => request<AppSettings>('/api/v1/settings'),
  updateSettings: (settings: AppSettings) =>
    request<AppSettings>('/api/v1/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  // Audit
  getAuditLogs: (params?: { page?: number; size?: number; action?: string; status?: string }) =>
    request<AuditPage>('/api/v1/audit', {
      query: {
        page: params?.page ?? 0,
        size: params?.size ?? 25,
        action: params?.action ?? '',
        status: params?.status ?? '',
      },
    }),

  // Integrations
  getIntegrations: () => request<IntegrationStatus[]>('/api/v1/integrations'),

  // VM Systemd & Journalctl
  getVmServices: (envId: string) =>
    request<VmServiceDto[]>('/api/v1/vm/services', { query: { envId } }),
  getVmServiceDetail: (unit: string, envId: string) =>
    request<VmServiceDetailDto>(`/api/v1/vm/services/${encodeURIComponent(unit)}`, {
      query: { envId },
    }),
  getVmServiceLogs: (unit: string, tail = 200, envId: string) =>
    request<VmLogsResponse>('/api/v1/vm/logs', { query: { unit, tail, envId } }),
  getVmServiceLogStreamUrl: (unit: string, tail = 100, envId: string) =>
    buildApiUrl('/api/v1/vm/logs/stream', { unit, tail, envId }),
  restartVmService: (unit: string, envId: string) =>
    request<{ unit: string; restarted: boolean; message: string }>(
      `/api/v1/vm/services/${encodeURIComponent(unit)}/restart`,
      { method: 'POST', query: { envId } },
    ),
  getVmFileLogs: (path: string, tail = 200, envId: string) =>
    request<VmLogsResponse>('/api/v1/vm/files/logs', { query: { path, tail, envId } }),
  getVmFileLogStreamUrl: (path: string, tail = 100, envId: string) =>
    buildApiUrl('/api/v1/vm/files/logs/stream', { path, tail, envId }),

  // CI/CD (Jenkins & Deploy Monitors)
  getJenkinsConnections: () => request<JenkinsConnectionDto[]>('/api/v1/cicd/jenkins'),
  testJenkinsConnection: (payload: JenkinsTestRequest) =>
    request<JenkinsTestResultDto>('/api/v1/cicd/jenkins/test', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createJenkinsConnection: (payload: JenkinsUpsertRequest) =>
    request<JenkinsConnectionDto>('/api/v1/cicd/jenkins', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateJenkinsConnection: (id: string, payload: JenkinsUpsertRequest) =>
    request<JenkinsConnectionDto>(`/api/v1/cicd/jenkins/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteJenkinsConnection: (id: string) =>
    request<{ id: string; deleted: boolean; message: string }>(
      `/api/v1/cicd/jenkins/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),
  getJenkinsJobs: (connectionId: string) =>
    request<JenkinsJobDto[]>(`/api/v1/cicd/jenkins/${encodeURIComponent(connectionId)}/jobs`),
  getJenkinsBuildConsole: (
    connectionId: string,
    jobName: string,
    buildNumber: number,
    start = 0,
  ) =>
    request<JenkinsConsoleDto>(
      `/api/v1/cicd/jenkins/${encodeURIComponent(connectionId)}/builds/${buildNumber}/console`,
      { query: { job: jobName, start } },
    ),
  triggerJenkinsBuild: (connectionId: string, jobName: string) =>
    request<JenkinsBuildTriggerResultDto>(
      `/api/v1/cicd/jenkins/${encodeURIComponent(connectionId)}/build`,
      { method: 'POST', query: { job: jobName } },
    ),
  getDeployMonitors: () => request<DeployMonitorDto[]>('/api/v1/cicd/monitors'),
  createDeployMonitor: (payload: DeployMonitorUpsertRequest) =>
    request<DeployMonitorDto>('/api/v1/cicd/monitors', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteDeployMonitor: (id: string) =>
    request<{ id: string; deleted: boolean; message: string }>(
      `/api/v1/cicd/monitors/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),
  getDeployMonitorStatus: (id: string) =>
    request<DeployMonitorStatusDto>(`/api/v1/cicd/monitors/${encodeURIComponent(id)}/status`),

  // ArgoCD (Phase 5)
  getArgoCdConnections: () => request<ArgoCdConnectionDto[]>('/api/v1/argocd/connections'),
  testArgoCdConnection: (payload: ArgoCdTestRequest) =>
    request<ArgoCdTestResultDto>('/api/v1/argocd/connections/test', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createArgoCdConnection: (payload: ArgoCdUpsertRequest) =>
    request<ArgoCdConnectionDto>('/api/v1/argocd/connections', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteArgoCdConnection: (id: string) =>
    request<{ id: string; deleted: boolean; message: string }>(
      `/api/v1/argocd/connections/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),
  getArgoCdApplications: (connectionId: string) =>
    request<ArgoCdApplicationDto[]>(
      `/api/v1/argocd/connections/${encodeURIComponent(connectionId)}/applications`,
    ),
  syncArgoCdApplication: (connectionId: string, appName: string) =>
    request<ArgoCdSyncResultDto>(
      `/api/v1/argocd/connections/${encodeURIComponent(connectionId)}/sync`,
      { method: 'POST', query: { app: appName } },
    ),

  // Cloud Apps (Vercel, Render, Neon, Supabase)
  getCloudConnections: (filters?: { layer?: string; provider?: string }) =>
    request<CloudConnectionDto[]>('/api/v1/cloud/connections', { query: filters }),
  getCloudResources: (filters?: { layer?: string; provider?: string }) =>
    request<CloudResourceDto[]>('/api/v1/cloud/resources', { query: filters }),
  createCloudConnection: (payload: CloudConnectionUpsertRequest) =>
    request<CloudConnectionDto>('/api/v1/cloud/connections', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCloudConnection: (id: string, payload: CloudConnectionUpsertRequest) =>
    request<CloudConnectionDto>(`/api/v1/cloud/connections/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteCloudConnection: (id: string) =>
    request<{ id: string; deleted: boolean }>(
      `/api/v1/cloud/connections/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),
  testCloudConnection: (payload: CloudConnectionTestRequest) => {
    const path = payload.connectionId
      ? `/api/v1/cloud/connections/${encodeURIComponent(payload.connectionId)}/test`
      : '/api/v1/cloud/connections/test';
    return request<CloudConnectionTestResultDto>(path, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  redeployCloudResource: (connectionId: string, resourceId: string) =>
    request<CloudActionResultDto>(
      `/api/v1/cloud/connections/${encodeURIComponent(connectionId)}/resources/${encodeURIComponent(resourceId)}/redeploy`,
      { method: 'POST' },
    ),
  checkCloudHealth: (connectionId: string) =>
    request<CloudConnectionTestResultDto>(
      `/api/v1/cloud/connections/${encodeURIComponent(connectionId)}/health-check`,
      { method: 'POST' },
    ),

  // Excel Backup & Migration
  exportExcelBackup: async (scopes: BackupScope[], includeSecrets: boolean): Promise<Blob> => {
    const url = buildApiUrl('/api/v1/backup/excel', {
      scopes: scopes.join(','),
      includeSecrets,
    });
    const token = getAuthToken();
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) {
      throw new ApiClientError(`Export failed (HTTP ${res.status})`, res.status);
    }
    return res.blob();
  },
  importExcelBackup: async (file: File, overwrite: boolean): Promise<ExcelImportResultDto> => {
    const url = buildApiUrl('/api/v1/backup/excel/import', { overwrite });
    const formData = new FormData();
    formData.append('file', file);
    const token = getAuthToken();
    const res = await fetch(url, {
      method: 'POST',
      body: formData,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    const payload = (await res.json()) as ApiResponse<ExcelImportResultDto>;
    if (!res.ok || !payload.success || !payload.data) {
      throw new ApiClientError(
        payload.error?.message || `Import failed (HTTP ${res.status})`,
        res.status,
        payload.error?.code,
      );
    }
    return payload.data;
  },

  // Authentication
  login: (username: string, password: string) =>
    request<AuthResultDto>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  register: (username: string, password: string, email?: string) =>
    request<AuthResultDto>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password, email: email || undefined }),
    }),
  getCurrentUser: () => request<AuthUserDto>('/api/v1/auth/me'),

  // Admin DC/DR Log Viewer
  getAdminSiteStatus: (envId: string) =>
    request<SiteStatusDto>(`/api/v1/admin/logs/site-status?${new URLSearchParams({ envId }).toString()}`),
  getAdminBackendLogs: (envId: string, lines = 100) =>
    request<BackendLogsDto>(
      `/api/v1/admin/logs/backend?${new URLSearchParams({ envId, lines: String(lines) }).toString()}`,
    ),
  getAdminFailoverEvents: (envId: string, lines = 50) =>
    request<FailoverEventDto[]>(
      `/api/v1/admin/logs/failover?${new URLSearchParams({ envId, lines: String(lines) }).toString()}`,
    ),
};
