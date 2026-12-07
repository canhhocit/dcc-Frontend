import * as React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Cloud,
  FileSpreadsheet,
  GitBranch,
  Loader2,
  Lock,
  Server,
  Terminal,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

const FEATURES = [
  { icon: Server, title: 'Máy chủ SSH & KVM VM', desc: 'Theo dõi CPU, RAM, dịch vụ systemd và log qua Jump Host.' },
  { icon: GitBranch, title: 'Jenkins & ArgoCD', desc: 'Kích hoạt build, xem log realtime và đồng bộ GitOps.' },
  { icon: Cloud, title: 'Ứng dụng Cloud', desc: 'Quản lý tập trung trạng thái dịch vụ và triển khai.' },
  { icon: FileSpreadsheet, title: 'Sao lưu cấu hình Excel', desc: 'Dữ liệu tách biệt theo tài khoản, hỗ trợ xuất/nhập .xlsx.' },
] as const;

export function LoginPage() {
  const { user, login, register } = useAuth();
  const { t } = useLanguage();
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
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại');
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
      setError(err instanceof Error ? err.message : 'Đăng nhập nhanh thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#f6f8fa] px-4 py-10">
      <div className="mx-auto w-full max-w-4xl">
        <div className="mb-8 flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Terminal className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <span className="text-sm font-semibold tracking-tight text-foreground">
              DevOps Control Center
            </span>
            <p className="text-xs text-muted-foreground">Hệ thống quản trị & giám sát hạ tầng nội bộ</p>
          </div>
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* Left summary */}
          <div className="hidden space-y-5 pr-4 lg:col-span-7 lg:block">
            <div className="space-y-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Quản trị tập trung Server, VM, DC–DR và CI/CD
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Giám sát trực tiếp trạng thái cụm máy chủ, diễn tập chuyển mạch DC–DR và quản lý dịch vụ trên một giao diện thống nhất.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {FEATURES.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-lg border border-border bg-white p-3.5"
                  >
                    <div className="mb-2 flex h-7 w-7 items-center justify-center rounded-md bg-blue-50 text-blue-700">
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
            <Card className="shadow-sm">
              <CardHeader className="flex-col items-stretch space-y-3 pb-4">
                <div className="flex items-center gap-1 rounded-md border border-border bg-muted/60 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className={`flex-1 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                      mode === 'login'
                        ? 'bg-white text-foreground shadow-sm'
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
                    className={`flex-1 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                      mode === 'register'
                        ? 'bg-white text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t('auth.registerTab')}
                  </button>
                </div>
                <CardTitle className="text-sm font-semibold normal-case tracking-normal text-foreground">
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
                      placeholder="Nhập tên đăng nhập"
                      className="h-9"
                    />
                  </div>

                  {mode === 'register' && (
                    <div>
                      <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-foreground">
                        {t('auth.email')} <span className="text-muted-foreground">(không bắt buộc)</span>
                      </label>
                      <Input
                        id="auth-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        placeholder="email@domain.vn"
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
                    <Button
                      type="button"
                      variant="outline"
                      className="h-9 w-full text-xs"
                      disabled={submitting}
                      onClick={() => void handleDemoLogin()}
                    >
                      {t('auth.demoBtn')}
                    </Button>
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
