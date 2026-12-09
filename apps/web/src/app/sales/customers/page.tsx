'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Eye, History, Pencil, Plus, Power, X } from 'lucide-react';
import type { CustomerType, PaginatedResponse } from '@smartwater/types';
import { createCustomerSchema } from '@smartwater/validation';
import { buildCsvContent, formatTHB } from '@smartwater/utils';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { DataTable } from '@/components/crud/DataTable';
import { AuditHistoryModal } from '@/components/crud/AuditHistoryModal';
import { confirmAction, showErrorDialog, showSuccessToast } from '@/components/crud/confirmAction';
import { apiFetch, ApiError } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface CustomerRow {
  id: string;
  branchId: string;
  code: string;
  nameTh: string;
  nameEn: string | null;
  customerType: CustomerType;
  taxId: string | null;
  phone: string;
  email: string | null;
  billingAddress: string;
  province: string | null;
  creditLimit: string;
  paymentTermDays: number;
  isActive: boolean;
  version: number;
  branch?: { id: string; code: string; nameTh: string };
}

type CustomerFormValues = {
  branchId: string;
  code: string;
  nameTh: string;
  nameEn?: string;
  customerType: CustomerType;
  taxId?: string;
  phone: string;
  email?: string;
  billingAddress: string;
  province?: string;
  creditLimit: string;
  paymentTermDays: number;
};

