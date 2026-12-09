'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Eye, History, Pencil, Plus, Power, X } from 'lucide-react';
import type { PaginatedResponse } from '@smartwater/types';
import { createBranchSchema } from '@smartwater/validation';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { DataTable } from '@/components/crud/DataTable';
import { AuditHistoryModal } from '@/components/crud/AuditHistoryModal';
import { confirmAction, showErrorDialog, showSuccessToast } from '@/components/crud/confirmAction';
import { apiFetch, ApiError } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface BranchRow {
  id: string;
  companyId: string;
  code: string;
  branchNo: string;
  nameTh: string;
  nameEn: string;
  isHeadOffice: boolean;
  province: string | null;
  phone: string | null;
  address: string | null;
  isActive: boolean;
  version: number;
  company?: { id: string; code: string; nameTh: string };
}

type BranchFormValues = {
  companyId: string;
  code: string;
  branchNo: string;
  nameTh: string;
  nameEn: string;
  isHeadOffice: boolean;
  province?: string;
  phone?: string;
  address?: string;
};

export default function BranchesPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAppContext();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view' | null>(null);
  const [selected, setSelected] = useState<BranchRow | null>(null);
  const [auditTarget, setAuditTarget] = useState<BranchRow | null>(null);

  const listQuery = useQuery({
    queryKey: ['branches', page, search, sortOrder],
    queryFn: () =>
      apiFetch<PaginatedResponse<BranchRow>>(
        `/branches?page=${page}&limit=10&search=${encodeURIComponent(search)}&sortOrder=${sortOrder}`,
      ),
  });

  const companiesQuery = useQuery({
    queryKey: ['companies', 'dropdown'],
    queryFn: () => apiFetch<PaginatedResponse<{ id: string; code: string; nameTh: string }>>('/companies?limit=100&isActive=true'),
  });

  const form = useForm<BranchFormValues>({
    resolver: zodResolver(createBranchSchema),
    defaultValues: {
      companyId: '',
      code: '',
      branchNo: '00001',
      nameTh: '',
      nameEn: '',
      isHeadOffice: false,
      province: '',
      phone: '',
      address: '',
    },
  });

  const openCreate = () => {
    setSelected(null);
    const defaultCompanyId = companiesQuery.data?.items[0]?.id ?? '';
    form.reset({
      companyId: defaultCompanyId,
      code: '',
      branchNo: '00001',
      nameTh: '',
      nameEn: '',
      isHeadOffice: false,
      province: '',
      phone: '',
      address: '',
    });
    setModalMode('create');
  };

  const openEditOrView = (row: BranchRow, mode: 'edit' | 'view') => {
    setSelected(row);
    form.reset({
      companyId: row.companyId,
      code: row.code,
      branchNo: row.branchNo,
      nameTh: row.nameTh,
      nameEn: row.nameEn,
      isHeadOffice: row.isHeadOffice,
      province: row.province ?? '',
      phone: row.phone ?? '',
      address: row.address ?? '',
    });
    setModalMode(mode);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: BranchFormValues) => {
      if (modalMode === 'edit' && selected) {
        return apiFetch(`/branches/${selected.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...values, version: selected.version }),
        });
      }
      return apiFetch('/branches', { method: 'POST', body: JSON.stringify(values) });
    },
    onSuccess: async () => {
      setModalMode(null);
      await queryClient.invalidateQueries({ queryKey: ['branches'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await showSuccessToast('บันทึกข้อมูลสาขาเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('บันทึกไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (row: BranchRow) =>
      apiFetch(`/branches/${row.id}/deactivate`, {
        method: 'PATCH',
        body: JSON.stringify({ version: row.version }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['branches'] });
      await showSuccessToast('ปรับปรุงสถานะสาขาเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('ดำเนินการไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const columns = useMemo<ColumnDef<BranchRow>[]>(
    () => [
      { accessorKey: 'code', header: 'รหัสสาขา', cell: ({ row }) => <span className="font-mono font-semibold">{row.original.code}</span> },
      { accessorKey: 'branchNo', header: 'เลขสาขา (ภ.พ.)' },
      { accessorKey: 'nameTh', header: 'ชื่อสาขา' },
      { accessorKey: 'province', header: 'จังหวัด', cell: ({ row }) => row.original.province ?? '-' },
      {
        accessorKey: 'isHeadOffice',
        header: 'ประเภท',
        cell: ({ row }) => (row.original.isHeadOffice ? 'สำนักงานใหญ่' : 'สาขาย่อย'),
      },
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
            <button type="button" aria-label={`ดู ${row.original.code}`} onClick={() => openEditOrView(row.original, 'view')} className="rounded p-1.5 text-slate-600 hover:bg-slate-100">
              <Eye className="h-4 w-4" />
            </button>
            {hasPermission('branch.update') && (
              <button type="button" aria-label={`แก้ไข ${row.original.code}`} onClick={() => openEditOrView(row.original, 'edit')} className="rounded p-1.5 text-[#0369A1] hover:bg-sky-50">
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {hasPermission('branch.deactivate') && (
              <button
                type="button"
                aria-label={`ปิด/เปิด ${row.original.code}`}
                onClick={async () => {
                  const ok = await confirmAction({
                    title: row.original.isActive ? 'ยืนยันปิดใช้งานสาขา?' : 'ยืนยันเปิดใช้งานสาขา?',
                    text: `${row.original.code} — ${row.original.nameTh}`,
                    isDanger: row.original.isActive,
                  });
                  if (ok) toggleMutation.mutate(row.original);
                }}
                className="rounded p-1.5 text-[#B45309] hover:bg-amber-50"
              >
                <Power className="h-4 w-4" />
              </button>
            )}
            {hasPermission('audit.read') && (
              <button type="button" aria-label={`ประวัติ ${row.original.code}`} onClick={() => setAuditTarget(row.original)} className="rounded p-1.5 text-slate-600 hover:bg-slate-100">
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
        title="ข้อมูลสาขา (Branches)"
        subtitle="จัดการสำนักงานใหญ่และศูนย์กระจายสินค้า (รองรับ Branch Scope)"
        breadcrumbs={[{ label: 'บริหารองค์กร', href: '/dashboard' }, { label: 'ข้อมูลสาขา' }]}
        actions={
          hasPermission('branch.create') && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#075985]"
            >
              <Plus className="h-4 w-4" />
              <span>เพิ่มสาขา</span>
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
        searchPlaceholder="ค้นหารหัสสาขา, ชื่อสาขา, จังหวัด..."
        page={page}
        onPageChange={setPage}
        sortOrder={sortOrder}
        onToggleSort={() => setSortOrder((s) => (s === 'desc' ? 'asc' : 'desc'))}
      />

      {modalMode && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-700">
              <h2 className="text-base font-bold">
                {modalMode === 'create' ? 'เพิ่มสาขาใหม่' : modalMode === 'edit' ? 'แก้ไขข้อมูลสาขา' : 'รายละเอียดสาขา'}
              </h2>
              <button type="button" onClick={() => setModalMode(null)} aria-label="Close">
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">บริษัท *</label>
                <select
                  disabled={modalMode !== 'create'}
                  {...form.register('companyId')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                >
                  {companiesQuery.data?.items.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.nameTh}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">รหัสสาขา *</label>
                  <input disabled={modalMode === 'view'} {...form.register('code')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                  {form.formState.errors.code && <p className="text-xs text-[#B91C1C]">{form.formState.errors.code.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">เลขสาขาทางภาษี (5 หลัก) *</label>
                  <input disabled={modalMode === 'view'} {...form.register('branchNo')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                  {form.formState.errors.branchNo && <p className="text-xs text-[#B91C1C]">{form.formState.errors.branchNo.message}</p>}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อสาขา (ภาษาไทย) *</label>
                <input disabled={modalMode === 'view'} {...form.register('nameTh')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                {form.formState.errors.nameTh && <p className="text-xs text-[#B91C1C]">{form.formState.errors.nameTh.message}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อสาขา (English) *</label>
                <input disabled={modalMode === 'view'} {...form.register('nameEn')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">จังหวัด</label>
                  <input disabled={modalMode === 'view'} {...form.register('province')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">โทรศัพท์</label>
                  <input disabled={modalMode === 'view'} {...form.register('phone')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium">
                <input type="checkbox" disabled={modalMode === 'view'} {...form.register('isHeadOffice')} />
                <span>กำหนดเป็นสำนักงานใหญ่ (Head Office)</span>
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                <button type="button" onClick={() => setModalMode(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium">
                  ปิด
                </button>
                {modalMode !== 'view' && (
                  <button type="submit" disabled={saveMutation.isPending} className="rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white">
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
          entityType="Branch"
          entityId={auditTarget.id}
          title={`${auditTarget.code} — ${auditTarget.nameTh}`}
          onClose={() => setAuditTarget(null)}
        />
      )}
    </AppShell>
  );
}
