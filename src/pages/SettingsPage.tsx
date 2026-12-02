import * as React from 'react';
import { CheckCircle2, Download, FileSpreadsheet, Loader2, Plug, RotateCcw, Save, SlidersHorizontal, Upload } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAppStatus } from '@/contexts/AppStatusContext';
import { useLanguage, type AppLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { StatusBadge } from '@/components/common/StatusBadge';
import type { AppSettings, BackupScope, ExcelImportResultDto, IntegrationStatus, ThemePreference } from '@/types/api';

interface SettingsFormState {
  metricsIntervalSeconds: string;
  metricsHistorySize: string;
  defaultLogTail: string;
  dockerCommandTimeoutSeconds: string;
  dockerCliPath: string;
  theme: ThemePreference;
}

type ValidationErrors = Partial<Record<keyof SettingsFormState, string>>;

function toFormState(s: AppSettings): SettingsFormState {
  return {
    metricsIntervalSeconds: String(s.metricsIntervalSeconds),
    metricsHistorySize: String(s.metricsHistorySize),
    defaultLogTail: String(s.defaultLogTail),
    dockerCommandTimeoutSeconds: String(s.dockerCommandTimeoutSeconds),
    dockerCliPath: s.dockerCliPath,
    theme: s.theme,
  };
}

export function validateSettingsForm(form: SettingsFormState): ValidationErrors {
  const errors: ValidationErrors = {};

  const interval = Number(form.metricsIntervalSeconds);
  if (!Number.isInteger(interval) || interval < 1 || interval > 30) {
    errors.metricsIntervalSeconds = 'Must be a whole number between 1 and 30 seconds.';
  }

  const history = Number(form.metricsHistorySize);
  if (!Number.isInteger(history) || history < 10 || history > 300) {
    errors.metricsHistorySize = 'Must be a whole number between 10 and 300 samples.';
  }

  const logTail = Number(form.defaultLogTail);
  if (!Number.isInteger(logTail) || logTail < 10 || logTail > 2000) {
    errors.defaultLogTail = 'Must be a whole number between 10 and 2000 lines.';
  }

  const timeout = Number(form.dockerCommandTimeoutSeconds);
  if (!Number.isInteger(timeout) || timeout < 3 || timeout > 120) {
    errors.dockerCommandTimeoutSeconds = 'Must be a whole number between 3 and 120 seconds.';
  }

  const cliPath = form.dockerCliPath.trim();
  if (!cliPath) {
    errors.dockerCliPath = 'Docker CLI path cannot be empty (e.g. "docker").';
  } else if (/[;&|`$<>]/.test(cliPath)) {
    errors.dockerCliPath = 'Docker CLI path contains disallowed shell characters.';
  }

  if (form.theme !== 'dark' && form.theme !== 'light' && form.theme !== 'system') {
    errors.theme = 'Theme must be dark, light, or system.';
  }

  return errors;
}

export function SettingsPage() {
  const { refreshTick, applySettings } = useAppStatus();
  const { lang, setLang, t } = useLanguage();
  const { pushToast } = useToast();

  const [initial, setInitial] = React.useState<AppSettings | null>(null);
  const [form, setForm] = React.useState<SettingsFormState | null>(null);
  const [integrations, setIntegrations] = React.useState<IntegrationStatus[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<{ message: string; code?: string } | null>(null);
  const [validationErrors, setValidationErrors] = React.useState<ValidationErrors>({});
  const [saving, setSaving] = React.useState(false);
  const [savedNotice, setSavedNotice] = React.useState(false);

  const [exportScopes, setExportScopes] = React.useState<BackupScope[]>([
    'SERVERS',
    'CICD',
    'ARGOCD',
    'CLOUD',
  ]);
  const [includeSecrets, setIncludeSecrets] = React.useState(true);
  const [exporting, setExporting] = React.useState(false);
  const [importFile, setImportFile] = React.useState<File | null>(null);
  const [overwriteImport, setOverwriteImport] = React.useState(false);
  const [importing, setImporting] = React.useState(false);
  const [importResult, setImportResult] = React.useState<ExcelImportResultDto | null>(null);

  const loadData = React.useCallback(async () => {
    setError(null);
    const [settingsRes, integrationsRes] = await Promise.allSettled([
      apiClient.getSettings(),
      apiClient.getIntegrations(),
    ]);

    if (settingsRes.status === 'fulfilled') {
      setInitial(settingsRes.value);
      setForm(toFormState(settingsRes.value));
      applySettings(settingsRes.value);
    } else {
      const err = settingsRes.reason;
      setError({
        message: err instanceof Error ? err.message : 'Failed to load settings',
        code: err instanceof ApiClientError ? err.code : undefined,
      });
    }

    if (integrationsRes.status === 'fulfilled') {
      setIntegrations(integrationsRes.value);
    }

    setLoading(false);
  }, [applySettings]);

  React.useEffect(() => {
    void loadData();
  }, [loadData, refreshTick]);

  const updateField = <K extends keyof SettingsFormState>(field: K, value: SettingsFormState[K]) => {
    setForm((prev) => (prev ? { ...prev, [field]: value } : prev));
    setSavedNotice(false);
    if (validationErrors[field]) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;

    const errs = validateSettingsForm(form);
    if (Object.keys(errs).length > 0) {
      setValidationErrors(errs);
      return;
    }

    setValidationErrors({});
    setSaving(true);
    setSavedNotice(false);

    const payload: AppSettings = {
      metricsIntervalSeconds: Number(form.metricsIntervalSeconds),
      metricsHistorySize: Number(form.metricsHistorySize),
      defaultLogTail: Number(form.defaultLogTail),
      dockerCommandTimeoutSeconds: Number(form.dockerCommandTimeoutSeconds),
      dockerCliPath: form.dockerCliPath.trim(),
      theme: form.theme,
    };

    try {
      const saved = await apiClient.updateSettings(payload);
      setInitial(saved);
      setForm(toFormState(saved));
      applySettings(saved);
      setSavedNotice(true);
      pushToast({
        title: 'Settings saved',
        description: 'Configuration persisted and applied.',
        variant: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save settings';
      pushToast({
        title: 'Failed to save settings',
        description: msg,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (!initial) return;
    setForm(toFormState(initial));
    setValidationErrors({});
    setSavedNotice(false);
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Card className="p-4 space-y-3">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-24 w-full" />
        </Card>
        <Card className="p-4 space-y-3">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-24 w-full" />
        </Card>
      </div>
    );
  }

  if (error && !form) {
    return (
      <ErrorState
        title="Unable to load settings"
        message={error.message}
        code={error.code}
        onRetry={() => {
          setLoading(true);
          void loadData();
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Persisted Application Settings */}
      {form && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Application Configuration
            </CardTitle>
            <span className="font-mono text-[11px] text-muted-foreground">SQLite persisted</span>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="metricsIntervalSeconds" className="mb-1 block text-xs font-medium">
                    Metrics Sampling Interval (seconds)
                  </label>
                  <Input
                    id="metricsIntervalSeconds"
                    type="number"
                    min={1}
                    max={30}
                    value={form.metricsIntervalSeconds}
                    onChange={(e) => updateField('metricsIntervalSeconds', e.target.value)}
                    className="font-mono"
                  />
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Host telemetry sampling cadence (1–30 seconds).
                  </p>
                  {validationErrors.metricsIntervalSeconds && (
                    <p role="alert" className="mt-1 text-[11px] text-destructive">
                      {validationErrors.metricsIntervalSeconds}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="metricsHistorySize" className="mb-1 block text-xs font-medium">
                    Metrics In-Memory Buffer Size
                  </label>
                  <Input
                    id="metricsHistorySize"
                    type="number"
                    min={10}
                    max={300}
                    value={form.metricsHistorySize}
                    onChange={(e) => updateField('metricsHistorySize', e.target.value)}
                    className="font-mono"
                  />
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Ring-buffer depth kept in memory (10–300 samples, never stored in SQLite).
                  </p>
                  {validationErrors.metricsHistorySize && (
                    <p role="alert" className="mt-1 text-[11px] text-destructive">
                      {validationErrors.metricsHistorySize}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="defaultLogTail" className="mb-1 block text-xs font-medium">
                    Default Log Tail Lines
                  </label>
                  <Input
                    id="defaultLogTail"
                    type="number"
                    min={10}
                    max={2000}
                    value={form.defaultLogTail}
                    onChange={(e) => updateField('defaultLogTail', e.target.value)}
                    className="font-mono"
                  />
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Initial lines fetched in Log Viewer (10–2000).
                  </p>
                  {validationErrors.defaultLogTail && (
                    <p role="alert" className="mt-1 text-[11px] text-destructive">
                      {validationErrors.defaultLogTail}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="dockerCommandTimeoutSeconds" className="mb-1 block text-xs font-medium">
                    Docker Command Timeout (seconds)
                  </label>
                  <Input
                    id="dockerCommandTimeoutSeconds"
                    type="number"
                    min={3}
                    max={120}
                    value={form.dockerCommandTimeoutSeconds}
                    onChange={(e) => updateField('dockerCommandTimeoutSeconds', e.target.value)}
                    className="font-mono"
                  />
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Maximum execution timeout for Docker CLI commands (3–120 seconds).
                  </p>
                  {validationErrors.dockerCommandTimeoutSeconds && (
                    <p role="alert" className="mt-1 text-[11px] text-destructive">
                      {validationErrors.dockerCommandTimeoutSeconds}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="dockerCliPath" className="mb-1 block text-xs font-medium">
                    Docker CLI Path
                  </label>
                  <Input
                    id="dockerCliPath"
                    value={form.dockerCliPath}
                    onChange={(e) => updateField('dockerCliPath', e.target.value)}
                    placeholder="docker"
                    className="font-mono"
                  />
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Executable name or absolute path to the Docker binary.
                  </p>
                  {validationErrors.dockerCliPath && (
                    <p role="alert" className="mt-1 text-[11px] text-destructive">
                      {validationErrors.dockerCliPath}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="theme" className="mb-1 block text-xs font-medium">
                    Interface Theme
                  </label>
                  <Select
                    id="theme"
                    value={form.theme}
                    onChange={(e) => updateField('theme', e.target.value as ThemePreference)}
                    className="w-full"
                  >
                    <option value="dark">Dark (default)</option>
                    <option value="light">Light</option>
                    <option value="system">System preference</option>
                  </Select>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Synced across sessions and TopBar quick toggle.
                  </p>
                  {validationErrors.theme && (
                    <p role="alert" className="mt-1 text-[11px] text-destructive">
                      {validationErrors.theme}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="app-language" className="mb-1 block text-xs font-medium">
                    {t('settings.language')}
                  </label>
                  <Select
                    id="app-language"
                    value={lang}
                    onChange={(e) => setLang(e.target.value as AppLanguage)}
                    className="w-full"
                  >
                    <option value="en">English (EN)</option>
                    <option value="vi">Tiếng Việt (VI)</option>
                  </Select>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {t('settings.languageDesc')}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <div>
                  {savedNotice && (
                    <span
                      role="status"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Settings saved successfully.
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" type="button" onClick={handleReset} disabled={saving}>
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Save Settings
                  </Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Backup & Migration (Excel) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            {t('backup.title')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">{t('backup.desc')}</p>

          <div className="space-y-2">
            <p className="text-xs font-medium text-foreground">{t('backup.scopeLabel')}</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(
                [
                  { id: 'SERVERS', label: t('backup.scopeServers') },
                  { id: 'CICD', label: t('backup.scopeCicd') },
                  { id: 'ARGOCD', label: t('backup.scopeArgocd') },
                  { id: 'CLOUD', label: t('backup.scopeCloud') },
                ] as const
              ).map((scope) => {
                const checked = exportScopes.includes(scope.id);
                return (
                  <label
                    key={scope.id}
                    className="flex cursor-pointer items-center gap-2 rounded-md border border-border bg-surface-elevated/40 px-3 py-2 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setExportScopes((prev) =>
                          e.target.checked
                            ? [...prev, scope.id]
                            : prev.filter((item) => item !== scope.id),
                        );
                      }}
                    />
                    <span>{scope.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
              <input
                type="checkbox"
                checked={includeSecrets}
                onChange={(e) => setIncludeSecrets(e.target.checked)}
              />
              <span>{t('backup.includeSecrets')}</span>
            </label>
            {includeSecrets && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">
                {t('backup.secretsWarning')}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={exporting || exportScopes.length === 0}
              onClick={() => {
                void (async () => {
                  setExporting(true);
                  try {
                    const blob = await apiClient.exportExcelBackup(exportScopes, includeSecrets);
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `dcc-backup-${new Date().toISOString().slice(0, 10)}.xlsx`;
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                    URL.revokeObjectURL(url);
                    pushToast({
                      title: 'Excel exported',
                      description: `Scopes: ${exportScopes.join(', ')}`,
                      variant: 'success',
                    });
                  } catch (err) {
                    pushToast({
                      title: 'Export failed',
                      description: err instanceof Error ? err.message : 'Unable to export Excel',
                      variant: 'error',
                    });
                  } finally {
                    setExporting(false);
                  }
                })();
              }}
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {exporting ? t('backup.exporting') : t('backup.exportBtn')}
            </Button>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <p className="text-xs font-medium text-foreground">{t('backup.importTitle')}</p>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => {
                  setImportFile(e.target.files?.[0] ?? null);
                  setImportResult(null);
                }}
                className="text-xs text-muted-foreground file:mr-3 file:rounded-md file:border file:border-border file:bg-surface-elevated file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-foreground hover:file:bg-accent"
              />
              <Button
                type="button"
                disabled={importing}
                onClick={() => {
                  if (!importFile) {
                    pushToast({ title: t('backup.selectFile'), variant: 'error' });
                    return;
                  }
                  void (async () => {
                    setImporting(true);
                    try {
                      const res = await apiClient.importExcelBackup(importFile, overwriteImport);
                      setImportResult(res);
                      pushToast({
                        title: 'Excel imported',
                        description: `Imported ${res.imported}, updated ${res.updated}, skipped ${res.skipped}`,
                        variant: 'success',
                      });
                    } catch (err) {
                      pushToast({
                        title: 'Import failed',
                        description: err instanceof Error ? err.message : 'Unable to import Excel',
                        variant: 'error',
                      });
                    } finally {
                      setImporting(false);
                    }
                  })();
                }}
              >
                {importing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {importing ? t('backup.importing') : t('backup.importBtn')}
              </Button>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={overwriteImport}
                onChange={(e) => setOverwriteImport(e.target.checked)}
              />
              <span>{t('backup.overwrite')}</span>
            </label>
            {importResult && (
              <div className="rounded-md border border-border bg-surface-elevated/40 p-3 text-xs">
                <p className="font-medium text-foreground">
                  Imported: {importResult.imported} · Updated: {importResult.updated} · Skipped: {importResult.skipped}
                </p>
                {importResult.warnings.length > 0 && (
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px] text-amber-600 dark:text-amber-400">
                    {importResult.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Integrations & Extensibility Roadmap */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plug className="h-3.5 w-3.5" aria-hidden="true" />
            Integrations & Provider Roadmap
          </CardTitle>
          <span className="font-mono text-[11px] text-muted-foreground">
            {integrations.filter((i) => i.available).length} / {integrations.length} active
          </span>
        </CardHeader>
        <CardContent>
          {integrations.length === 0 ? (
            <p className="text-xs text-muted-foreground">No integration providers reported.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {integrations.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-2 rounded-md border border-border bg-background p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-semibold text-foreground">{item.name}</h4>
                        <Badge variant="muted" className="font-mono text-[10px]">
                          {item.phase}
                        </Badge>
                      </div>
                      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {item.category}
                      </p>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
