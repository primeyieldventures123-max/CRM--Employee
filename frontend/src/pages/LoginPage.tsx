import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Store, Lock, Mail, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAndroidFontScale } from '../hooks/useAndroidFontScale';
import { api } from '../lib/api';
import { Button, Card, Modal } from '../components/ui/Primitives';

const loginSchema = z.object({
  email: z.string().email('Enter a valid Admin email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  useAndroidFontScale();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const emailVal = watch('email');
  const passwordVal = watch('password');

  const onSubmit = async (data: LoginForm) => {
    setError('');
    try {
      await login(data.email, data.password, rememberDevice);
      navigate('/admin');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Invalid admin credentials');
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotMsg('');
    try {
      const res = await api.post('/auth/forgot-password', { email: forgotEmail });
      setForgotMsg(
        res.data.resetTokenPreview
          ? `${res.data.message} (Dev Token: ${res.data.resetTokenPreview})`
          : res.data.message,
      );
    } catch {
      setForgotMsg('Unable to process request');
    }
  };

  return (
    <>
      {/* ==================== DESKTOP VIEW (lg+) ==================== */}
      <div className="relative hidden lg:flex h-dvh flex-col items-center justify-center overflow-hidden bg-[#F9FAFB] p-4">
        <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-emerald-200/40 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-rose-200/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-amber-200/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-indigo-200/40 blur-3xl" />

        <div className="relative z-10 flex w-full max-w-[340px] flex-col items-center space-y-3.5">
          <div className="flex flex-col items-center text-center">
            <img
              src="/Sangamam-logo.png"
              alt="Sangamam Supermarket"
              className="mb-2 h-14 w-14 rounded-2xl border border-white/80 bg-white object-contain p-1 shadow-md"
            />
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Sangamam Supermarket
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">Staff Management</p>
          </div>

          <Card className="w-full rounded-2xl p-5 shadow-lg border-slate-200/80">
            {error && (
              <div className="mb-4 flex items-center gap-2 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Admin email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    value={emailVal}
                    onChange={(e) => setValue('email', e.target.value, { shouldValidate: true })}
                    placeholder="rahmathullah@gmail.com"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3B28CC]/30"
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={passwordVal}
                    onChange={(e) => setValue('password', e.target.value, { shouldValidate: true })}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-9 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3B28CC]/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
                )}
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-slate-600">
                  <input
                    type="checkbox"
                    checked={rememberDevice}
                    onChange={(e) => setRememberDevice(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Remember this device
                </label>
                <button
                  type="button"
                  onClick={() => setForgotOpen(true)}
                  className="font-medium text-[#3B28CC] hover:underline"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-full bg-[#3B28CC] py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#2F1FA8] disabled:opacity-50"
              >
                {isSubmitting ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          </Card>

          <Card className="w-full rounded-2xl p-3.5 text-center shadow-sm border-slate-200/80 flex flex-col items-center">
            <p className="text-[11px] font-medium text-slate-500">A product of</p>
            <img
              src="/s-logo17.png"
              alt="Skillennium"
              className="mt-1 h-5 w-auto object-contain"
            />
            <p className="mt-2 text-[11px] font-medium text-slate-500">Powered by</p>
            <img
              src="/Primeyield-logo.PNG"
              alt="Primeyield Ventures Private Limited"
              className="mt-1 h-12 w-auto object-contain rounded-lg"
            />
          </Card>
        </div>
      </div>

      {/* ==================== MOBILE VIEW (<1024px) ==================== */}
      <div className="lg:hidden flex min-h-dvh flex-col items-center justify-center gap-4 bg-background p-4 safe-pt safe-pb">
      <Card className="w-full max-w-md p-5 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <img
            src="/Sangamam-logo.png"
            alt="Sangamam Supermarket"
            className="mb-3 h-16 w-16 rounded-2xl border border-border bg-white object-contain p-1 shadow-sm"
          />
          <h1 className="text-xl font-bold leading-snug sm:text-2xl">Sangamam Supermarket</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Admin Employee & Payroll CRM
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Admin Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <input
                type="email"
                {...register('email')}
                placeholder="admin@sangamam.com"
                className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#263B70]"
              />
            </div>
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <input
                type={showPassword ? 'text' : 'password'}
                {...register('password')}
                placeholder="••••••••"
                className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-[#263B70]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground focus:outline-none focus:ring-2 focus:ring-[#263B70]/40"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300 select-none">
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB] accent-[#2563EB] cursor-pointer"
              />
              <span>Remember this device</span>
            </label>
            <button
              type="button"
              onClick={() => setForgotOpen(true)}
              className="text-xs font-medium text-[#263B70] hover:underline dark:text-blue-400"
            >
              Forgot password?
            </button>
          </div>

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? 'Signing in...' : 'Sign In as Admin'}
          </Button>
        </form>

        <button
          type="button"
          onClick={() => {
            setValue('email', 'rahmathullah@gmail.com', { shouldValidate: true });
            setValue('password', 'rahmathullah@123', { shouldValidate: true });
          }}
          className="mt-6 w-full rounded-lg bg-muted p-3 text-left text-xs text-muted-foreground transition-colors hover:bg-muted/80 active:scale-[0.99] cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-foreground">Demo Admin Credentials:</p>
            <span className="text-[10px] font-medium text-[#263B70] dark:text-blue-400">
              Tap to fill
            </span>
          </div>
          <p className="mt-0.5">rahmathullah@gmail.com / rahmathullah@123</p>
        </button>
      </Card>

      <Card className="w-full max-w-md rounded-2xl p-4 text-center shadow-sm border-slate-200/80 flex flex-col items-center">
        <p className="text-xs font-medium text-slate-500">A product of</p>
        <img
          src="/s-logo17.png"
          alt="Skillennium"
          className="mt-1.5 h-6 w-auto object-contain"
        />
        <p className="mt-3 text-xs font-medium text-slate-500">Powered by</p>
        <img
          src="/Primeyield-logo.PNG"
          alt="Primeyield Ventures Private Limited"
          className="mt-1.5 h-16 w-auto object-contain rounded-lg"
        />
      </Card>

      <Modal open={forgotOpen} onClose={() => setForgotOpen(false)} title="Reset Admin Password">
        <form onSubmit={handleForgot} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Enter your registered Admin email to receive a password reset token.
          </p>
          <input
            type="email"
            required
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
            placeholder="admin@sangamam.com"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          {forgotMsg && (
            <p className="rounded-lg bg-blue-50 p-2.5 text-xs text-blue-800 dark:bg-blue-950/40 dark:text-blue-200">
              {forgotMsg}
            </p>
          )}
          <Button type="submit" className="w-full">
            Send Reset Token
          </Button>
        </form>
      </Modal>
    </div>
    </>
  );
};
