'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Droplets, Lock, Mail, ShieldCheck } from 'lucide-react';
import { siGoogle } from 'simple-icons';
import { loginSchema } from '@smartwater/validation';
import type { AuthenticatedUser } from '@smartwater/types';
import { apiFetch, ApiError } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

type LoginForm = { email: string; password: string };

export default function LoginPage() {
  const router = useRouter();
  const { user, setUserImmediate, refetchUser } = useAppContext();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    if (user) {
      router.replace('/dashboard');
    }
  }, [user, router]);

  const onSubmit = async (values: LoginForm) => {
    setServerError(null);
    try {
      const res = await apiFetch<{ user: AuthenticatedUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setUserImmediate(res.user);
      await refetchUser();
      router.replace('/dashboard');
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('ไม่สามารถเชื่อมต่อระบบยืนยันตัวตนได้');
      }
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#F8FAFC] via-sky-50 to-cyan-50 p-4 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#0369A1] text-white shadow">
            <Droplets className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-[#0F172A] dark:text-slate-100">
            SmartWater ERP v1.0
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            ระบบบริหารโรงงานผลิตและจัดจำหน่ายน้ำดื่มครบวงจร
          </p>
        </div>

        {serverError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#B91C1C] dark:border-red-900/50 dark:bg-red-950/40"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="email" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              อีเมลผู้ใช้งาน
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                {...form.register('email')}
                placeholder="admin@demo.smartwater.local"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-[#0369A1] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            {form.formState.errors.email && (
              <p className="mt-1 text-xs text-[#B91C1C]">{form.formState.errors.email.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              รหัสผ่าน
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                {...form.register('password')}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-[#0369A1] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            {form.formState.errors.password && (
              <p className="mt-1 text-xs text-[#B91C1C]">{form.formState.errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={form.formState.isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0369A1] py-2.5 text-sm font-semibold text-white hover:bg-[#075985] disabled:opacity-60 transition-colors"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{form.formState.isSubmitting ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}</span>
          </button>
        </form>

        {/* Disabled SSO Adapter (Explicit Status Indicator per Directive 7) */}
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            disabled
            aria-disabled="true"
            title="Google SSO Adapter เตรียมไว้แล้ว แต่ปิดใช้งานชั่วคราวรอการอนุมัตินโยบายองค์กร"
            className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 py-2 text-xs font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
              <path d={siGoogle.path} />
            </svg>
            <span>Google SSO (Pending Policy Approval)</span>
          </button>
        </div>

        {process.env.NEXT_PUBLIC_DEMO_MODE === 'true' && (
          <div className="mt-5 rounded-lg border border-sky-200 bg-sky-50/70 p-3 text-[11px] text-slate-700 dark:border-sky-900 dark:bg-sky-950/30 dark:text-slate-300">
            <div className="font-semibold text-[#0369A1] mb-1">บัญชีทดสอบระบบ [DEMO — Local Dev Only]</div>
            <ul className="space-y-0.5">
              <li>Admin: <code>admin@demo.smartwater.local</code> / <code>DemoAdmin#2026!</code></li>
              <li>Viewer: <code>viewer@demo.smartwater.local</code> / <code>DemoViewer#2026!</code></li>
              <li>Sales CNX: <code>sales.cnx@demo.smartwater.local</code> / <code>DemoSalesB#2026!</code></li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
