'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Power, X } from 'lucide-react';
import { createUnitConversionSchema, createUomSchema } from '@smartwater/validation';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { DataTable } from '@/components/crud/DataTable';
import { showErrorDialog, showSuccessToast } from '@/components/crud/confirmAction';
import { apiFetch, ApiError } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface UomRow {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string;
  isActive: boolean;
}

interface ConversionRow {
  id: string;
  factor: string;
  isActive: boolean;
  fromUnit: { id: string; code: string; nameTh: string };
  toUnit: { id: string; code: string; nameTh: string };
}

export default function UnitsPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAppContext();
  const [search, setSearch] = useState('');
  const [showUomModal, setShowUomModal] = useState(false);
  const [showConvModal, setShowConvModal] = useState(false);

  const unitsQuery = useQuery({
    queryKey: ['units'],
    queryFn: () => apiFetch<UomRow[]>('/units?includeInactive=true'),
  });

  const conversionsQuery = useQuery({
    queryKey: ['unit-conversions'],
    queryFn: () => apiFetch<ConversionRow[]>('/unit-conversions'),
  });

  const uomForm = useForm<{ code: string; nameTh: string; nameEn: string }>({
    resolver: zodResolver(createUomSchema),
    defaultValues: { code: '', nameTh: '', nameEn: '' },
  });

  const convForm = useForm<{ fromUnitId: string; toUnitId: string; factor: string }>({
    resolver: zodResolver(createUnitConversionSchema),
    defaultValues: { fromUnitId: '', toUnitId: '', factor: '12' },
  });

  const createUomMutation = useMutation({
    mutationFn: (v: { code: string; nameTh: string; nameEn: string }) =>
      apiFetch('/units', { method: 'POST', body: JSON.stringify(v) }),
    onSuccess: async () => {
      setShowUomModal(false);
      await queryClient.invalidateQueries({ queryKey: ['units'] });
      await showSuccessToast('เพิ่มหน่วยนับเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('เพิ่มไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const createConvMutation = useMutation({
    mutationFn: (v: { fromUnitId: string; toUnitId: string; factor: string }) =>
      apiFetch('/unit-conversions', { method: 'POST', body: JSON.stringify(v) }),
    onSuccess: async () => {
      setShowConvModal(false);
      await queryClient.invalidateQueries({ queryKey: ['unit-conversions'] });
      await showSuccessToast('เพิ่มอัตราแปลงหน่วยเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('เพิ่มไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const toggleConvMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/unit-conversions/${id}/deactivate`, { method: 'PATCH', body: JSON.stringify({}) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['unit-conversions'] });
      await showSuccessToast('ปรับปรุงสถานะอัตราแปลงหน่วยแล้ว');
    },
  });

  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (unitsQuery.data ?? []).filter(
      (u) => !q || u.code.toLowerCase().includes(q) || u.nameTh.toLowerCase().includes(q),
    );
  }, [unitsQuery.data, search]);

  const uomCols = useMemo<ColumnDef<UomRow>[]>(
    () => [
      { accessorKey: 'code', header: 'รหัสหน่วย', cell: ({ row }) => <span className="font-mono font-semibold">{row.original.code}</span> },
      { accessorKey: 'nameTh', header: 'ชื่อหน่วย (ไทย)' },
      { accessorKey: 'nameEn', header: 'ชื่อหน่วย (EN)' },
      {
        accessorKey: 'isActive',
        header: 'สถานะ',
        cell: ({ row }) => (
          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${row.original.isActive ? 'bg-green-100 text-[#15803D]' : 'bg-slate-200 text-slate-600'}`}>
            {row.original.isActive ? 'ใช้งาน' : 'ปิดใช้งาน'}
          </span>
        ),
      },
    ],
    [],
  );

  const convCols = useMemo<ColumnDef<ConversionRow>[]>(
    () => [
      { id: 'from', header: 'จากหน่วย (From)', cell: ({ row }) => `${row.original.fromUnit.code} (${row.original.fromUnit.nameTh})` },
      { id: 'to', header: 'ไปยังหน่วยหลัก (To)', cell: ({ row }) => `${row.original.toUnit.code} (${row.original.toUnit.nameTh})` },
      { accessorKey: 'factor', header: 'ตัวคูณ (Factor)', cell: ({ row }) => <span className="font-mono font-semibold">{row.original.factor}</span> },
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
        cell: ({ row }) =>
          hasPermission('uom.manage') ? (
            <button
              type="button"
              onClick={() => toggleConvMutation.mutate(row.original.id)}
              className="rounded p-1.5 text-[#B45309] hover:bg-amber-50"
              aria-label="Toggle conversion status"
            >
              <Power className="h-4 w-4" />
            </button>
          ) : null,
      },
    ],
    [hasPermission],
  );

  return (
    <AppShell>
      <PageHeader
        title="หน่วยนับและการแปลงหน่วย (UOM & Conversions)"
        subtitle="กำหนดหน่วยขวด แพ็ก ลัง ถัง 20 ลิตร และพาเลท พร้อมอัตราแปลงสำหรับรับ-เบิกสต็อก"
        breadcrumbs={[{ label: 'บริหารองค์กร', href: '/dashboard' }, { label: 'หน่วยนับ' }]}
        actions={
          hasPermission('uom.manage') && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  uomForm.reset({ code: '', nameTh: '', nameEn: '' });
                  setShowUomModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0369A1] px-3 py-2 text-xs font-semibold text-[#0369A1]"
              >
                <Plus className="h-4 w-4" />
                <span>เพิ่มหน่วยนับ</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  convForm.reset({
                    fromUnitId: unitsQuery.data?.[0]?.id ?? '',
                    toUnitId: unitsQuery.data?.[1]?.id ?? '',
                    factor: '12',
                  });
                  setShowConvModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0369A1] px-3 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                <span>เพิ่มอัตราแปลงหน่วย</span>
              </button>
            </div>
          )
        }
      />

      <div className="space-y-6">
        <div>
          <h2 className="mb-2 text-sm font-bold">รายการหน่วยนับ (Units of Measure)</h2>
          <DataTable
            columns={uomCols}
            data={filteredUnits}
            isLoading={unitsQuery.isLoading}
            isError={unitsQuery.isError}
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="ค้นหารหัสหรือชื่อหน่วย..."
            page={1}
            onPageChange={() => undefined}
            sortOrder="asc"
            onToggleSort={() => undefined}
          />
        </div>

        <div>
          <h2 className="mb-2 text-sm font-bold">ตารางอัตราแปลงหน่วย (Unit Conversions)</h2>
          <DataTable
            columns={convCols}
            data={conversionsQuery.data ?? []}
            isLoading={conversionsQuery.isLoading}
            isError={conversionsQuery.isError}
            search=""
            onSearchChange={() => undefined}
            page={1}
            onPageChange={() => undefined}
            sortOrder="desc"
            onToggleSort={() => undefined}
          />
        </div>
      </div>

      {showUomModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold">เพิ่มหน่วยนับใหม่</h2>
              <button type="button" onClick={() => setShowUomModal(false)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={uomForm.handleSubmit((v) => createUomMutation.mutate(v))} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">รหัสหน่วย (UPPERCASE) *</label>
                <input {...uomForm.register('code')} placeholder="DOZEN" className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อภาษาไทย *</label>
                <input {...uomForm.register('nameTh')} placeholder="โหล" className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ชื่อภาษาอังกฤษ *</label>
                <input {...uomForm.register('nameEn')} placeholder="Dozen" className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setShowUomModal(false)} className="rounded-lg border px-4 py-2 text-xs">ปิด</button>
                <button type="submit" className="rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white">บันทึก</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showConvModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold">เพิ่มอัตราแปลงหน่วย</h2>
              <button type="button" onClick={() => setShowConvModal(false)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={convForm.handleSubmit((v) => createConvMutation.mutate(v))} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">จากหน่วย (From Unit) *</label>
                <select {...convForm.register('fromUnitId')} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800">
                  {unitsQuery.data?.map((u) => <option key={u.id} value={u.id}>{u.code} — {u.nameTh}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ไปยังหน่วย (To Unit) *</label>
                <select {...convForm.register('toUnitId')} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800">
                  {unitsQuery.data?.map((u) => <option key={u.id} value={u.id}>{u.code} — {u.nameTh}</option>)}
                </select>
                {convForm.formState.errors.toUnitId && <p className="text-xs text-[#B91C1C]">{convForm.formState.errors.toUnitId.message}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">อัตราคูณ (Factor) *</label>
                <input {...convForm.register('factor')} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setShowConvModal(false)} className="rounded-lg border px-4 py-2 text-xs">ปิด</button>
                <button type="submit" className="rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white">บันทึก</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
