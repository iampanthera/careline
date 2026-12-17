'use client';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, LockKeyhole, ArrowRight, LoaderCircle, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { RoleLabel } from '@/components/role-label';
import { loginResponse } from '@/lib/session';
import { api, ApiError } from '@/lib/api';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password').max(72),
});
const demoAccounts = [
  { role: 'admin', email: 'admin@clinic.io', password: 'Admin123!' },
  { role: 'user', email: 'user@clinic.io', password: 'User123!' },
] as const;

export function SignIn() {
  const [visible, show] = useState(false);
  const {
    register,
    formState: { errors, isSubmitting },
    reset,
    handleSubmit,
    setError,
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  useEffect(() => {
    if (new URLSearchParams(location.search).has('expired')) {
      toast.error('Session expired', { description: 'Please sign in again.' });
      history.replaceState(null, '', '/login');
    }
  }, []);
  async function submit(data: z.infer<typeof schema>) {
    try {
      await api('auth/login', loginResponse, { method: 'POST', body: JSON.stringify(data) });
      window.location.replace('/patients');
    } catch (error) {
      setError('root', {
        message: error instanceof ApiError ? error.message : 'Unable to connect. Please try again.',
      });
    }
  }
  return (
    <div>
      <h1 className="text-[34px] leading-tight font-semibold tracking-[-.045em]">Welcome back</h1>
      <p className="mt-2 text-[15px] text-neutral">Sign in to your Careline workspace.</p>
      <form noValidate onSubmit={handleSubmit(submit)} className="mt-9 space-y-5">
        <Field
          label="Email address"
          id="email"
          autoComplete="username"
          type="email"
          placeholder="you@clinic.io"
          {...register('email')}
          error={errors.email?.message}
          icon={<Mail size={18} />}
          className="h-12"
        />
        <Field
          label="Password"
          id="password"
          autoComplete="current-password"
          type={visible ? 'text' : 'password'}
          placeholder="Enter your password"
          {...register('password')}
          error={errors.password?.message}
          icon={<LockKeyhole size={18} />}
          className="h-12"
          action={
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={visible ? 'Hide password' : 'Show password'}
              className="absolute right-1"
              onClick={() => show(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </Button>
          }
        />
        {errors.root && (
          <p role="alert" className="text-error">
            {errors.root.message}
          </p>
        )}
        <Button disabled={isSubmitting} className="mt-1 h-12 w-full text-[15px]">
          {isSubmitting ? <LoaderCircle className="animate-spin" /> : null}Sign in <ArrowRight />
        </Button>
      </form>
      <div className="my-7 flex items-center gap-4 text-[13px] font-medium text-neutral before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        Try a demo account
      </div>
      <div className="grid grid-cols-2 gap-3">
        {demoAccounts.map(({ role, ...credentials }) => (
          <Button
            key={role}
            type="button"
            variant="outline"
            className="h-17 justify-start gap-3 px-3 sm:px-4"
            onClick={() => reset(credentials)}
          >
            <RoleLabel role={role} email={credentials.email} />
          </Button>
        ))}
      </div>
      <p className="mt-4 text-center text-[13px] text-neutral">
        Select a role to fill in the demo credentials.
      </p>
    </div>
  );
}