export default function CustomersPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAppContext();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [customerTypeFilter, setCustomerTypeFilter] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view' | null>(null);
  const [selected, setSelected] = useState<CustomerRow | null>(null);
  const [auditTarget, setAuditTarget] = useState<CustomerRow | null>(null);

  const listQuery = useQuery({
    queryKey: ['customers', page, search, customerTypeFilter, sortOrder],
    queryFn: () =>
      apiFetch<PaginatedResponse<CustomerRow>>(
        `/customers?page=${page}&limit=10&search=${encodeURIComponent(search)}&customerType=${encodeURIComponent(customerTypeFilter)}&sortOrder=${sortOrder}`,
      ),
  });

  const branchesQuery = useQuery({
    queryKey: ['branches', 'dropdown'],
    queryFn: () =>
      apiFetch<PaginatedResponse<{ id: string; code: string; nameTh: string }>>('/branches?limit=100&isActive=true'),
  });

  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(createCustomerSchema),
    defaultValues: {
      branchId: '',
      code: '',
      nameTh: '',
      nameEn: '',
      customerType: 'CORPORATE',
      taxId: '',
      phone: '',
      email: '',
      billingAddress: '',
      province: '',
      creditLimit: '0.00',
      paymentTermDays: 0,
    },
  });

  const openCreate = () => {
    setSelected(null);
    form.reset({
      branchId: branchesQuery.data?.items[0]?.id ?? '',
      code: '',
      nameTh: '',
      nameEn: '',
      customerType: 'CORPORATE',
      taxId: '',
      phone: '',
      email: '',
      billingAddress: '',
      province: '',
      creditLimit: '0.00',
      paymentTermDays: 30,
    });
    setModalMode('create');
  };

  const openEditOrView = (row: CustomerRow, mode: 'edit' | 'view') => {
    setSelected(row);
    form.reset({
      branchId: row.branchId,
      code: row.code,
      nameTh: row.nameTh,
      nameEn: row.nameEn ?? '',
      customerType: row.customerType,
      taxId: row.taxId ?? '',
      phone: row.phone,
      email: row.email ?? '',
      billingAddress: row.billingAddress,
      province: row.province ?? '',
      creditLimit: row.creditLimit,
      paymentTermDays: row.paymentTermDays,
    });
    setModalMode(mode);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: CustomerFormValues) => {
      if (modalMode === 'edit' && selected) {
        return apiFetch(`/customers/${selected.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...values, version: selected.version }),
        });
      }
      return apiFetch('/customers', { method: 'POST', body: JSON.stringify(values) });
    },
    onSuccess: async () => {
      setModalMode(null);
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await showSuccessToast('บันทึกข้อมูลลูกค้าเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('บันทึกไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (row: CustomerRow) =>
      apiFetch(`/customers/${row.id}/deactivate`, {
        method: 'PATCH',
        body: JSON.stringify({ version: row.version }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      await showSuccessToast('ปรับปรุงสถานะลูกค้าเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('ดำเนินการไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const handleExport = () => {
    const rows = (listQuery.data?.items ?? []).map((c) => [
      c.code,
      c.nameTh,
      c.customerType,
      c.branch?.code ?? '',
      c.phone,
      c.creditLimit,
      c.paymentTermDays,
    ]);
    const csv = buildCsvContent(['รหัส', 'ชื่อลูกค้า', 'ประเภท', 'สาขา', 'โทรศัพท์', 'วงเงินเครดิต', 'เครดิต (วัน)'], rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smartwater-customers.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns = useMemo<ColumnDef<CustomerRow>[]>(
    () => [
      { accessorKey: 'code', header: 'รหัสลูกค้า', cell: ({ row }) => <span className="font-mono font-semibold">{row.original.code}</span> },
      { accessorKey: 'nameTh', header: 'ชื่อลูกค้า' },
      { accessorKey: 'customerType', header: 'ประเภท' },
      { accessorKey: 'branch', header: 'สาขาดูแล', cell: ({ row }) => row.original.branch?.code ?? '-' },
      { accessorKey: 'phone', header: 'โทรศัพท์' },
      { accessorKey: 'creditLimit', header: 'วงเงินเครดิต', cell: ({ row }) => formatTHB(row.original.creditLimit) },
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
            <button type="button" aria-label={`ดู ${row.original.code}`} onClick={() => openEditOrView(row.original, 'view')} className="rounded p-1.5 text-slate-600 hover:bg-slate-100">
              <Eye className="h-4 w-4" />
            </button>
            {hasPermission('customer.update') && (
              <button type="button" aria-label={`แก้ไข ${row.original.code}`} onClick={() => openEditOrView(row.original, 'edit')} className="rounded p-1.5 text-[#0369A1] hover:bg-sky-50">
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {hasPermission('customer.deactivate') && (
              <button
                type="button"
                aria-label={`ปิด/เปิด ${row.original.code}`}
                onClick={async () => {
                  const ok = await confirmAction({
                    title: row.original.isActive ? 'ยืนยันปิดใช้งานลูกค้า?' : 'ยืนยันเปิดใช้งานลูกค้า?',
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
        title="ข้อมูลลูกค้า (Customers)"
        subtitle="จัดการฐานข้อมูลลูกค้าแยกตามสาขาที่รับผิดชอบและวงเงินเครดิต"
        breadcrumbs={[{ label: 'การขายและลูกค้า', href: '/dashboard' }, { label: 'ลูกค้า' }]}
        actions={
          hasPermission('customer.create') && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#075985]"
            >
              <Plus className="h-4 w-4" />
              <span>เพิ่มลูกค้า</span>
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
        searchPlaceholder="ค้นหารหัส, ชื่อลูกค้า, เบอร์โทร..."
        page={page}
        onPageChange={setPage}
        sortOrder={sortOrder}
        onToggleSort={() => setSortOrder((s) => (s === 'desc' ? 'asc' : 'desc'))}
        canExport={hasPermission('customer.export')}
        onExportCsv={handleExport}
        filterSlot={
          <select
            aria-label="กรองประเภทลูกค้า"
            value={customerTypeFilter}
            onChange={(e) => {
              setCustomerTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">ทุกประเภทลูกค้า</option>
            <option value="CORPORATE">นิติบุคคล (CORPORATE)</option>
            <option value="DISTRIBUTOR">ตัวแทนจำหน่าย (DISTRIBUTOR)</option>
            <option value="OEM">ลูกค้า OEM</option>
            <option value="INDIVIDUAL">บุคคลธรรมดา (INDIVIDUAL)</option>
          </select>
        }
      />

      {modalMode && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-700">
              <h2 className="text-base font-bold">
                {modalMode === 'create' ? 'เพิ่มลูกค้าใหม่' : modalMode === 'edit' ? 'แก้ไขข้อมูลลูกค้า' : 'รายละเอียดลูกค้า'}
              </h2>
              <button type="button" onClick={() => setModalMode(null)} aria-label="Close">
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">สาขาที่ดูแล *</label>
                  <select disabled={modalMode === 'view'} {...form.register('branchId')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                    {branchesQuery.data?.items.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.nameTh}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">รหัสลูกค้า *</label>
                  <input disabled={modalMode === 'view'} {...form.register('code')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                  {form.formState.errors.code && <p className="text-xs text-[#B91C1C]">{form.formState.errors.code.message}</p>}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">ชื่อลูกค้า (ภาษาไทย) *</label>
                  <input disabled={modalMode === 'view'} {...form.register('nameTh')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                  {form.formState.errors.nameTh && <p className="text-xs text-[#B91C1C]">{form.formState.errors.nameTh.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">ประเภทลูกค้า *</label>
                  <select disabled={modalMode === 'view'} {...form.register('customerType')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                    <option value="CORPORATE">นิติบุคคล (CORPORATE)</option>
                    <option value="DISTRIBUTOR">ตัวแทนจำหน่าย (DISTRIBUTOR)</option>
                    <option value="OEM">ลูกค้า OEM</option>
                    <option value="INDIVIDUAL">บุคคลธรรมดา (INDIVIDUAL)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">โทรศัพท์ *</label>
                  <input disabled={modalMode === 'view'} {...form.register('phone')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                  {form.formState.errors.phone && <p className="text-xs text-[#B91C1C]">{form.formState.errors.phone.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">เลขผู้เสียภาษี (13 หลัก)</label>
                  <input disabled={modalMode === 'view'} {...form.register('taxId')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">จังหวัด</label>
                  <input disabled={modalMode === 'view'} {...form.register('province')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">วงเงินเครดิต (THB)</label>
                  <input disabled={modalMode === 'view'} {...form.register('creditLimit')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">เครดิตเทอม (วัน)</label>
                  <input type="number" disabled={modalMode === 'view'} {...form.register('paymentTermDays')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ที่อยู่ออกใบกำกับภาษี *</label>
                <textarea rows={2} disabled={modalMode === 'view'} {...form.register('billingAddress')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                {form.formState.errors.billingAddress && <p className="text-xs text-[#B91C1C]">{form.formState.errors.billingAddress.message}</p>}
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                <button type="button" onClick={() => setModalMode(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium">ปิด</button>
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
          entityType="Customer"
          entityId={auditTarget.id}
          title={`${auditTarget.code} — ${auditTarget.nameTh}`}
          onClose={() => setAuditTarget(null)}
        />
      )}
    </AppShell>
  );
}
