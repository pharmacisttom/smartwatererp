'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { History, Pencil, Plus, Power, X } from 'lucide-react';
import type { PaginatedResponse, SupplierType } from '@smartwater/types';
import { createSupplierSchema } from '@smartwater/validation';
import { buildCsvContent } from '@smartwater/utils';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { DataTable } from '@/components/crud/DataTable';
import { AuditHistoryModal } from '@/components/crud/AuditHistoryModal';
import { confirmAction, showErrorDialog, showSuccessToast } from '@/components/crud/confirmAction';
import { apiFetch, ApiError } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface SupplierRow {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string | null;
  supplierType: SupplierType;
  taxId: string | null;
  phone: string;
  email: string | null;
  address: string;
  paymentTermDays: number;
  isActive: boolean;
  version: number;
}

export default function SuppliersPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAppContext();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = useState<SupplierRow | null>(null);
  const [auditTarget, setAuditTarget] = useState<SupplierRow | null>(null);

  const listQuery = useQuery({
    queryKey: ['suppliers', page, search, typeFilter],
    queryFn: () =>
      apiFetch<PaginatedResponse<SupplierRow>>(
        `/suppliers?page=${page}&limit=10&search=${encodeURIComponent(search)}&supplierType=${encodeURIComponent(typeFilter)}`,
      ),
  });

  const form = useForm<{
    code: string;
    nameTh: string;
    nameEn?: string;
    supplierType: SupplierType;
    taxId?: string;
    phone: string;
    email?: string;
    address: string;
    paymentTermDays: number;
  }>({
    resolver: zodResolver(createSupplierSchema),
    defaultValues: {
      code: '',
      nameTh: '',
      nameEn: '',
      supplierType: 'PACKAGING',
      taxId: '',
      phone: '',
      email: '',
      address: '',
      paymentTermDays: 30,
    },
  });

  const saveMutation = useMutation({
    mutationFn: (v: Record<string, unknown>) => {
      if (modalMode === 'edit' && selected) {
        return apiFetch(`/suppliers/${selected.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...v, version: selected.version }),
        });
      }
      return apiFetch('/suppliers', { method: 'POST', body: JSON.stringify(v) });
    },
    onSuccess: async () => {
      setModalMode(null);
      await queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      await showSuccessToast('บันทึกข้อมูลผู้จำหน่ายเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('บันทึกไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (row: SupplierRow) =>
      apiFetch(`/suppliers/${row.id}/deactivate`, { method: 'PATCH', body: JSON.stringify({ version: row.version }) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      await showSuccessToast('ปรับปรุงสถานะผู้จำหน่ายแล้ว');
    },
  });

  const handleExport = () => {
    const rows = (listQuery.data?.items ?? []).map((s) => [s.code, s.nameTh, s.supplierType, s.phone, s.paymentTermDays]);
    const csv = buildCsvContent(['รหัส', 'ชื่อผู้จำหน่าย', 'ประเภท', 'โทร', 'เครดิต (วัน)'], rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smartwater-suppliers.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns = useMemo<ColumnDef<SupplierRow>[]>(
    () => [
      { accessorKey: 'code', header: 'รหัสผู้จำหน่าย', cell: ({ row }) => <span className="font-mono font-semibold">{row.original.code}</span> },
      { accessorKey: 'nameTh', header: 'ชื่อผู้จำหน่าย' },
      { accessorKey: 'supplierType', header: 'ประเภท' },
      { accessorKey: 'phone', header: 'โทรศัพท์' },
      { accessorKey: 'paymentTermDays', header: 'เครดิต (วัน)' },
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
            {hasPermission('supplier.update') && (
              <button
                type="button"
                aria-label={`แก้ไข ${row.original.code}`}
                onClick={() => {
                  setSelected(row.original);
                  form.reset({
                    code: row.original.code,
                    nameTh: row.original.nameTh,
                    nameEn: row.original.nameEn ?? '',
                    supplierType: row.original.supplierType,
                    taxId: row.original.taxId ?? '',
                    phone: row.original.phone,
                    email: row.original.email ?? '',
                    address: row.original.address,
                    paymentTermDays: row.original.paymentTermDays,
                  });
                  setModalMode('edit');
                }}
                className="rounded p-1.5 text-[#0369A1] hover:bg-sky-50"
              >
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {hasPermission('supplier.deactivate') && (
              <button
                type="button"
                aria-label={`ปิด/เปิด ${row.original.code}`}
                onClick={async () => {
                  const ok = await confirmAction({ title: 'เปลี่ยนสถานะผู้จำหน่าย?', text: row.original.nameTh, isDanger: row.original.isActive });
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
        title="ข้อมูลผู้จำหน่าย (Supplier Master)"
        subtitle="จัดการผู้ขายวัตถุดิบ ขวด PET พรีฟอร์ม ฝา ฉลาก และอะไหล่"
        breadcrumbs={[{ label: 'คลังสินค้าและจัดซื้อ', href: '/dashboard' }, { label: 'ผู้จำหน่าย' }]}
        actions={
          hasPermission('supplier.create') && (
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                form.reset({ code: '', nameTh: '', nameEn: '', supplierType: 'PACKAGING', taxId: '', phone: '', email: '', address: '', paymentTermDays: 30 });
                setModalMode('create');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              <span>เพิ่มผู้จำหน่าย</span>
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
        searchPlaceholder="ค้นหารหัส, ชื่อผู้จำหน่าย..."
        page={page}
        onPageChange={setPage}
        sortOrder="desc"
        onToggleSort={() => undefined}
        canExport={hasPermission('supplier.read')}
        onExportCsv={handleExport}
        filterSlot={
          <select
            aria-label="กรองประเภทผู้จำหน่าย"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">ทุกประเภท</option>
            <option value="RAW_MATERIAL">วัตถุดิบ</option>
            <option value="PACKAGING">บรรจุภัณฑ์</option>
            <option value="EQUIPMENT">เครื่องจักร/อะไหล่</option>
            <option value="SERVICE">บริการ</option>
            <option value="GENERAL">ทั่วไป</option>
          </select>
        }
      />

      {modalMode && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold">{modalMode === 'create' ? 'เพิ่มผู้จำหน่ายใหม่' : 'แก้ไขข้อมูลผู้จำหน่าย'}</h2>
              <button type="button" onClick={() => setModalMode(null)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">รหัสผู้จำหน่าย *</label>
                  <input {...form.register('code')} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">ประเภท *</label>
                  <select {...form.register('supplierType')} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800">
                    <option value="PACKAGING">บรรจุภัณฑ์</option>
                    <option value="RAW_MATERIAL">วัตถุดิบ</option>
                    <option value="EQUIPMENT">เครื่องจักร</option>
                    <option value="SERVICE">บริการ</option>
                    <option value="GENERAL">ทั่วไป</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อผู้จำหน่าย (ไทย) *</label>
                <input {...form.register('nameTh')} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">โทรศัพท์ *</label>
                  <input {...form.register('phone')} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">เครดิตเทอม (วัน)</label>
                  <input type="number" {...form.register('paymentTermDays')} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ที่อยู่ *</label>
                <textarea rows={2} {...form.register('address')} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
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
        <AuditHistoryModal entityType="Supplier" entityId={auditTarget.id} title={auditTarget.nameTh} onClose={() => setAuditTarget(null)} />
      )}
    </AppShell>
  );
}
