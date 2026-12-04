export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown> | null;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: ApiError | null;
  timestamp: string;
}

// 1. System
export interface SystemHealth {
  status: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
}

export interface HostInfo {
  hostname: string;
  osName: string;
  osVersion: string;
  architecture: string;
  cpuModel: string;
  physicalCores: number;
  logicalCores: number;
  uptimeSeconds: number;
}

export interface DiskPartitionMetrics {
  name: string;
  mount: string;
  totalBytes: number;
  usedBytes: number;
  usagePercent: number;
}

export interface SystemMetricsSnapshot {
  timestamp: string;
  cpuUsagePercent: number;
  memoryUsedBytes: number;
  memoryTotalBytes: number;
  memoryUsagePercent: number;
  diskUsedBytes: number;
  diskTotalBytes: number;
  diskUsagePercent: number;
  networkRxBytesPerSec: number;
  networkTxBytesPerSec: number;
  disks: DiskPartitionMetrics[];
  activeConnections?: number;
  loadAverage1m?: number;
  interactionsLastMinute?: number;
}

export interface SystemOverview {
  host: HostInfo;
  snapshot: SystemMetricsSnapshot;
}

// 2. Docker Status & Containers
export interface DockerStatus {
  available: boolean;
  engineVersion: string | null;
  apiVersion: string | null;
  os: string | null;
  architecture: string | null;
  containersRunning: number;
  containersPaused: number;
  containersStopped: number;
  imagesCount: number;
  message: string | null;
}

export interface ContainerSummary {
  id: string;
  shortId: string;
  name: string;
  image: string;
  state: string;
  status: string;
  createdAt: string;
  ports: string[];
}

export interface ContainerMount {
  type: string;
  source: string;
  destination: string;
  rw: boolean;
}

export interface ContainerPort {
  containerPort: string;
  hostIp: string | null;
  hostPort: string | null;
  protocol: string;
}

export interface ContainerDetail {
  id: string;
  shortId: string;
  name: string;
  image: string;
  state: string;
  status: string;
  createdAt: string;
  startedAt: string | null;
  restartCount: number;
  platform: string | null;
  command: string | null;
  envKeys: string[];
  mounts: ContainerMount[];
  ports: ContainerPort[];
  networks: string[];
  labels: Record<string, string>;
}

export interface ContainerActionResult {
  containerId: string;
  action: string;
  success: boolean;
  message: string;
}

export interface ContainerStats {
  containerId: string;
  name: string;
  cpuPercent: number;
  memoryUsageBytes: number;
  memoryLimitBytes: number;
  memoryPercent: number;
  netInputBytes: number;
  netOutputBytes: number;
  blockInputBytes: number;
  blockOutputBytes: number;
  pids: number;
}

// 3. Docker Images
export interface DockerImage {
  id: string;
  shortId: string;
  repository: string;
  tag: string;
  sizeBytes: number;
  createdAt: string;
}

export interface ImagePullResult {
  reference: string;
  status: string;
  outputLines: string[];
}

export interface ImageRemoveResult {
  imageId: string;
  removed: boolean;
  message: string;
}

export interface DockerVolumeDto {
  name: string;
  driver: string;
  mountpoint: string;
  scope: string;
}

export interface DockerHubImageDto {
  name: string;
  description: string;
  starCount: number;
  official: boolean;
  automated: boolean;
}

// 4. Centralized Log Viewer
export type LogStreamType = 'stdout' | 'stderr' | 'unknown';

export interface LogLine {
  timestamp: string | null;
  stream: LogStreamType;
  message: string;
}

export interface ContainerLogsResponse {
  containerId: string;
  tail: number;
  truncated: boolean;
  lines: LogLine[];
}

export interface LogStreamStatusEvent {
  connected: boolean;
  message: string;
}

// 5. Settings
export type ThemePreference = 'dark' | 'light' | 'system';

export interface AppSettings {
  metricsIntervalSeconds: number;
  metricsHistorySize: number;
  defaultLogTail: number;
  dockerCommandTimeoutSeconds: number;
  dockerCliPath: string;
  theme: ThemePreference;
}

// 6. Audit
export interface AuditEntry {
  id: number | string;
  timestamp: string;
  action: string;
  targetType: string;
  targetId: string;
  status: string;
  message: string;
}

