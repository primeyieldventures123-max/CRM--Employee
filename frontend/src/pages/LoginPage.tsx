import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Store, Lock, Mail, AlertCircle } from 'lucide-react';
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
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (data: LoginForm) => {
    setError('');
    try {
      await login(data.email, data.password);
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
                type="password"
                {...register('password')}
                placeholder="••••••••"
                className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#263B70]"
              />
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          <div className="flex justify-end">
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

        <div className="mt-6 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">Demo Admin Credentials:</p>
          <p>admin@sangamam.com / Admin@123</p>
        </div>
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
