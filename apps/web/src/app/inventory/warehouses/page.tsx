'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { History, Pencil, Plus, Power, X } from 'lucide-react';
import type { PaginatedResponse, WarehouseType } from '@smartwater/types';
import { createWarehouseSchema } from '@smartwater/validation';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { DataTable } from '@/components/crud/DataTable';
import { AuditHistoryModal } from '@/components/crud/AuditHistoryModal';
import { confirmAction, showErrorDialog, showSuccessToast } from '@/components/crud/confirmAction';
import { apiFetch, ApiError } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface WarehouseRow {
  id: string;
  branchId: string;
  code: string;
  nameTh: string;
  nameEn: string;
  warehouseType: WarehouseType;
  isActive: boolean;
  version: number;
  branch?: { id: string; code: string; nameTh: string };
}

export default function WarehousesPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAppContext();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = useState<WarehouseRow | null>(null);
  const [auditTarget, setAuditTarget] = useState<WarehouseRow | null>(null);

  const listQuery = useQuery({
    queryKey: ['warehouses', page, search, typeFilter],
    queryFn: () =>
      apiFetch<PaginatedResponse<WarehouseRow>>(
        `/warehouses?page=${page}&limit=10&search=${encodeURIComponent(search)}&warehouseType=${encodeURIComponent(typeFilter)}`,
      ),
  });

  const branchesQuery = useQuery({
    queryKey: ['branches', 'dropdown'],
    queryFn: () => apiFetch<PaginatedResponse<{ id: string; code: string; nameTh: string }>>('/branches?limit=100&isActive=true'),
  });

  const form = useForm<{ branchId: string; code: string; nameTh: string; nameEn: string; warehouseType: WarehouseType }>({
    resolver: zodResolver(createWarehouseSchema),
    defaultValues: { branchId: '', code: '', nameTh: '', nameEn: '', warehouseType: 'FINISHED_GOODS' },
  });

  const saveMutation = useMutation({
    mutationFn: (v: Record<string, unknown>) => {
      if (modalMode === 'edit' && selected) {
        return apiFetch(`/warehouses/${selected.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...v, version: selected.version }),
        });
      }
      return apiFetch('/warehouses', { method: 'POST', body: JSON.stringify(v) });
    },
    onSuccess: async () => {
      setModalMode(null);
      await queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      await showSuccessToast('บันทึกข้อมูลคลังสินค้าเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('บันทึกไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (row: WarehouseRow) =>
      apiFetch(`/warehouses/${row.id}/deactivate`, { method: 'PATCH', body: JSON.stringify({ version: row.version }) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      await showSuccessToast('ปรับปรุงสถานะคลังสินค้าแล้ว');
    },
  });

  const columns = useMemo<ColumnDef<WarehouseRow>[]>(
    () => [
      { accessorKey: 'code', header: 'รหัสคลัง', cell: ({ row }) => <span className="font-mono font-semibold">{row.original.code}</span> },
      { accessorKey: 'nameTh', header: 'ชื่อคลังสินค้า' },
      { accessorKey: 'warehouseType', header: 'ประเภทคลัง' },
      { accessorKey: 'branch', header: 'สาขา', cell: ({ row }) => row.original.branch?.code ?? '-' },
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
            {hasPermission('warehouse.update') && (
              <button
                type="button"
                aria-label={`แก้ไข ${row.original.code}`}
                onClick={() => {
                  setSelected(row.original);
                  form.reset({
                    branchId: row.original.branchId,
                    code: row.original.code,
                    nameTh: row.original.nameTh,
                    nameEn: row.original.nameEn,
                    warehouseType: row.original.warehouseType,
                  });
                  setModalMode('edit');
                }}
                className="rounded p-1.5 text-[#0369A1] hover:bg-sky-50"
              >
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {hasPermission('warehouse.deactivate') && (
              <button
                type="button"
                aria-label={`ปิด/เปิด ${row.original.code}`}
                onClick={async () => {
                  const ok = await confirmAction({ title: 'เปลี่ยนสถานะคลังสินค้า?', text: row.original.nameTh, isDanger: row.original.isActive });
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
        title="จัดการคลังสินค้า (Warehouse Master)"
        subtitle="กำหนดคลังวัตถุดิบ บรรจุภัณฑ์ สินค้าสำเร็จรูป อะไหล่ และคลังถังหมุนเวียน"
        breadcrumbs={[{ label: 'คลังสินค้าและจัดซื้อ', href: '/dashboard' }, { label: 'คลังสินค้า' }]}
        actions={
          hasPermission('warehouse.create') && (
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                form.reset({
                  branchId: branchesQuery.data?.items[0]?.id ?? '',
                  code: '',
                  nameTh: '',
                  nameEn: '',
                  warehouseType: 'FINISHED_GOODS',
                });
                setModalMode('create');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              <span>เพิ่มคลังสินค้า</span>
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
        searchPlaceholder="ค้นหารหัสคลัง, ชื่อคลัง..."
        page={page}
        onPageChange={setPage}
        sortOrder="desc"
        onToggleSort={() => undefined}
        filterSlot={
          <select
            aria-label="กรองประเภทคลัง"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">ทุกประเภทคลัง</option>
            <option value="FINISHED_GOODS">สินค้าสำเร็จรูป</option>
            <option value="RAW_MATERIAL">วัตถุดิบ</option>
            <option value="PACKAGING">บรรจุภัณฑ์</option>
            <option value="RETURNABLE_CONTAINER">ถังหมุนเวียน</option>
            <option value="SPARE_PARTS">อะไหล่</option>
            <option value="VEHICLE">สต็อกบนรถ</option>
          </select>
        }
      />

      {modalMode && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold">{modalMode === 'create' ? 'เพิ่มคลังสินค้าใหม่' : 'แก้ไขคลังสินค้า'}</h2>
              <button type="button" onClick={() => setModalMode(null)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">สาขา *</label>
                <select {...form.register('branchId')} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800">
                  {branchesQuery.data?.items.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.nameTh}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">รหัสคลัง *</label>
                  <input {...form.register('code')} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">ประเภทคลัง *</label>
                  <select {...form.register('warehouseType')} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800">
                    <option value="FINISHED_GOODS">สินค้าสำเร็จรูป</option>
                    <option value="RAW_MATERIAL">วัตถุดิบ</option>
                    <option value="PACKAGING">บรรจุภัณฑ์</option>
                    <option value="RETURNABLE_CONTAINER">ถังหมุนเวียน</option>
                    <option value="SPARE_PARTS">อะไหล่</option>
                    <option value="VEHICLE">สต็อกบนรถ</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อคลัง (ไทย) *</label>
                <input {...form.register('nameTh')} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อคลัง (EN) *</label>
                <input {...form.register('nameEn')} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setModalMode(null)} className="rounded-lg border px-4 py-2 text-xs">ปิด</button>
                <button type="submit" disabled={saveMutation.isPending} className="rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white">บันทึก</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {auditTarget && (
        <AuditHistoryModal entityType="Warehouse" entityId={auditTarget.id} title={auditTarget.nameTh} onClose={() => setAuditTarget(null)} />
      )}
    </AppShell>
  );
}