export interface AuditPage {
  items: AuditEntry[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

// 7. Integrations
export interface IntegrationStatus {
  id: string;
  name: string;
  category: string;
  status: string;
  available: boolean;
  phase: string;
  description: string;
}

// 8. Environments (Local & Remote SSH Servers)
export type EnvironmentType = 'LOCAL' | 'SSH_LINUX';
export type SshAuthType = 'NONE' | 'PASSWORD' | 'KEY_PATH' | 'PRIVATE_KEY';
export type SshRemoteAuthType = 'PASSWORD' | 'KEY_PATH' | 'PRIVATE_KEY';

export interface EnvironmentDto {
  id: string;
  name: string;
  type: EnvironmentType;
  host: string;
  port: number | null;
  username: string | null;
  authType: SshAuthType;
  keyPath: string | null;
  hostFingerprint: string | null;
  dockerEnabled: boolean;
  jumpEnvId: string | null;
  pinnedServices: string[];
  healthCheckUrl: string | null;
  hasSecret: boolean;
  hasPassphrase: boolean;
  isDefault: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface EnvironmentUpsertRequest {
  name: string;
  host: string;
  port: number;
  username: string;
  authType: SshRemoteAuthType;
  keyPath?: string;
  secret?: string;
  passphrase?: string;
  hostFingerprint?: string;
  dockerEnabled: boolean;
  jumpEnvId?: string;
  pinnedServices?: string[];
  healthCheckUrl?: string;
}

export interface EnvironmentTestRequest {
  environmentId?: string;
  host?: string;
  port?: number;
  username?: string;
  authType?: SshRemoteAuthType;
  keyPath?: string;
  secret?: string;
  passphrase?: string;
  hostFingerprint?: string;
  jumpEnvId?: string;
}

export interface EnvironmentTestResultDto {
  reachable: boolean;
  hostname: string | null;
  osName: string | null;
  kernel: string | null;
  dockerAvailable: boolean;
  dockerVersion: string | null;
  hostFingerprint: string | null;
  latencyMs: number;
  message: string;
}

export interface EnvironmentDeleteResult {
  id: string;
  deleted: boolean;
  message: string;
}

export interface DiscoveredVmDto {
  name: string;
  provider: string;
  state: string;
  ipAddress: string | null;
  alreadyAdded: boolean;
  existingEnvId: string | null;
}

export interface VmTelemetryDto {
  name: string;
  state: string;
  pid: string | null;
  vcpus: number | null;
  rssBytes: number | null;
  rssPercent: number | null;
  currentMemoryBytes: number | null;
  maxMemoryBytes: number | null;
  cpuPercent: number | null;
  startedAt: string | null;
  linkedEnvId: string | null;
}

export interface ImportDiscoveredVmRequest {
  name: string;
  host: string;
  port?: number;
  username?: string;
  authType?: SshRemoteAuthType;
  keyPath?: string;
  secret?: string;
  passphrase?: string;
  inheritCredentials?: boolean;
  dockerEnabled?: boolean;
  pinnedServices?: string[];
}

// 9. VM Systemd Services & Journalctl Logs
export interface VmServiceDto {
  unit: string;
  loadState: string;
  activeState: string;
  subState: string;
  description: string;
}

export interface VmServiceDetailDto {
  unit: string;
  activeState: string;
  subState: string;
  mainPid: number;
  memoryCurrentBytes: number | null;
  activeEnterTimestamp: string | null;
  fragmentPath: string | null;
  statusOutput: string;
}

export interface VmLogsResponse {
  envId: string;
  unit: string;
  tail: number;
  truncated: boolean;
  lines: LogLine[];
}

// 10. Jenkins CI/CD & Deploy Monitors
export interface JenkinsConnectionDto {
  id: string;
  name: string;
  baseUrl: string;
  username: string;
  insecureTls: boolean;
  hasToken: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface JenkinsUpsertRequest {
  name: string;
  baseUrl: string;
  username: string;
  apiToken?: string;
  insecureTls?: boolean;
}

export interface JenkinsTestRequest {
  connectionId?: string;
  baseUrl?: string;
  username?: string;
  apiToken?: string;
  insecureTls?: boolean;
}

export interface JenkinsTestResultDto {
  reachable: boolean;
  version: string | null;
  latencyMs: number;
  message: string;
}

export interface JenkinsJobDto {
  name: string;
  url: string;
  color: string;
  buildable: boolean;
  inQueue: boolean;
  lastBuildNumber: number | null;
  lastBuildResult: string | null;
  lastBuildBuilding: boolean;
  lastBuildTimestamp: number | null;
  lastBuildDurationMs: number | null;
  lastBuildUrl: string | null;
}

export interface JenkinsConsoleDto {
  jobName: string;
  buildNumber: number;
  text: string;
  nextStart: number;
  moreData: boolean;
  building: boolean;
  result: string | null;
}

export interface JenkinsBuildTriggerResultDto {
  connectionId: string;
  jobName: string;
  triggered: boolean;
  queueLocation: string | null;
  message: string;
}

export interface DeployMonitorDto {
  id: string;
  name: string;
  jenkinsConnectionId: string;
  jobName: string;
  environmentId: string | null;
  serviceName: string | null;
  healthUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeployMonitorUpsertRequest {
  name: string;
  jenkinsConnectionId: string;
  jobName: string;
  environmentId?: string;
  serviceName?: string;
  healthUrl?: string;
}

export interface DeployMonitorStatusDto {
  monitorId: string;
  name: string;
  jobName: string;
  jenkinsConnected: boolean;
  lastBuildNumber: number | null;
  lastBuildResult: string | null;
  lastBuildBuilding: boolean;
  lastBuildTimestamp: number | null;
  lastBuildDurationMs: number | null;
  serviceChecked: boolean;
  serviceUnit: string | null;
  serviceActiveState: string | null;
  serviceSubState: string | null;
  serviceActiveSince: string | null;
  healthChecked: boolean;
  healthStatusCode: number | null;
  healthHealthy: boolean;
  healthLatencyMs: number | null;
  healthBodySnippet: string | null;
  overallStatus: 'HEALTHY' | 'BUILDING' | 'DEGRADED' | 'FAILED' | 'UNKNOWN';
  checkedAt: string;
  message: string;
}

export interface EnvironmentSummaryDto {
  envId: string;
  pinnedServices: VmServiceDetailDto[];
  healthChecked: boolean;
  healthCheckUrl: string | null;
  healthStatusCode: number | null;
  healthHealthy: boolean;
  healthLatencyMs: number;
  healthBodySnippet: string | null;
}

// 11. ArgoCD (Phase 5 GitOps)
export type ArgoCdAuthType = 'TOKEN' | 'PASSWORD';

export interface ArgoCdConnectionDto {
  id: string;
  name: string;
  baseUrl: string;
  authType: ArgoCdAuthType;
  username: string | null;
  insecureTls: boolean;
  hasToken: boolean;
  hasPassword: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ArgoCdUpsertRequest {
  name: string;
  baseUrl: string;
  authType?: ArgoCdAuthType;
  token?: string;
  username?: string;
  password?: string;
  insecureTls?: boolean;
}

export interface ArgoCdTestRequest {
  connectionId?: string;
  baseUrl?: string;
  authType?: ArgoCdAuthType;
  token?: string;
  username?: string;
  password?: string;
  insecureTls?: boolean;
}

export interface ArgoCdTestResultDto {
  reachable: boolean;
  version: string | null;
  latencyMs: number;
  message: string;
}

export interface ArgoCdApplicationDto {
  name: string;
  project: string;
  namespace: string;
  repoUrl: string;
  path: string;
  targetRevision: string;
  syncStatus: string;
  healthStatus: string;
  currentRevision: string;
  operationPhase: string;
}

export interface ArgoCdSyncResultDto {
  connectionId: string;
  applicationName: string;
  synced: boolean;
  message: string;
}

// 12. Cloud Apps
export type CloudProvider = 'VERCEL' | 'RENDER' | 'NEON' | 'SUPABASE';
export type CloudLayer = 'FE' | 'BE' | 'DB';

export interface CloudConnectionDto {
  id: string;
  name: string;
  provider: CloudProvider;
  layer: CloudLayer;
  baseUrl: string;
  projectRef: string | null;
  healthCheckUrl: string | null;
  hasToken: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CloudConnectionUpsertRequest {
  name: string;
  provider: CloudProvider;
  layer: CloudLayer;
  baseUrl: string;
  projectRef?: string;
  apiToken?: string;
  healthCheckUrl?: string;
}

export interface CloudConnectionTestRequest extends Partial<CloudConnectionUpsertRequest> {
  connectionId?: string;
}

export interface CloudConnectionTestResultDto {
  reachable: boolean;
  latencyMs: number;
  message: string;
}

export interface CloudResourceDto {
  id: string;
  connectionId: string;
  connectionName: string;
  provider: CloudProvider;
  layer: CloudLayer;
  name: string;
  status: string;
  url: string | null;
  branch: string | null;
  commit: string | null;
  region: string | null;
  updatedAt: string | null;
  details: string | null;
  redeployable: boolean;
}

export interface CloudActionResultDto {
  connectionId: string;
  resourceId: string;
  success: boolean;
  message: string;
}

export type BackupScope = 'SERVERS' | 'CICD' | 'ARGOCD' | 'CLOUD';

export interface ExcelImportScopeSummary {
  imported: number;
  updated: number;
  skipped: number;
}

export interface ExcelImportResultDto {
  imported: number;
  updated: number;
  skipped: number;
  details: Record<string, ExcelImportScopeSummary>;
  warnings: string[];
}

export interface AuthUserDto {
  id: string;
  username: string;
  email: string | null;
  role: 'ADMIN' | 'USER' | string;
  createdAt: string;
}

export interface AuthResultDto {
  token: string;
  user: AuthUserDto;
}

// 13. Log Viewer (DC/DR monitoring)
export interface SiteStatusDto {
  site: string;              // "DC" or "DR" or "LOCAL"
  hostname: string;
  backendStatus: string;     // "active" or "inactive"
  dbReplication: string;     // "streaming" or "stopped" or "N/A"
  timestamp: string;
}

export interface BackendLogsDto {
  site: string;
  service: string;
  logs: string;
  timestamp: string;
}

export interface FailoverEventDto {
  timestamp: string;
  hostname: string;
  message: string;
  eventType: string;  // "FAILOVER" or "FAILBACK" or "WATCHDOG"
}
