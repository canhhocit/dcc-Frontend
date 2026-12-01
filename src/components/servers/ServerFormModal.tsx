import * as React from 'react';
import {
  CheckCircle2,
  Fingerprint,
  KeyRound,
  Loader2,
  Lock,
  PlugZap,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useEnvironment } from '@/contexts/EnvironmentContext';
import { useToast } from '@/contexts/ToastContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type {
  EnvironmentDto,
  EnvironmentTestRequest,
  EnvironmentTestResultDto,
  EnvironmentUpsertRequest,
  SshRemoteAuthType,
} from '@/types/api';

interface ServerFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingServer: EnvironmentDto | null;
  onSaved: (saved: EnvironmentDto) => Promise<void> | void;
}

const AUTH_OPTIONS: { value: SshRemoteAuthType; label: string }[] = [
  { value: 'PASSWORD', label: 'Password' },
  { value: 'KEY_PATH', label: 'SSH Key Path' },
  { value: 'PRIVATE_KEY', label: 'Private Key' },
];

export function ServerFormModal({
  open,
  onOpenChange,
  editingServer,
  onSaved,
}: ServerFormModalProps) {
  const { pushToast } = useToast();
  const { environments } = useEnvironment();
  const isEditing = editingServer !== null;

  const jumpHostCandidates = React.useMemo(
    () =>
      environments.filter(
        (e) =>
          e.type === 'SSH_LINUX' &&
          !e.jumpEnvId &&
          (!editingServer || e.id !== editingServer.id),
      ),
    [environments, editingServer],
  );

  const [name, setName] = React.useState('');
  const [host, setHost] = React.useState('');
  const [port, setPort] = React.useState('22');
  const [username, setUsername] = React.useState('ubuntu');
  const [authType, setAuthType] = React.useState<SshRemoteAuthType>('KEY_PATH');
  const [keyPath, setKeyPath] = React.useState('');
  const [secret, setSecret] = React.useState('');
  const [passphrase, setPassphrase] = React.useState('');
  const [hostFingerprint, setHostFingerprint] = React.useState('');
  const [dockerEnabled, setDockerEnabled] = React.useState(true);
  const [jumpEnvId, setJumpEnvId] = React.useState('');
  const [pinnedServicesInput, setPinnedServicesInput] = React.useState('');
  const [healthCheckUrl, setHealthCheckUrl] = React.useState('');

  const [validationError, setValidationError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [testResult, setTestResult] = React.useState<EnvironmentTestResultDto | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setValidationError(null);
    setTestResult(null);
    if (editingServer) {
      setName(editingServer.name);
      setHost(editingServer.host);
      setPort(String(editingServer.port ?? 22));
      setUsername(editingServer.username ?? '');
      const resolvedAuth: SshRemoteAuthType =
        editingServer.authType === 'PASSWORD' ||
        editingServer.authType === 'KEY_PATH' ||
        editingServer.authType === 'PRIVATE_KEY'
          ? editingServer.authType
          : 'KEY_PATH';
      setAuthType(resolvedAuth);
      setKeyPath(editingServer.keyPath ?? '');
      setSecret('');
      setPassphrase('');
      setHostFingerprint(editingServer.hostFingerprint ?? '');
      setDockerEnabled(editingServer.dockerEnabled);
      setJumpEnvId(editingServer.jumpEnvId ?? '');
      setPinnedServicesInput((editingServer.pinnedServices ?? []).join(', '));
      setHealthCheckUrl(editingServer.healthCheckUrl ?? '');
    } else {
      setName('');
      setHost('');
      setPort('22');
      setUsername('ubuntu');
      setAuthType('KEY_PATH');
      setKeyPath('');
      setSecret('');
      setPassphrase('');
      setHostFingerprint('');
      setDockerEnabled(true);
      setJumpEnvId('');
      setPinnedServicesInput('');
      setHealthCheckUrl('');
    }
  }, [editingServer, open]);

  const validateForm = (requireName: boolean): string | null => {
    if (requireName && !name.trim()) {
      return 'Server name is required.';
    }
    if (!host.trim()) {
      return 'Host or public IP address is required.';
    }
    const parsedPort = Number(port);
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      return 'SSH port must be an integer between 1 and 65535.';
    }
    if (!username.trim()) {
      return 'SSH username is required.';
    }
    if (authType === 'KEY_PATH' && !keyPath.trim()) {
      return 'SSH private key path is required for SSH Key Path authentication.';
    }
    if (authType === 'PASSWORD' && !secret.trim() && !(isEditing && editingServer?.hasSecret && editingServer.authType === 'PASSWORD')) {
      return 'SSH password is required.';
    }
    if (authType === 'PRIVATE_KEY' && !secret.trim() && !(isEditing && editingServer?.hasSecret && editingServer.authType === 'PRIVATE_KEY')) {
      return 'Private key content is required.';
    }
    return null;
  };

  const handleKeyFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSecret(reader.result);
        setValidationError(null);
      }
    };
    reader.onerror = () => {
      pushToast({
        title: 'Failed to read key file',
        description: 'Ensure the selected file is a readable PEM or OpenSSH private key.',
        variant: 'error',
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleTestConnection = async () => {
    const err = validateForm(false);
    if (err) {
      setValidationError(err);
      return;
    }

    setValidationError(null);
    setTesting(true);
    setTestResult(null);

    const payload: EnvironmentTestRequest = {
      ...(isEditing && editingServer ? { environmentId: editingServer.id } : {}),
      host: host.trim(),
      port: Number(port),
      username: username.trim(),
      authType,
      ...(authType === 'KEY_PATH' && keyPath.trim() ? { keyPath: keyPath.trim() } : {}),
      ...(authType !== 'KEY_PATH' && secret.trim()
        ? { secret: authType === 'PASSWORD' ? secret : `${secret.trim()}\n` }
        : {}),
      ...(authType !== 'PASSWORD' && passphrase.trim() ? { passphrase: passphrase.trim() } : {}),
      ...(hostFingerprint.trim() ? { hostFingerprint: hostFingerprint.trim() } : {}),
      ...(jumpEnvId ? { jumpEnvId } : {}),
    };

    try {
      const result = await apiClient.testEnvironment(payload);
      setTestResult(result);
      if (result.hostFingerprint && !hostFingerprint.trim()) {
        setHostFingerprint(result.hostFingerprint);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Connection test failed';
      setTestResult({
        reachable: false,
        hostname: null,
        osName: null,
        kernel: null,
        dockerAvailable: false,
        dockerVersion: null,
        hostFingerprint: null,
        latencyMs: 0,
        message: msg,
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateForm(true);
    if (err) {
      setValidationError(err);
      return;
    }

    setValidationError(null);
    setSaving(true);

    const payload: EnvironmentUpsertRequest = {
      name: name.trim(),
      host: host.trim(),
      port: Number(port),
      username: username.trim(),
      authType,
      dockerEnabled,
      ...(authType === 'KEY_PATH' ? { keyPath: keyPath.trim() } : {}),
      ...(authType !== 'KEY_PATH' && secret.trim()
        ? { secret: authType === 'PASSWORD' ? secret : `${secret.trim()}\n` }
        : {}),
      ...(authType !== 'PASSWORD' && passphrase.trim() ? { passphrase: passphrase.trim() } : {}),
      ...(hostFingerprint.trim() ? { hostFingerprint: hostFingerprint.trim() } : {}),
      ...(jumpEnvId ? { jumpEnvId } : {}),
      pinnedServices: pinnedServicesInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      healthCheckUrl: healthCheckUrl.trim(),
    };

    try {
      const saved =
        isEditing && editingServer
          ? await apiClient.updateEnvironment(editingServer.id, payload)
          : await apiClient.createEnvironment(payload);
      pushToast({
        title: isEditing ? `Updated "${saved.name}"` : `Added "${saved.name}"`,
        description: `${saved.username}@${saved.host}:${saved.port ?? 22}`,
        variant: 'success',
      });
      await onSaved(saved);
      onOpenChange(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to save SSH server';
      setValidationError(msg);
      pushToast({
        title: isEditing ? 'Failed to update server' : 'Failed to add server',
        description: msg,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const busy = saving || testing;

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? `Edit SSH Server` : 'Add Remote SSH Server'}</DialogTitle>
          <DialogDescription>
            Connect a remote Ubuntu/Linux server over SSH to monitor host metrics, Docker containers,
            images, and live logs.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name & Host / Port */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="ssh-name" className="mb-1.5 block text-xs font-medium">
                Server Name
              </label>
              <Input
                id="ssh-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Production Ubuntu VPS"
                disabled={busy}
                autoFocus
              />
            </div>

            <div>
              <label htmlFor="ssh-host" className="mb-1.5 block text-xs font-medium">
                Host / Public IP
              </label>
              <Input
                id="ssh-host"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder="103.24.18.55 or prod.example.com"
                className="font-mono"
                disabled={busy}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="ssh-port" className="mb-1.5 block text-xs font-medium">
                  Port
                </label>
                <Input
                  id="ssh-port"
                  type="number"
                  min={1}
                  max={65535}
                  value={port}
                  onChange={(e) => setPort(e.target.value)}
                  className="font-mono"
                  disabled={busy}
                />
              </div>
              <div>
                <label htmlFor="ssh-username" className="mb-1.5 block text-xs font-medium">
                  Username
                </label>
                <Input
                  id="ssh-username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ubuntu"
                  className="font-mono"
                  disabled={busy}
                />
              </div>
            </div>
          </div>

          {/* Auth Type Segmented Control */}
          <div>
            <span className="mb-1.5 block text-xs font-medium">Authentication Method</span>
            <div
              role="group"
              aria-label="SSH authentication method"
              className="grid grid-cols-3 rounded-md border border-border bg-background p-0.5"
            >
              {AUTH_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={busy}
                  aria-pressed={authType === opt.value}
                  onClick={() => {
                    setAuthType(opt.value);
                    setValidationError(null);
                  }}
                  className={cn(
                    'rounded px-2.5 py-1.5 text-xs font-medium transition-colors',
                    authType === opt.value
                      ? 'bg-accent text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Dynamic Credential Fields */}
          {authType === 'PASSWORD' && (
            <div>
              <label htmlFor="ssh-password" className="mb-1.5 block text-xs font-medium">
                SSH Password
              </label>
              <Input
                id="ssh-password"
                type="password"
                autoComplete="new-password"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder={
                  isEditing && editingServer?.hasSecret
                    ? 'Leave blank to keep existing'
                    : 'Enter SSH password'
                }
                disabled={busy}
              />
            </div>
          )}

          {authType === 'KEY_PATH' && (
            <div className="space-y-3">
              <div>
                <label htmlFor="ssh-key-path" className="mb-1.5 block text-xs font-medium">
                  Local Private Key Path
                </label>
                <Input
                  id="ssh-key-path"
                  value={keyPath}
                  onChange={(e) => setKeyPath(e.target.value)}
                  placeholder="C:\Users\you\.ssh\id_ed25519"
                  className="font-mono"
                  disabled={busy}
                />
              </div>
              <div>
                <label htmlFor="ssh-keypath-passphrase" className="mb-1.5 block text-xs font-medium">
                  Key Passphrase <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <Input
                  id="ssh-keypath-passphrase"
                  type="password"
                  autoComplete="new-password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder={
                    isEditing && editingServer?.hasPassphrase
                      ? 'Leave blank to keep existing passphrase'
                      : 'Optional passphrase if key is encrypted'
                  }
                  disabled={busy}
                />
              </div>
            </div>
          )}

          {authType === 'PRIVATE_KEY' && (
            <div className="space-y-3">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="ssh-private-key" className="text-xs font-medium">
                    Private Key (PEM / OpenSSH)
                  </label>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pem,.key,.ppk,text/plain"
                      onChange={handleKeyFileUpload}
                      className="sr-only"
                      aria-label="Upload private key file"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="h-3 w-3" aria-hidden="true" />
                      Load Key File
                    </Button>
                  </div>
                </div>
                <textarea
                  id="ssh-private-key"
                  rows={5}
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder={
                    isEditing && editingServer?.hasSecret
                      ? 'Leave blank to keep existing encrypted private key'
                      : '-----BEGIN OPENSSH PRIVATE KEY-----\n...\n-----END OPENSSH PRIVATE KEY-----'
                  }
                  disabled={busy}
                  className="w-full rounded-md border border-input bg-background px-2.5 py-2 font-mono text-[11px] text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>
              <div>
                <label htmlFor="ssh-privkey-passphrase" className="mb-1.5 block text-xs font-medium">
                  Key Passphrase <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <Input
                  id="ssh-privkey-passphrase"
                  type="password"
                  autoComplete="new-password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder={
                    isEditing && editingServer?.hasPassphrase
                      ? 'Leave blank to keep existing passphrase'
                      : 'Optional passphrase if key is encrypted'
                  }
                  disabled={busy}
                />
              </div>
            </div>
          )}

          {/* Pinned Host Fingerprint & Jump Host & Docker Enabled */}
          <div className="space-y-3 border-t border-border pt-3">
            {jumpHostCandidates.length > 0 && (
              <div>
                <label htmlFor="ssh-jump-host" className="mb-1.5 block text-xs font-medium">
                  SSH Jump Host <span className="font-normal text-muted-foreground">(optional — for internal VMs like dc-app-01)</span>
                </label>
                <select
                  id="ssh-jump-host"
                  value={jumpEnvId}
                  onChange={(e) => setJumpEnvId(e.target.value)}
                  disabled={busy}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Direct connection (no jump host)</option>
                  {jumpHostCandidates.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.name} ({candidate.username}@{candidate.host}:{candidate.port ?? 22})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="ssh-fingerprint"
                  className="inline-flex items-center gap-1.5 text-xs font-medium"
                >
                  <Fingerprint className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                  Pinned Host Fingerprint{' '}
                  <span className="font-normal text-muted-foreground">(optional TOFU)</span>
                </label>
                {hostFingerprint && (
                  <button
                    type="button"
                    onClick={() => setHostFingerprint('')}
                    className="text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    Clear
                  </button>
                )}
              </div>
              <Input
                id="ssh-fingerprint"
                value={hostFingerprint}
                onChange={(e) => setHostFingerprint(e.target.value)}
                placeholder="SHA256:... (auto-populated on Test Connection)"
                className="font-mono text-[11px]"
                disabled={busy}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="ssh-pinned-services" className="mb-1.5 block text-xs font-medium">
                  Pinned Services <span className="font-normal text-muted-foreground">(comma-separated)</span>
                </label>
                <Input
                  id="ssh-pinned-services"
                  value={pinnedServicesInput}
                  onChange={(e) => setPinnedServicesInput(e.target.value)}
                  placeholder="wifi-backend.service, nginx.service"
                  className="font-mono text-[11px]"
                  disabled={busy}
                />
              </div>
              <div>
                <label htmlFor="ssh-health-url" className="mb-1.5 block text-xs font-medium">
                  Health Check URL <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <Input
                  id="ssh-health-url"
                  value={healthCheckUrl}
                  onChange={(e) => setHealthCheckUrl(e.target.value)}
                  placeholder="https://example.com/actuator/health"
                  className="font-mono text-[11px]"
                  disabled={busy}
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2">
              <div>
                <p className="text-xs font-medium text-foreground">Docker Engine Enabled</p>
                <p className="text-[11px] text-muted-foreground">
                  Collect container, image, and log telemetry over SSH.
                </p>
              </div>
              <Switch
                checked={dockerEnabled}
                onCheckedChange={setDockerEnabled}
                disabled={busy}
                aria-label="Docker Engine Enabled"
              />
            </div>
          </div>

          {/* Test Connection Result Panel */}
          {testResult && (
            <div
              role="status"
              className={cn(
                'rounded-md border p-3 text-xs',
                testResult.reachable
                  ? 'border-emerald-500/40 bg-emerald-500/[0.06]'
                  : 'border-destructive/40 bg-destructive/[0.06]',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-medium">
                  {testResult.reachable ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-4 w-4 text-destructive" aria-hidden="true" />
                  )}
                  <span className={testResult.reachable ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'}>
                    {testResult.reachable ? 'Connection Verified' : 'Connection Failed'}
                  </span>
                </div>
                {testResult.latencyMs > 0 && (
                  <Badge variant="muted" className="font-mono tabular-nums">
                    {testResult.latencyMs} ms
                  </Badge>
                )}
              </div>

              <p className="mt-1.5 text-[11px] text-muted-foreground">{testResult.message}</p>

              {testResult.reachable && (
                <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-border/60 pt-2 text-[11px]">
                  <div>
                    <dt className="text-muted-foreground">OS & Kernel</dt>
                    <dd className="font-mono text-foreground">
                      {[testResult.osName, testResult.kernel].filter(Boolean).join(' · ') || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Docker Engine</dt>
                    <dd className="font-mono text-foreground">
                      {testResult.dockerAvailable
                        ? `Available (${testResult.dockerVersion ?? 'detected'})`
                        : 'Unavailable'}
                    </dd>
                  </div>
                  {testResult.hostFingerprint && (
                    <div className="col-span-2">
                      <dt className="text-muted-foreground">SSH Host Fingerprint (Pinned)</dt>
                      <dd className="mt-0.5 break-all font-mono text-[10px] text-foreground">
                        {testResult.hostFingerprint}
                      </dd>
                    </div>
                  )}
                </dl>
              )}
            </div>
          )}

          {validationError && (
            <p role="alert" className="text-xs text-destructive">
              {validationError}
            </p>
          )}

          {/* Security Note */}
          <div className="flex items-start gap-2 rounded-md border border-border bg-surface-elevated/50 px-3 py-2 text-[11px] text-muted-foreground">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              Credentials are encrypted with AES-256-GCM on the local backend and never returned to
              the browser.
            </span>
          </div>

          <DialogFooter className="flex-wrap items-center justify-between gap-2 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void handleTestConnection()}
            >
              {testing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <PlugZap className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {testing ? 'Testing...' : 'Test Connection'}
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : isEditing ? (
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Server'}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
