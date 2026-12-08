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
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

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
    <div className="flex min-h-dvh items-center justify-center bg-background p-4 safe-pt safe-pb">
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
  );
};
