'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CalendarClock, ShieldAlert } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { SIDEBAR_NAV_GROUPS } from '@/lib/navigation';

export default function UpcomingModulePage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const allItems = SIDEBAR_NAV_GROUPS.flatMap((g) => g.items);
  const matched = allItems.find((item) => item.href === `/modules/${slug}`);

  return (
    <AppShell>
      <PageHeader
        title={matched ? `${matched.labelTh} (${matched.labelEn})` : `Module: ${slug}`}
        subtitle="โมดูลนี้อยู่ในแผนพัฒนาเฟสถัดไป (Roadmap — Not Yet Implemented)"
        breadcrumbs={[
          { label: 'ภาพรวม', href: '/dashboard' },
          { label: matched?.labelTh ?? slug },
        ]}
      />

      <div className="max-w-2xl rounded-xl border border-amber-200 bg-white p-6 shadow-sm dark:border-amber-900/50 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-amber-100 p-2.5 text-[#B45309] dark:bg-amber-900/40">
            <CalendarClock className="h-6 w-6" />
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#0F172A] dark:text-slate-100">
                สถานะโมดูล: {matched?.phaseBadge ?? 'PLANNED'} — รอการพัฒนาในเฟสเป้าหมาย
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              ตามมาตรฐานความปลอดภัยและความถูกต้องของข้อมูล SmartWater ERP จะไม่สร้างหน้าจอ CRUD จำลองที่ไม่ได้เชื่อมต่อฐานข้อมูล MySQL 8.4 จริง โมดูลนี้จะถูกเปิดใช้งานเมื่อถึงเฟสที่กำหนดและผ่านการทดสอบครบถ้วนแล้วเท่านั้น
            </p>
            <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <ShieldAlert className="h-4 w-4 text-[#0891B2] shrink-0" />
              <span>Phase 00 Vertical Slice ที่เปิดใช้งานจริงแล้ว: Dashboard, Companies, Branches, Products, Customers, Roles & Permissions, และ Audit Logs</span>
            </div>
            <div className="pt-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#075985]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>กลับไปหน้า Dashboard</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
