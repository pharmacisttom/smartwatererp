'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { History, Pencil, Plus, Power, X } from 'lucide-react';
import type { PaginatedResponse } from '@smartwater/types';
import { createDepartmentSchema, createFactorySchema } from '@smartwater/validation';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { DataTable } from '@/components/crud/DataTable';
import { AuditHistoryModal } from '@/components/crud/AuditHistoryModal';
import { confirmAction, showErrorDialog, showSuccessToast } from '@/components/crud/confirmAction';
import { apiFetch, ApiError } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface FactoryRow {
  id: string;
  branchId: string;
  code: string;
  nameTh: string;
  nameEn: string;
  fdaLicenseNo: string | null;
  isActive: boolean;
  version: number;
  branch?: { id: string; code: string; nameTh: string };
}

interface DepartmentRow {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string;
  isActive: boolean;
  version: number;
}

export default function OrganizationPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAppContext();

  const [tab, setTab] = useState<'factories' | 'departments'>('factories');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [selectedFactory, setSelectedFactory] = useState<FactoryRow | null>(null);
  const [selectedDept, setSelectedDept] = useState<DepartmentRow | null>(null);
  const [auditTarget, setAuditTarget] = useState<{ type: string; id: string; title: string } | null>(null);

  const factoriesQuery = useQuery({
    queryKey: ['factories', page, search],
    queryFn: () =>
      apiFetch<PaginatedResponse<FactoryRow>>(`/factories?page=${page}&limit=10&search=${encodeURIComponent(search)}`),
    enabled: tab === 'factories',
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', page, search],
    queryFn: () =>
      apiFetch<PaginatedResponse<DepartmentRow>>(
        `/departments?page=${page}&limit=10&search=${encodeURIComponent(search)}`,
      ),
    enabled: tab === 'departments',
  });

  const branchesQuery = useQuery({
    queryKey: ['branches', 'dropdown'],
    queryFn: () => apiFetch<PaginatedResponse<{ id: string; code: string; nameTh: string }>>('/branches?limit=100&isActive=true'),
  });

  const factoryForm = useForm<{ branchId: string; code: string; nameTh: string; nameEn: string; fdaLicenseNo?: string }>({
    resolver: zodResolver(createFactorySchema),
    defaultValues: { branchId: '', code: '', nameTh: '', nameEn: '', fdaLicenseNo: '' },
  });

  const deptForm = useForm<{ code: string; nameTh: string; nameEn: string }>({
    resolver: zodResolver(createDepartmentSchema),
    defaultValues: { code: '', nameTh: '', nameEn: '' },
  });

  const openCreate = () => {
    setSelectedFactory(null);
    setSelectedDept(null);
    if (tab === 'factories') {
      factoryForm.reset({
        branchId: branchesQuery.data?.items[0]?.id ?? '',
        code: '',
        nameTh: '',
        nameEn: '',
        fdaLicenseNo: '',
      });
    } else {
      deptForm.reset({ code: '', nameTh: '', nameEn: '' });
    }
    setModalMode('create');
  };

  const saveFactoryMutation = useMutation({
    mutationFn: (v: { branchId: string; code: string; nameTh: string; nameEn: string; fdaLicenseNo?: string }) => {
      if (modalMode === 'edit' && selectedFactory) {
        return apiFetch(`/factories/${selectedFactory.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...v, version: selectedFactory.version }),
        });
      }
      return apiFetch('/factories', { method: 'POST', body: JSON.stringify(v) });
    },
    onSuccess: async () => {
      setModalMode(null);
      await queryClient.invalidateQueries({ queryKey: ['factories'] });
      await showSuccessToast('บันทึกข้อมูลโรงงานเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('บันทึกไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const saveDeptMutation = useMutation({
    mutationFn: (v: { code: string; nameTh: string; nameEn: string }) => {
      if (modalMode === 'edit' && selectedDept) {
        return apiFetch(`/departments/${selectedDept.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...v, version: selectedDept.version }),
        });
      }
      return apiFetch('/departments', { method: 'POST', body: JSON.stringify(v) });
    },
    onSuccess: async () => {
      setModalMode(null);
      await queryClient.invalidateQueries({ queryKey: ['departments'] });
      await showSuccessToast('บันทึกข้อมูลแผนกเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('บันทึกไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const toggleFactoryMutation = useMutation({
    mutationFn: (row: FactoryRow) =>
      apiFetch(`/factories/${row.id}/deactivate`, { method: 'PATCH', body: JSON.stringify({ version: row.version }) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['factories'] });
      await showSuccessToast('ปรับปรุงสถานะโรงงานเรียบร้อย');
    },
  });

  const toggleDeptMutation = useMutation({
    mutationFn: (row: DepartmentRow) =>
      apiFetch(`/departments/${row.id}/deactivate`, { method: 'PATCH', body: JSON.stringify({ version: row.version }) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['departments'] });
      await showSuccessToast('ปรับปรุงสถานะแผนกเรียบร้อย');
    },
  });

  const factoryColumns = useMemo<ColumnDef<FactoryRow>[]>(
    () => [
      { accessorKey: 'code', header: 'รหัสโรงงาน', cell: ({ row }) => <span className="font-mono font-semibold">{row.original.code}</span> },
      { accessorKey: 'nameTh', header: 'ชื่อโรงงาน' },
      { accessorKey: 'branch', header: 'สาขา', cell: ({ row }) => row.original.branch?.code ?? '-' },
      { accessorKey: 'fdaLicenseNo', header: 'เลขใบอนุญาต อย.', cell: ({ row }) => row.original.fdaLicenseNo ?? '-' },
      {
        accessorKey: 'isActive',
        header: 'สถานะ',
        cell: ({ row }) => (
          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${row.original.isActive ? 'bg-green-100 text-[#15803D]' : 'bg-slate-200 text-slate-600'}`}>
            {row.original.isActive ? 'ใช้งาน' : 'ปิดใช้งาน'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'จัดการ',
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            {hasPermission('factory.update') && (
              <button
                type="button"
                aria-label={`แก้ไข ${row.original.code}`}
                onClick={() => {
                  setSelectedFactory(row.original);
                  factoryForm.reset({
                    branchId: row.original.branchId,
                    code: row.original.code,
                    nameTh: row.original.nameTh,
                    nameEn: row.original.nameEn,
                    fdaLicenseNo: row.original.fdaLicenseNo ?? '',
                  });
                  setModalMode('edit');
                }}
                className="rounded p-1.5 text-[#0369A1] hover:bg-sky-50"
              >
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {hasPermission('factory.deactivate') && (
              <button
                type="button"
                aria-label={`ปิด/เปิด ${row.original.code}`}
                onClick={async () => {
                  const ok = await confirmAction({ title: 'เปลี่ยนสถานะโรงงาน?', text: row.original.nameTh, isDanger: row.original.isActive });
                  if (ok) toggleFactoryMutation.mutate(row.original);
                }}
                className="rounded p-1.5 text-[#B45309] hover:bg-amber-50"
              >
                <Power className="h-4 w-4" />
              </button>
            )}
            {hasPermission('audit.read') && (
              <button
                type="button"
                aria-label={`ประวัติ ${row.original.code}`}
                onClick={() => setAuditTarget({ type: 'Factory', id: row.original.id, title: row.original.nameTh })}
                className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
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

  const deptColumns = useMemo<ColumnDef<DepartmentRow>[]>(
    () => [
      { accessorKey: 'code', header: 'รหัสแผนก', cell: ({ row }) => <span className="font-mono font-semibold">{row.original.code}</span> },
      { accessorKey: 'nameTh', header: 'ชื่อแผนก (ไทย)' },
      { accessorKey: 'nameEn', header: 'ชื่อแผนก (EN)' },
      {
        accessorKey: 'isActive',
        header: 'สถานะ',
        cell: ({ row }) => (
          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${row.original.isActive ? 'bg-green-100 text-[#15803D]' : 'bg-slate-200 text-slate-600'}`}>
            {row.original.isActive ? 'ใช้งาน' : 'ปิดใช้งาน'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'จัดการ',
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            {hasPermission('department.update') && (
              <button
                type="button"
                aria-label={`แก้ไข ${row.original.code}`}
                onClick={() => {
                  setSelectedDept(row.original);
                  deptForm.reset({ code: row.original.code, nameTh: row.original.nameTh, nameEn: row.original.nameEn });
                  setModalMode('edit');
                }}
                className="rounded p-1.5 text-[#0369A1] hover:bg-sky-50"
              >
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {hasPermission('department.deactivate') && (
              <button
                type="button"
                aria-label={`ปิด/เปิด ${row.original.code}`}
                onClick={async () => {
                  const ok = await confirmAction({ title: 'เปลี่ยนสถานะแผนก?', text: row.original.nameTh, isDanger: row.original.isActive });
                  if (ok) toggleDeptMutation.mutate(row.original);
                }}
                className="rounded p-1.5 text-[#B45309] hover:bg-amber-50"
              >
                <Power className="h-4 w-4" />
              </button>
            )}
            {hasPermission('audit.read') && (
              <button
                type="button"
                aria-label={`ประวัติ ${row.original.code}`}
                onClick={() => setAuditTarget({ type: 'Department', id: row.original.id, title: row.original.nameTh })}
                className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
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
        title="โรงงานและแผนก (Factories & Departments)"
        subtitle="จัดการฐานข้อมูลโรงงานผลิตน้ำดื่ม เลขใบอนุญาต อย. และแผนกงานในองค์กร"
        breadcrumbs={[{ label: 'บริหารองค์กร', href: '/dashboard' }, { label: 'โรงงานและแผนก' }]}
        actions={
          ((tab === 'factories' && hasPermission('factory.create')) ||
            (tab === 'departments' && hasPermission('department.create'))) && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#075985]"
            >
              <Plus className="h-4 w-4" />
              <span>{tab === 'factories' ? 'เพิ่มโรงงาน' : 'เพิ่มแผนก'}</span>
            </button>
          )
        }
      />

      <div className="mb-4 flex gap-2">
        <button
          type="button"
          onClick={() => {
            setTab('factories');
            setPage(1);
          }}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${tab === 'factories' ? 'bg-[#0369A1] text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          โรงงานผลิต (Factories)
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('departments');
            setPage(1);
          }}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${tab === 'departments' ? 'bg-[#0369A1] text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          แผนกงาน (Departments)
        </button>
      </div>

      {tab === 'factories' ? (
        <DataTable
          columns={factoryColumns}
          data={factoriesQuery.data?.items ?? []}
          meta={factoriesQuery.data?.meta}
          isLoading={factoriesQuery.isLoading}
          isError={factoriesQuery.isError}
          onRetry={() => factoriesQuery.refetch()}
          search={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          searchPlaceholder="ค้นหารหัส, ชื่อโรงงาน, เลข อย...."
          page={page}
          onPageChange={setPage}
          sortOrder="desc"
          onToggleSort={() => undefined}
        />
      ) : (
        <DataTable
          columns={deptColumns}
          data={departmentsQuery.data?.items ?? []}
          meta={departmentsQuery.data?.meta}
          isLoading={departmentsQuery.isLoading}
          isError={departmentsQuery.isError}
          onRetry={() => departmentsQuery.refetch()}
          search={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          searchPlaceholder="ค้นหารหัส, ชื่อแผนก..."
          page={page}
          onPageChange={setPage}
          sortOrder="desc"
          onToggleSort={() => undefined}
        />
      )}

      {modalMode && tab === 'factories' && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold">{modalMode === 'create' ? 'เพิ่มโรงงานใหม่' : 'แก้ไขข้อมูลโรงงาน'}</h2>
              <button type="button" onClick={() => setModalMode(null)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={factoryForm.handleSubmit((v) => saveFactoryMutation.mutate(v))} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">สาขา *</label>
                <select {...factoryForm.register('branchId')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                  {branchesQuery.data?.items.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.nameTh}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">รหัสโรงงาน *</label>
                  <input {...factoryForm.register('code')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">เลขใบอนุญาต อย.</label>
                  <input {...factoryForm.register('fdaLicenseNo')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อโรงงาน (ไทย) *</label>
                <input {...factoryForm.register('nameTh')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อโรงงาน (EN) *</label>
                <input {...factoryForm.register('nameEn')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setModalMode(null)} className="rounded-lg border px-4 py-2 text-xs">ปิด</button>
                <button type="submit" disabled={saveFactoryMutation.isPending} className="rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white">บันทึก</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalMode && tab === 'departments' && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold">{modalMode === 'create' ? 'เพิ่มแผนกใหม่' : 'แก้ไขข้อมูลแผนก'}</h2>
              <button type="button" onClick={() => setModalMode(null)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={deptForm.handleSubmit((v) => saveDeptMutation.mutate(v))} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">รหัสแผนก *</label>
                <input {...deptForm.register('code')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อแผนก (ไทย) *</label>
                <input {...deptForm.register('nameTh')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อแผนก (EN) *</label>
                <input {...deptForm.register('nameEn')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setModalMode(null)} className="rounded-lg border px-4 py-2 text-xs">ปิด</button>
                <button type="submit" disabled={saveDeptMutation.isPending} className="rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white">บันทึก</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {auditTarget && (
        <AuditHistoryModal
          entityType={auditTarget.type}
          entityId={auditTarget.id}
          title={auditTarget.title}
          onClose={() => setAuditTarget(null)}
        />
      )}
    </AppShell>
  );
}
