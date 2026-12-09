'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { History, KeyRound, Pencil, Plus, Power, X } from 'lucide-react';
import type { DataScope, PaginatedResponse, PermissionCode } from '@smartwater/types';
import { createRoleSchema } from '@smartwater/validation';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { DataTable } from '@/components/crud/DataTable';
import { AuditHistoryModal } from '@/components/crud/AuditHistoryModal';
import { confirmAction, showErrorDialog, showSuccessToast } from '@/components/crud/confirmAction';
import { apiFetch, ApiError } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface RoleRow {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string;
  description: string | null;
  dataScope: DataScope;
  isSystem: boolean;
  isActive: boolean;
  version: number;
  permissionCodes: PermissionCode[];
  userCount: number;
}

interface PermissionItem {
  id: string;
  code: PermissionCode;
  module: string;
  page: string;
  action: string;
  description: string | null;
}

type RoleFormValues = {
  code: string;
  nameTh: string;
  nameEn: string;
  description?: string;
  dataScope: DataScope;
};

export default function RolesPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAppContext();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [selectedRole, setSelectedRole] = useState<RoleRow | null>(null);
  const [permModalRole, setPermModalRole] = useState<RoleRow | null>(null);
  const [draftPerms, setDraftPerms] = useState<PermissionCode[]>([]);
  const [auditTarget, setAuditTarget] = useState<RoleRow | null>(null);

  const rolesQuery = useQuery({
    queryKey: ['roles', page, search, sortOrder],
    queryFn: () =>
      apiFetch<PaginatedResponse<RoleRow>>(
        `/roles?page=${page}&limit=10&search=${encodeURIComponent(search)}&sortOrder=${sortOrder}`,
      ),
  });

  const permissionsQuery = useQuery({
    queryKey: ['permissions'],
    queryFn: () => apiFetch<PermissionItem[]>('/permissions'),
  });

  const form = useForm<RoleFormValues>({
    resolver: zodResolver(createRoleSchema),
    defaultValues: { code: '', nameTh: '', nameEn: '', description: '', dataScope: 'ASSIGNED_BRANCHES' },
  });

  const openCreate = () => {
    setSelectedRole(null);
    form.reset({ code: '', nameTh: '', nameEn: '', description: '', dataScope: 'ASSIGNED_BRANCHES' });
    setModalMode('create');
  };

  const openEdit = (row: RoleRow) => {
    setSelectedRole(row);
    form.reset({
      code: row.code,
      nameTh: row.nameTh,
      nameEn: row.nameEn,
      description: row.description ?? '',
      dataScope: row.dataScope,
    });
    setModalMode('edit');
  };

  const openPermMatrix = (row: RoleRow) => {
    setPermModalRole(row);
    setDraftPerms([...row.permissionCodes]);
  };

  const saveRoleMutation = useMutation({
    mutationFn: async (values: RoleFormValues) => {
      if (modalMode === 'edit' && selectedRole) {
        return apiFetch(`/roles/${selectedRole.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...values, version: selectedRole.version }),
        });
      }
      return apiFetch('/roles', { method: 'POST', body: JSON.stringify(values) });
    },
    onSuccess: async () => {
      setModalMode(null);
      await queryClient.invalidateQueries({ queryKey: ['roles'] });
      await showSuccessToast('บันทึกข้อมูลบทบาทเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('บันทึกไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const savePermsMutation = useMutation({
    mutationFn: async () => {
      if (!permModalRole) return;
      return apiFetch(`/roles/${permModalRole.id}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissionCodes: draftPerms, version: permModalRole.version }),
      });
    },
    onSuccess: async () => {
      setPermModalRole(null);
      await queryClient.invalidateQueries({ queryKey: ['roles'] });
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      await showSuccessToast('บันทึก Permission Matrix เรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('บันทึกสิทธิ์ไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (row: RoleRow) =>
      apiFetch(`/roles/${row.id}/deactivate`, {
        method: 'PATCH',
        body: JSON.stringify({ version: row.version }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['roles'] });
      await showSuccessToast('ปรับปรุงสถานะบทบาทเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('ดำเนินการไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const groupedPermissions = useMemo(() => {
    const map = new Map<string, PermissionItem[]>();
    for (const p of permissionsQuery.data ?? []) {
      const list = map.get(p.module) ?? [];
      list.push(p);
      map.set(p.module, list);
    }
    return Array.from(map.entries());
  }, [permissionsQuery.data]);

  const columns = useMemo<ColumnDef<RoleRow>[]>(
    () => [
      { accessorKey: 'code', header: 'รหัสบทบาท', cell: ({ row }) => <span className="font-mono font-semibold">{row.original.code}</span> },
      { accessorKey: 'nameTh', header: 'ชื่อบทบาท' },
      { accessorKey: 'dataScope', header: 'ขอบเขตข้อมูล (Data Scope)' },
      { accessorKey: 'permissionCodes', header: 'จำนวนสิทธิ์', cell: ({ row }) => `${row.original.permissionCodes.length} สิทธิ์` },
      { accessorKey: 'userCount', header: 'ผู้ใช้งาน' },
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
            {hasPermission('role.permissions.update') && (
              <button
                type="button"
                aria-label={`กำหนดสิทธิ์ ${row.original.code}`}
                onClick={() => openPermMatrix(row.original)}
                className="inline-flex items-center gap-1 rounded bg-sky-50 px-2 py-1 text-xs font-medium text-[#0369A1] hover:bg-sky-100"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>สิทธิ์</span>
              </button>
            )}
            {hasPermission('role.update') && (
              <button type="button" aria-label={`แก้ไข ${row.original.code}`} onClick={() => openEdit(row.original)} className="rounded p-1.5 text-[#0369A1] hover:bg-sky-50">
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {hasPermission('role.deactivate') && !row.original.isSystem && (
              <button
                type="button"
                aria-label={`ปิด/เปิด ${row.original.code}`}
                onClick={async () => {
                  const ok = await confirmAction({
                    title: row.original.isActive ? 'ยืนยันปิดใช้งานบทบาท?' : 'ยืนยันเปิดใช้งานบทบาท?',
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
        title="จัดการผู้ใช้งานและสิทธิ์ (Role & Permission Manager)"
        subtitle="กำหนดบทบาท ขอบเขตข้อมูล (Data Scope) และสิทธิ์ระดับ Module / Page / Action"
        breadcrumbs={[{ label: 'บริหารองค์กร', href: '/dashboard' }, { label: 'ผู้ใช้งานและสิทธิ์' }]}
        actions={
          hasPermission('role.create') && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#075985]"
            >
              <Plus className="h-4 w-4" />
              <span>เพิ่มบทบาท</span>
            </button>
          )
        }
      />

      <DataTable
        columns={columns}
        data={rolesQuery.data?.items ?? []}
        meta={rolesQuery.data?.meta}
        isLoading={rolesQuery.isLoading}
        isError={rolesQuery.isError}
        onRetry={() => rolesQuery.refetch()}
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="ค้นหารหัสบทบาท, ชื่อบทบาท..."
        page={page}
        onPageChange={setPage}
        sortOrder={sortOrder}
        onToggleSort={() => setSortOrder((s) => (s === 'desc' ? 'asc' : 'desc'))}
      />

      {/* Create/Edit Role Modal */}
      {modalMode && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-700">
              <h2 className="text-base font-bold">{modalMode === 'create' ? 'สร้างบทบาทใหม่' : 'แก้ไขบทบาท'}</h2>
              <button type="button" onClick={() => setModalMode(null)} aria-label="Close"><X className="h-5 w-5 text-slate-500" /></button>
            </div>
            <form onSubmit={form.handleSubmit((v) => saveRoleMutation.mutate(v))} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">รหัสบทบาท (UPPERCASE_CODE) *</label>
                <input disabled={modalMode === 'edit'} {...form.register('code')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-800" />
                {form.formState.errors.code && <p className="text-xs text-[#B91C1C]">{form.formState.errors.code.message}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อบทบาท (ภาษาไทย) *</label>
                <input {...form.register('nameTh')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อบทบาท (EN) *</label>
                <input {...form.register('nameEn')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ขอบเขตข้อมูล (Data Scope) *</label>
                <select {...form.register('dataScope')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                  <option value="ALL_COMPANIES">ALL_COMPANIES (ทุกบริษัท)</option>
                  <option value="COMPANY">COMPANY (ทั้งบริษัท)</option>
                  <option value="ASSIGNED_BRANCHES">ASSIGNED_BRANCHES (เฉพาะสาขาที่กำหนด)</option>
                  <option value="OWN_ONLY">OWN_ONLY (เฉพาะรายการตนเอง)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">คำอธิบาย</label>
                <textarea rows={2} {...form.register('description')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                <button type="button" onClick={() => setModalMode(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium">ยกเลิก</button>
                <button type="submit" disabled={saveRoleMutation.isPending} className="rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white">บันทึก</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Permission Matrix Modal */}
      {permModalRole && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl bg-white shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-700">
              <div>
                <h2 className="text-base font-bold">Permission Matrix — {permModalRole.code}</h2>
                <p className="text-xs text-slate-500">{permModalRole.nameTh} (Data Scope: {permModalRole.dataScope})</p>
              </div>
              <button type="button" onClick={() => setPermModalRole(null)} aria-label="Close"><X className="h-5 w-5 text-slate-500" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {groupedPermissions.map(([moduleName, perms]) => (
                <div key={moduleName} className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                  <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#0369A1]">{moduleName}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {perms.map((perm) => {
                      const checked = draftPerms.includes(perm.code);
                      return (
                        <label key={perm.code} className="flex items-center gap-2 rounded border border-slate-100 p-2 text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setDraftPerms((prev) => Array.from(new Set([...prev, perm.code])));
                              } else {
                                setDraftPerms((prev) => prev.filter((c) => c !== perm.code));
                              }
                            }}
                          />
                          <span className="font-mono text-[11px]">{perm.code}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4 dark:border-slate-700">
              <span className="text-xs text-slate-500">เลือกแล้ว {draftPerms.length} สิทธิ์</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPermModalRole(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium">ยกเลิก</button>
                <button
                  type="button"
                  disabled={savePermsMutation.isPending}
                  onClick={() => savePermsMutation.mutate()}
                  className="rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white"
                >
                  {savePermsMutation.isPending ? 'กำลังบันทึก...' : 'บันทึกสิทธิ์'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {auditTarget && (
        <AuditHistoryModal
          entityType="Role"
          entityId={auditTarget.id}
          title={`${auditTarget.code} — ${auditTarget.nameTh}`}
          onClose={() => setAuditTarget(null)}
        />
      )}
    </AppShell>
  );
}
