import * as React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Cloud,
  FileSpreadsheet,
  GitBranch,
  Loader2,
  Lock,
  Server,
  ShieldCheck,
  Terminal,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export function LoginPage() {
  const { user, login, register } = useAuth();
  const { t, lang, toggleLang } = useLanguage();
  const navigate = useNavigate();

  const [mode, setMode] = React.useState<'login' | 'register'>('login');
  const [username, setUsername] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(username.trim(), password);
      } else {
        await register(username.trim(), password, email.trim() || undefined);
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setMode('login');
    setUsername('admin');
    setPassword('admin123');
    setError(null);
    setSubmitting(true);
    try {
      await login('admin', 'admin123');
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const features = lang === 'vi'
    ? [
        { icon: Server, title: 'SSH Servers & KVM VMs', desc: 'Theo dõi CPU, RAM, systemd và journalctl qua Jump Host.' },
        { icon: GitBranch, title: 'Jenkins & ArgoCD', desc: 'Kích hoạt build, xem log realtime và đồng bộ GitOps.' },
        { icon: Cloud, title: 'Cloud Apps (FE / BE / DB)', desc: 'Quản lý tập trung Vercel, Render, Neon và Supabase.' },
        { icon: FileSpreadsheet, title: 'Độc lập & Sao lưu Excel', desc: 'Mỗi tài khoản tách biệt dữ liệu, hỗ trợ xuất/nhập .xlsx.' },
      ]
    : [
        { icon: Server, title: 'SSH Servers & KVM VMs', desc: 'Monitor CPU, RAM, systemd services, and live journalctl.' },
        { icon: GitBranch, title: 'Jenkins & ArgoCD', desc: 'Trigger builds, inspect console logs, and sync GitOps apps.' },
        { icon: Cloud, title: 'Cloud Apps (FE / BE / DB)', desc: 'Centralized status & redeploys for Vercel, Render, Neon, Supabase.' },
        { icon: FileSpreadsheet, title: 'Isolated & Excel Migration', desc: 'Strict per-account data isolation with .xlsx export & import.' },
      ];

  return (
    <div className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-white to-blue-50/70 dark:from-background dark:via-background dark:to-slate-950 px-4 py-8">
      {/* Subtle decorative grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] opacity-35 dark:opacity-10"
      />

      <div className="relative mx-auto w-full max-w-5xl">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Terminal className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <span className="text-sm font-semibold tracking-tight text-foreground">
                DevOps Control Center
              </span>
              <p className="text-[11px] text-muted-foreground">{t('auth.subtitle')}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={toggleLang} className="font-mono text-xs bg-background/80 backdrop-blur">
            {lang.toUpperCase()}
          </Button>
        </div>

        <div className="grid items-center gap-8 lg:grid-cols-12">
          {/* Left Hero */}
          <div className="hidden space-y-6 lg:col-span-7 lg:block pr-4">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] font-medium text-primary">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'vi' ? 'Không gian quản trị hạ tầng riêng tư' : 'Isolated Multi-Tenant DevOps Console'}</span>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-3xl font-bold tracking-tight text-foreground">
                {lang === 'vi'
                  ? 'Quản lý tập trung Server, VM, CI/CD & Cloud trên một màn hình'
                  : 'Unified Control for Servers, VMs, CI/CD & Cloud Apps'}
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
                {lang === 'vi'
                  ? 'Kết nối hạ tầng riêng tư và dịch vụ cloud của bạn với dữ liệu mã hóa độc lập cho từng tài khoản.'
                  : 'Connect your private SSH infrastructure and cloud platforms with encrypted, per-account isolated workspaces.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              {features.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-border/80 bg-background/80 p-3.5 shadow-sm backdrop-blur-sm"
                  >
                    <div className="mb-2 flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                    <h2 className="text-xs font-semibold text-foreground">{item.title}</h2>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-5">
            <Card className="border-border/80 shadow-lg shadow-slate-200/60 dark:shadow-none">
              <CardHeader className="space-y-3 pb-4">
                <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                      mode === 'login'
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t('auth.loginTab')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                    }}
                    className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                      mode === 'register'
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t('auth.registerTab')}
                  </button>
                </div>
                <CardTitle className="text-base font-semibold tracking-tight normal-case text-foreground">
                  {mode === 'login' ? t('auth.loginTitle') : t('auth.registerTitle')}
                </CardTitle>
              </CardHeader>

              <CardContent>
                <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
                  <div>
                    <label htmlFor="auth-username" className="mb-1.5 block text-xs font-medium text-foreground">
                      {t('auth.username')}
                    </label>
                    <Input
                      id="auth-username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      autoComplete="username"
                      required
                      minLength={3}
                      placeholder="username"
                      className="h-9"
                    />
                  </div>

                  {mode === 'register' && (
                    <div>
                      <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-foreground">
                        {t('auth.email')} <span className="text-muted-foreground">({t('cloud.optional')})</span>
                      </label>
                      <Input
                        id="auth-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        placeholder="you@example.com"
                        className="h-9"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-foreground">
                      {t('auth.password')}
                    </label>
                    <Input
                      id="auth-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      required
                      minLength={6}
                      placeholder="••••••"
                      className="h-9"
                    />
                  </div>

                  {error && (
                    <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      {error}
                    </p>
                  )}

                  <Button type="submit" className="h-9 w-full" disabled={submitting}>
                    {submitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : mode === 'login' ? (
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {mode === 'login' ? t('auth.loginBtn') : t('auth.registerBtn')}
                  </Button>

                  {mode === 'login' && (
                    <div className="pt-1">
                      <div className="relative my-2 flex items-center">
                        <div className="flex-grow border-t border-border" />
                        <span className="mx-2 text-[10px] uppercase tracking-wider text-muted-foreground">
                          {lang === 'vi' ? 'hoặc dùng thử' : 'or try demo'}
                        </span>
                        <div className="flex-grow border-t border-border" />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-9 w-full text-xs"
                        disabled={submitting}
                        onClick={() => void handleDemoLogin()}
                      >
                        {t('auth.demoBtn')}
                      </Button>
                    </div>
                  )}
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
