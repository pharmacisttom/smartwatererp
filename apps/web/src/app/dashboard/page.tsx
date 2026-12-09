'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Building2,
  GitBranch,
  Package,
  ShieldCheck,
  UserCog,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatThaiDateTime } from '@smartwater/utils';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { apiFetch } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface DashboardSummary {
  kpis: {
    companiesTotal: number;
    companiesActive: number;
    branchesTotal: number;
    branchesActive: number;
    productsTotal: number;
    productsActive: number;
    customersTotal: number;
    customersActive: number;
    rolesTotal: number;
    usersTotal: number;
  };
  productsByCategory: Array<{ categoryId: string; nameTh: string; nameEn: string; count: number }>;
  customersByType: Array<{ customerType: string; count: number }>;
  recentAuditLogs: Array<{
    id: string;
    actorEmail: string | null;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: string;
  }>;
  health: {
    database: 'UP' | 'DOWN';
    redis: 'UP' | 'DOWN';
    timestamp: string;
  };
}

const CHART_COLORS = ['#0369A1', '#0891B2', '#0D9488', '#15803D'];

export default function DashboardPage() {
  const { locale } = useAppContext();
  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: () => apiFetch<DashboardSummary>('/dashboard/summary'),
  });

  const data = summaryQuery.data;

  const kpiCards = [
    {
      label: locale === 'th' ? 'บริษัทในระบบ' : 'Companies',
      value: data?.kpis.companiesActive ?? '-',
      sub: `ทั้งหมด ${data?.kpis.companiesTotal ?? 0}`,
      href: '/master/companies',
      icon: Building2,
      color: 'text-[#0369A1] bg-sky-50 dark:bg-sky-950/50',
    },
    {
      label: locale === 'th' ? 'สาขาที่ดูแล' : 'Branches',
      value: data?.kpis.branchesActive ?? '-',
      sub: `ทั้งหมด ${data?.kpis.branchesTotal ?? 0}`,
      href: '/master/branches',
      icon: GitBranch,
      color: 'text-[#0891B2] bg-cyan-50 dark:bg-cyan-950/50',
    },
    {
      label: locale === 'th' ? 'รายการสินค้า (SKU)' : 'Products',
      value: data?.kpis.productsActive ?? '-',
      sub: `ทั้งหมด ${data?.kpis.productsTotal ?? 0}`,
      href: '/master/products',
      icon: Package,
      color: 'text-[#0D9488] bg-teal-50 dark:bg-teal-950/50',
    },
    {
      label: locale === 'th' ? 'ลูกค้าในขอบเขต' : 'Customers',
      value: data?.kpis.customersActive ?? '-',
      sub: `ทั้งหมด ${data?.kpis.customersTotal ?? 0}`,
      href: '/sales/customers',
      icon: Users,
      color: 'text-[#15803D] bg-green-50 dark:bg-green-950/50',
    },
    {
      label: locale === 'th' ? 'บทบาทสิทธิ์ (Roles)' : 'Active Roles',
      value: data?.kpis.rolesTotal ?? '-',
      sub: `ผู้ใช้งาน ${data?.kpis.usersTotal ?? 0} บัญชี`,
      href: '/admin/roles',
      icon: UserCog,
      color: 'text-[#B45309] bg-amber-50 dark:bg-amber-950/50',
    },
  ];

  return (
    <AppShell>
      <PageHeader
        title={locale === 'th' ? 'ภาพรวมระบบ SmartWater ERP' : 'SmartWater ERP Overview'}
        subtitle={
          locale === 'th'
            ? 'ข้อมูลสรุปแบบเรียลไทม์จากฐานข้อมูล Development/Test (Phase 00 Vertical Slice)'
            : 'Real-time operational foundation summary'
        }
        breadcrumbs={[{ label: 'ภาพรวม' }, { label: 'Dashboard' }]}
        actions={
          data && (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <Activity className="h-4 w-4 text-[#15803D]" />
              <span>MySQL 8.4:</span>
              <strong className={data.health.database === 'UP' ? 'text-[#15803D]' : 'text-[#B91C1C]'}>
                {data.health.database}
              </strong>
              <span className="text-slate-300">|</span>
              <span>Redis:</span>
              <strong className={data.health.redis === 'UP' ? 'text-[#15803D]' : 'text-[#B45309]'}>
                {data.health.redis}
              </strong>
            </div>
          )
        }
      />

      {summaryQuery.isError && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-[#B91C1C]">
          ไม่สามารถโหลดข้อมูล Dashboard ได้ กรุณาตรวจสอบการเชื่อมต่อ API
        </div>
      )}

      {/* KPI Drill-down Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="group rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-[#0369A1] transition-colors dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <div className={`rounded-lg p-2 ${card.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="text-2xl font-bold text-[#0F172A] dark:text-slate-100">
                {summaryQuery.isLoading ? '...' : card.value}
              </div>
              <div className="mt-1 text-xs text-slate-500 group-hover:text-[#0369A1]">
                {card.sub} →
              </div>
            </Link>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-sm font-bold text-[#0F172A] dark:text-slate-100">
            {locale === 'th' ? 'จำนวนสินค้าแยกตามหมวดหมู่' : 'Products by Category'}
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.productsByCategory ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey={locale === 'th' ? 'nameTh' : 'nameEn'} tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="จำนวน SKU" fill="#0369A1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-sm font-bold text-[#0F172A] dark:text-slate-100">
            {locale === 'th' ? 'สัดส่วนลูกค้าตามประเภท (ในขอบเขตสิทธิ์)' : 'Customers by Type'}
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.customersByType ?? []}
                  dataKey="count"
                  nameKey="customerType"
                  cx="50%"
                  cy="50%"
                  outerRadius={85}
                  label
                >
                  {(data?.customersByType ?? []).map((entry, idx) => (
                    <Cell key={entry.customerType} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Audit Activity */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#0891B2]" />
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
              {locale === 'th' ? 'กิจกรรมล่าสุดในระบบ (Audit Trail)' : 'Recent System Audit Trail'}
            </h2>
          </div>
          <Link href="/admin/audit-logs" className="text-xs font-medium text-[#0369A1] hover:underline">
            ดูทั้งหมด →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
              <tr>
                <th className="py-2 pr-4">เวลา (Asia/Bangkok)</th>
                <th className="py-2 pr-4">ผู้ดำเนินการ</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Entity</th>
                <th className="py-2">Record ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(data?.recentAuditLogs ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    ยังไม่มีบันทึก Audit Log ล่าสุด
                  </td>
                </tr>
              ) : (
                data?.recentAuditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-4 whitespace-nowrap">
                      {formatThaiDateTime(log.createdAt, locale)}
                    </td>
                    <td className="py-2.5 pr-4">{log.actorEmail ?? 'SYSTEM'}</td>
                    <td className="py-2.5 pr-4 font-semibold text-[#0369A1]">{log.action}</td>
                    <td className="py-2.5 pr-4">{log.entityType}</td>
                    <td className="py-2.5 font-mono text-[11px] text-slate-500">{log.entityId}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
