'use client';

import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import type { PaginatedResponse } from '@smartwater/types';
import { formatThaiDateTime } from '@smartwater/utils';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { DataTable } from '@/components/crud/DataTable';
import { apiFetch } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface AuditLogRow {
  id: string;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  ipAddress: string | null;
  createdAt: string;
}

interface SecurityLogRow {
  id: string;
  email: string | null;
  eventType: string;
  severity: string;
  detail: string;
  ipAddress: string | null;
  createdAt: string;
}

export default function AuditLogsPage() {
  const { locale } = useAppContext();
  const [tab, setTab] = useState<'audit' | 'security'>('audit');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const auditQuery = useQuery({
    queryKey: ['audit-logs', 'all', page, search],
    queryFn: () =>
      apiFetch<PaginatedResponse<AuditLogRow>>(
        `/audit-logs?page=${page}&limit=15&search=${encodeURIComponent(search)}`,
      ),
    enabled: tab === 'audit',
  });

  const securityQuery = useQuery({
    queryKey: ['security-logs', 'all', page],
    queryFn: () => apiFetch<PaginatedResponse<SecurityLogRow>>(`/security-logs?page=${page}&limit=15`),
    enabled: tab === 'security',
  });

  const auditColumns = useMemo<ColumnDef<AuditLogRow>[]>(
    () => [
      { accessorKey: 'createdAt', header: 'เวลา (Asia/Bangkok)', cell: ({ row }) => formatThaiDateTime(row.original.createdAt, locale) },
      { accessorKey: 'actorEmail', header: 'ผู้ดำเนินการ', cell: ({ row }) => row.original.actorEmail ?? 'SYSTEM' },
      { accessorKey: 'action', header: 'Action', cell: ({ row }) => <span className="font-semibold text-[#0369A1]">{row.original.action}</span> },
      { accessorKey: 'entityType', header: 'Entity' },
      { accessorKey: 'entityId', header: 'Record ID', cell: ({ row }) => <span className="font-mono text-xs">{row.original.entityId}</span> },
    ],
    [locale],
  );

  const securityColumns = useMemo<ColumnDef<SecurityLogRow>[]>(
    () => [
      { accessorKey: 'createdAt', header: 'เวลา (Asia/Bangkok)', cell: ({ row }) => formatThaiDateTime(row.original.createdAt, locale) },
      { accessorKey: 'email', header: 'บัญชี', cell: ({ row }) => row.original.email ?? '-' },
      { accessorKey: 'eventType', header: 'Event', cell: ({ row }) => <span className="font-mono text-xs font-semibold">{row.original.eventType}</span> },
      {
        accessorKey: 'severity',
        header: 'ระดับ',
        cell: ({ row }) => (
          <span
            className={`inline-flex rounded px-2 py-0.5 text-xs font-semibold ${
              row.original.severity === 'HIGH'
                ? 'bg-red-100 text-[#B91C1C]'
                : row.original.severity === 'WARN'
                  ? 'bg-amber-100 text-[#B45309]'
                  : 'bg-slate-100 text-slate-700'
            }`}
          >
            {row.original.severity}
          </span>
        ),
      },
      { accessorKey: 'detail', header: 'รายละเอียด' },
    ],
    [locale],
  );

  return (
    <AppShell>
      <PageHeader
        title="ประวัติการใช้งานและความปลอดภัย (Audit & Security Logs)"
        subtitle="บันทึกแบบ Append-Only สำหรับตรวจสอบความถูกต้องและการเข้าถึงระบบ"
        breadcrumbs={[{ label: 'บริหารองค์กร', href: '/dashboard' }, { label: 'Audit Logs' }]}
      />

      <div className="mb-4 flex gap-2">
        <button
          type="button"
          onClick={() => {
            setTab('audit');
            setPage(1);
          }}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${
            tab === 'audit' ? 'bg-[#0369A1] text-white' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          Audit Log (ธุรกรรมข้อมูล)
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('security');
            setPage(1);
          }}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${
            tab === 'security' ? 'bg-[#0369A1] text-white' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          Security Log (การเข้าสู่ระบบและสิทธิ์)
        </button>
      </div>

      {tab === 'audit' ? (
        <DataTable
          columns={auditColumns}
          data={auditQuery.data?.items ?? []}
          meta={auditQuery.data?.meta}
          isLoading={auditQuery.isLoading}
          isError={auditQuery.isError}
          onRetry={() => auditQuery.refetch()}
          search={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          searchPlaceholder="ค้นหาอีเมล, Entity, Action..."
          page={page}
          onPageChange={setPage}
          sortOrder="desc"
          onToggleSort={() => undefined}
          canPrint={false}
        />
      ) : (
        <DataTable
          columns={securityColumns}
          data={securityQuery.data?.items ?? []}
          meta={securityQuery.data?.meta}
          isLoading={securityQuery.isLoading}
          isError={securityQuery.isError}
          onRetry={() => securityQuery.refetch()}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="กรอง Log..."
          page={page}
          onPageChange={setPage}
          sortOrder="desc"
          onToggleSort={() => undefined}
          canPrint={false}
        />
      )}
    </AppShell>
  );
}
