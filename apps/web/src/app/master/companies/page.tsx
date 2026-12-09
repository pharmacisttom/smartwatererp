'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Eye, History, Pencil, Plus, Power, X } from 'lucide-react';
import type { PaginatedResponse } from '@smartwater/types';
import { createCompanySchema } from '@smartwater/validation';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { DataTable } from '@/components/crud/DataTable';
import { AuditHistoryModal } from '@/components/crud/AuditHistoryModal';
import { confirmAction, showErrorDialog, showSuccessToast } from '@/components/crud/confirmAction';
import { apiFetch, ApiError } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface CompanyRow {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string;
  taxId: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  isActive: boolean;
  version: number;
  _count?: { branches: number };
}

type CompanyFormValues = {
  code: string;
  nameTh: string;
  nameEn: string;
  taxId?: string;
  phone?: string;
  email?: string;
  address?: string;
};

export default function CompaniesPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAppContext();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'true' | 'false'>('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view' | null>(null);
  const [selected, setSelected] = useState<CompanyRow | null>(null);
  const [auditTarget, setAuditTarget] = useState<CompanyRow | null>(null);

  const listQuery = useQuery({
    queryKey: ['companies', page, search, statusFilter, sortOrder],
    queryFn: () =>
      apiFetch<PaginatedResponse<CompanyRow>>(
        `/companies?page=${page}&limit=10&search=${encodeURIComponent(search)}&isActive=${statusFilter}&sortOrder=${sortOrder}`,
      ),
  });

  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(createCompanySchema),
    defaultValues: { code: '', nameTh: '', nameEn: '', taxId: '', phone: '', email: '', address: '' },
  });

  const openCreate = () => {
    setSelected(null);
    form.reset({ code: '', nameTh: '', nameEn: '', taxId: '', phone: '', email: '', address: '' });
    setModalMode('create');
  };

  const openEditOrView = (row: CompanyRow, mode: 'edit' | 'view') => {
    setSelected(row);
    form.reset({
      code: row.code,
      nameTh: row.nameTh,
      nameEn: row.nameEn,
      taxId: row.taxId ?? '',
      phone: row.phone ?? '',
      email: row.email ?? '',
      address: row.address ?? '',
    });
    setModalMode(mode);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: CompanyFormValues) => {
      if (modalMode === 'edit' && selected) {
        return apiFetch<CompanyRow>(`/companies/${selected.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...values, version: selected.version }),
        });
      }
      return apiFetch<CompanyRow>('/companies', {
        method: 'POST',
        body: JSON.stringify(values),
      });
    },
    onSuccess: async () => {
      setModalMode(null);
      await queryClient.invalidateQueries({ queryKey: ['companies'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await showSuccessToast(modalMode === 'edit' ? 'แก้ไขข้อมูลบริษัทเรียบร้อย' : 'เพิ่มบริษัทเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('บันทึกไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (row: CompanyRow) =>
      apiFetch(`/companies/${row.id}/deactivate`, {
        method: 'PATCH',
        body: JSON.stringify({ version: row.version }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['companies'] });
      await showSuccessToast('ปรับปรุงสถานะบริษัทเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('ดำเนินการไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const columns = useMemo<ColumnDef<CompanyRow>[]>(
    () => [
      { accessorKey: 'code', header: 'รหัสบริษัท', cell: ({ row }) => <span className="font-mono font-semibold">{row.original.code}</span> },
      { accessorKey: 'nameTh', header: 'ชื่อบริษัท (ไทย)' },
      { accessorKey: 'nameEn', header: 'ชื่อบริษัท (EN)' },
      { accessorKey: 'taxId', header: 'เลขผู้เสียภาษี', cell: ({ row }) => row.original.taxId ?? '-' },
      { accessorKey: 'phone', header: 'โทรศัพท์', cell: ({ row }) => row.original.phone ?? '-' },
      {
        accessorKey: 'isActive',
        header: 'สถานะ',
        cell: ({ row }) => (
          <span
            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
              row.original.isActive ? 'bg-green-100 text-[#15803D]' : 'bg-slate-200 text-slate-600'
            }`}
          >
            {row.original.isActive ? 'ใช้งาน' : 'ปิดใช้งาน'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'จัดการ',
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={`ดูรายละเอียด ${row.original.code}`}
              onClick={() => openEditOrView(row.original, 'view')}
              className="rounded p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Eye className="h-4 w-4" />
            </button>
            {hasPermission('company.update') && (
              <button
                type="button"
                aria-label={`แก้ไข ${row.original.code}`}
                onClick={() => openEditOrView(row.original, 'edit')}
                className="rounded p-1.5 text-[#0369A1] hover:bg-sky-50 dark:hover:bg-sky-950/40"
              >
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {hasPermission('company.deactivate') && (
              <button
                type="button"
                aria-label={`เปลี่ยนสถานะ ${row.original.code}`}
                onClick={async () => {
                  const ok = await confirmAction({
                    title: row.original.isActive ? 'ยืนยันปิดใช้งานบริษัท?' : 'ยืนยันเปิดใช้งานบริษัท?',
                    text: `${row.original.code} — ${row.original.nameTh}`,
                    isDanger: row.original.isActive,
                  });
                  if (ok) toggleMutation.mutate(row.original);
                }}
                className="rounded p-1.5 text-[#B45309] hover:bg-amber-50 dark:hover:bg-amber-950/40"
              >
                <Power className="h-4 w-4" />
              </button>
            )}
            {hasPermission('audit.read') && (
              <button
                type="button"
                aria-label={`ประวัติ ${row.original.code}`}
                onClick={() => setAuditTarget(row.original)}
                className="rounded p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <History className="h-4 w-4" />
              </button>
            )}
          </div>
        ),
      },
    ],
    [hasPermission],
  );

  return (
    <AppShell>
      <PageHeader
        title="ข้อมูลบริษัท (Companies)"
        subtitle="จัดการนิติบุคคลและข้อมูลภาษีหลักขององค์กร"
        breadcrumbs={[{ label: 'บริหารองค์กร', href: '/dashboard' }, { label: 'ข้อมูลบริษัท' }]}
        actions={
          hasPermission('company.create') && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#075985]"
            >
              <Plus className="h-4 w-4" />
              <span>เพิ่มบริษัท</span>
            </button>
          )
        }
      />

      <DataTable
        columns={columns}
        data={listQuery.data?.items ?? []}
        meta={listQuery.data?.meta}
        isLoading={listQuery.isLoading}
        isError={listQuery.isError}
        onRetry={() => listQuery.refetch()}
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="ค้นหารหัส, ชื่อบริษัท, เลขผู้เสียภาษี..."
        page={page}
        onPageChange={setPage}
        sortOrder={sortOrder}
        onToggleSort={() => setSortOrder((s) => (s === 'desc' ? 'asc' : 'desc'))}
        filterSlot={
          <select
            aria-label="กรองสถานะบริษัท"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | 'true' | 'false');
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="all">ทุกสถานะ</option>
            <option value="true">ใช้งาน</option>
            <option value="false">ปิดใช้งาน</option>
          </select>
        }
      />

      {modalMode && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-700">
              <h2 className="text-base font-bold">
                {modalMode === 'create' ? 'เพิ่มบริษัทใหม่' : modalMode === 'edit' ? 'แก้ไขข้อมูลบริษัท' : 'รายละเอียดบริษัท'}
              </h2>
              <button type="button" onClick={() => setModalMode(null)} aria-label="Close">
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">รหัสบริษัท *</label>
                  <input
                    disabled={modalMode !== 'create'}
                    {...form.register('code')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                  />
                  {form.formState.errors.code && <p className="text-xs text-[#B91C1C]">{form.formState.errors.code.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">เลขประจำตัวผู้เสียภาษี (13 หลัก)</label>
                  <input
                    disabled={modalMode === 'view'}
                    {...form.register('taxId')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                  />
                  {form.formState.errors.taxId && <p className="text-xs text-[#B91C1C]">{form.formState.errors.taxId.message}</p>}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อบริษัท (ภาษาไทย) *</label>
                <input
                  disabled={modalMode === 'view'}
                  {...form.register('nameTh')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                />
                {form.formState.errors.nameTh && <p className="text-xs text-[#B91C1C]">{form.formState.errors.nameTh.message}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อบริษัท (English) *</label>
                <input
                  disabled={modalMode === 'view'}
                  {...form.register('nameEn')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                />
                {form.formState.errors.nameEn && <p className="text-xs text-[#B91C1C]">{form.formState.errors.nameEn.message}</p>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">โทรศัพท์</label>
                  <input
                    disabled={modalMode === 'view'}
                    {...form.register('phone')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">อีเมล</label>
                  <input
                    disabled={modalMode === 'view'}
                    {...form.register('email')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ที่อยู่จดทะเบียน</label>
                <textarea
                  rows={2}
                  disabled={modalMode === 'view'}
                  {...form.register('address')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                <button type="button" onClick={() => setModalMode(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium">
                  ปิด
                </button>
                {modalMode !== 'view' && (
                  <button
                    type="submit"
                    disabled={saveMutation.isPending}
                    className="rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#075985]"
                  >
                    {saveMutation.isPending ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {auditTarget && (
        <AuditHistoryModal
          entityType="Company"
          entityId={auditTarget.id}
          title={`${auditTarget.code} — ${auditTarget.nameTh}`}
          onClose={() => setAuditTarget(null)}
        />
      )}
    </AppShell>
  );
}
