'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Eye, History, Pencil, Plus, Power, X } from 'lucide-react';
import type { PaginatedResponse, ProductType } from '@smartwater/types';
import { createProductSchema } from '@smartwater/validation';
import { buildCsvContent, formatTHB } from '@smartwater/utils';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { DataTable } from '@/components/crud/DataTable';
import { AuditHistoryModal } from '@/components/crud/AuditHistoryModal';
import { confirmAction, showErrorDialog, showSuccessToast } from '@/components/crud/confirmAction';
import { apiFetch, ApiError } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface ProductRow {
  id: string;
  sku: string;
  barcode: string | null;
  nameTh: string;
  nameEn: string;
  categoryId: string;
  brandId: string;
  baseUnitId: string;
  productType: ProductType;
  volumeMl: number | null;
  standardPrice: string;
  standardCost: string;
  fdaRegNo: string | null;
  isReturnable: boolean;
  shelfLifeDays: number;
  isActive: boolean;
  version: number;
  category?: { id: string; code: string; nameTh: string };
  brand?: { id: string; code: string; nameTh: string };
  baseUnit?: { id: string; code: string; nameTh: string };
}

interface LookupsResponse {
  categories: Array<{ id: string; code: string; nameTh: string }>;
  brands: Array<{ id: string; code: string; nameTh: string }>;
  units: Array<{ id: string; code: string; nameTh: string }>;
}

type ProductFormValues = {
  sku: string;
  barcode?: string;
  nameTh: string;
  nameEn: string;
  categoryId: string;
  brandId: string;
  baseUnitId: string;
  productType: ProductType;
  volumeMl?: number;
  standardPrice: string;
  standardCost: string;
  fdaRegNo?: string;
  isReturnable: boolean;
  shelfLifeDays: number;
};

export default function ProductsPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAppContext();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [productTypeFilter, setProductTypeFilter] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view' | null>(null);
  const [selected, setSelected] = useState<ProductRow | null>(null);
  const [auditTarget, setAuditTarget] = useState<ProductRow | null>(null);

  const listQuery = useQuery({
    queryKey: ['products', page, search, productTypeFilter, sortOrder],
    queryFn: () =>
      apiFetch<PaginatedResponse<ProductRow>>(
        `/products?page=${page}&limit=10&search=${encodeURIComponent(search)}&productType=${encodeURIComponent(productTypeFilter)}&sortOrder=${sortOrder}`,
      ),
  });

  const lookupsQuery = useQuery({
    queryKey: ['products', 'lookups'],
    queryFn: () => apiFetch<LookupsResponse>('/products/lookups'),
  });

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(createProductSchema),
    defaultValues: {
      sku: '',
      barcode: '',
      nameTh: '',
      nameEn: '',
      categoryId: '',
      brandId: '',
      baseUnitId: '',
      productType: 'BOTTLED_WATER',
      volumeMl: 600,
      standardPrice: '7.00',
      standardCost: '3.00',
      fdaRegNo: '',
      isReturnable: false,
      shelfLifeDays: 365,
    },
  });

  const openCreate = () => {
    setSelected(null);
    form.reset({
      sku: '',
      barcode: '',
      nameTh: '',
      nameEn: '',
      categoryId: lookupsQuery.data?.categories[0]?.id ?? '',
      brandId: lookupsQuery.data?.brands[0]?.id ?? '',
      baseUnitId: lookupsQuery.data?.units[0]?.id ?? '',
      productType: 'BOTTLED_WATER',
      volumeMl: 600,
      standardPrice: '7.00',
      standardCost: '3.00',
      fdaRegNo: '',
      isReturnable: false,
      shelfLifeDays: 365,
    });
    setModalMode('create');
  };

  const openEditOrView = (row: ProductRow, mode: 'edit' | 'view') => {
    setSelected(row);
    form.reset({
      sku: row.sku,
      barcode: row.barcode ?? '',
      nameTh: row.nameTh,
      nameEn: row.nameEn,
      categoryId: row.categoryId,
      brandId: row.brandId,
      baseUnitId: row.baseUnitId,
      productType: row.productType,
      volumeMl: row.volumeMl ?? 0,
      standardPrice: row.standardPrice,
      standardCost: row.standardCost,
      fdaRegNo: row.fdaRegNo ?? '',
      isReturnable: row.isReturnable,
      shelfLifeDays: row.shelfLifeDays,
    });
    setModalMode(mode);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: ProductFormValues) => {
      if (modalMode === 'edit' && selected) {
        return apiFetch(`/products/${selected.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...values, version: selected.version }),
        });
      }
      return apiFetch('/products', { method: 'POST', body: JSON.stringify(values) });
    },
    onSuccess: async () => {
      setModalMode(null);
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await showSuccessToast('บันทึกข้อมูลสินค้าเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('บันทึกไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (row: ProductRow) =>
      apiFetch(`/products/${row.id}/deactivate`, {
        method: 'PATCH',
        body: JSON.stringify({ version: row.version }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      await showSuccessToast('ปรับปรุงสถานะสินค้าเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('ดำเนินการไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const handleExport = () => {
    const rows = (listQuery.data?.items ?? []).map((p) => [
      p.sku,
      p.nameTh,
      p.category?.nameTh ?? '',
      p.brand?.nameTh ?? '',
      p.baseUnit?.nameTh ?? '',
      p.standardPrice,
      p.standardCost,
      p.isActive ? 'Active' : 'Inactive',
    ]);
    const csv = buildCsvContent(['SKU', 'ชื่อสินค้า', 'หมวดหมู่', 'แบรนด์', 'หน่วย', 'ราคาขาย', 'ต้นทุน', 'สถานะ'], rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smartwater-products.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns = useMemo<ColumnDef<ProductRow>[]>(
    () => [
      { accessorKey: 'sku', header: 'SKU', cell: ({ row }) => <span className="font-mono font-semibold">{row.original.sku}</span> },
      { accessorKey: 'nameTh', header: 'ชื่อสินค้า' },
      { accessorKey: 'category', header: 'หมวดหมู่', cell: ({ row }) => row.original.category?.nameTh ?? '-' },
      { accessorKey: 'baseUnit', header: 'หน่วยนับ', cell: ({ row }) => row.original.baseUnit?.nameTh ?? '-' },
      { accessorKey: 'standardPrice', header: 'ราคาขาย (THB)', cell: ({ row }) => formatTHB(row.original.standardPrice) },
      { accessorKey: 'standardCost', header: 'ต้นทุนมาตรฐาน', cell: ({ row }) => formatTHB(row.original.standardCost) },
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
            <button type="button" aria-label={`ดู ${row.original.sku}`} onClick={() => openEditOrView(row.original, 'view')} className="rounded p-1.5 text-slate-600 hover:bg-slate-100">
              <Eye className="h-4 w-4" />
            </button>
            {hasPermission('product.update') && (
              <button type="button" aria-label={`แก้ไข ${row.original.sku}`} onClick={() => openEditOrView(row.original, 'edit')} className="rounded p-1.5 text-[#0369A1] hover:bg-sky-50">
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {hasPermission('product.deactivate') && (
              <button
                type="button"
                aria-label={`ปิด/เปิด ${row.original.sku}`}
                onClick={async () => {
                  const ok = await confirmAction({
                    title: row.original.isActive ? 'ยืนยันปิดใช้งานสินค้า?' : 'ยืนยันเปิดใช้งานสินค้า?',
                    text: `${row.original.sku} — ${row.original.nameTh}`,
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
              <button type="button" aria-label={`ประวัติ ${row.original.sku}`} onClick={() => setAuditTarget(row.original)} className="rounded p-1.5 text-slate-600 hover:bg-slate-100">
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
        title="ข้อมูลสินค้าหลัก (Product Master)"
        subtitle="จัดการรายการน้ำดื่มบรรจุขวด ถังหมุนเวียน 20 ลิตร และสินค้า OEM"
        breadcrumbs={[{ label: 'บริหารองค์กร', href: '/dashboard' }, { label: 'ข้อมูลสินค้า' }]}
        actions={
          hasPermission('product.create') && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#075985]"
            >
              <Plus className="h-4 w-4" />
              <span>เพิ่มสินค้า</span>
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
        searchPlaceholder="ค้นหา SKU, Barcode, ชื่อสินค้า..."
        page={page}
        onPageChange={setPage}
        sortOrder={sortOrder}
        onToggleSort={() => setSortOrder((s) => (s === 'desc' ? 'asc' : 'desc'))}
        canExport={hasPermission('product.export')}
        onExportCsv={handleExport}
        filterSlot={
          <select
            aria-label="กรองประเภทสินค้า"
            value={productTypeFilter}
            onChange={(e) => {
              setProductTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">ทุกประเภทสินค้า</option>
            <option value="BOTTLED_WATER">น้ำดื่มบรรจุขวด</option>
            <option value="RETURNABLE_JUG">ถังน้ำหมุนเวียน 20L</option>
            <option value="OEM_PRODUCT">สินค้า OEM</option>
          </select>
        }
      />

      {modalMode && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-700">
              <h2 className="text-base font-bold">
                {modalMode === 'create' ? 'เพิ่มสินค้าใหม่' : modalMode === 'edit' ? 'แก้ไขข้อมูลสินค้า' : 'รายละเอียดสินค้า'}
              </h2>
              <button type="button" onClick={() => setModalMode(null)} aria-label="Close">
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">รหัสสินค้า (SKU) *</label>
                  <input disabled={modalMode === 'view'} {...form.register('sku')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                  {form.formState.errors.sku && <p className="text-xs text-[#B91C1C]">{form.formState.errors.sku.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Barcode</label>
                  <input disabled={modalMode === 'view'} {...form.register('barcode')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">ชื่อสินค้า (ไทย) *</label>
                  <input disabled={modalMode === 'view'} {...form.register('nameTh')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">ชื่อสินค้า (EN) *</label>
                  <input disabled={modalMode === 'view'} {...form.register('nameEn')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">หมวดหมู่ *</label>
                  <select disabled={modalMode === 'view'} {...form.register('categoryId')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                    {lookupsQuery.data?.categories.map((c) => <option key={c.id} value={c.id}>{c.nameTh}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">แบรนด์ *</label>
                  <select disabled={modalMode === 'view'} {...form.register('brandId')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                    {lookupsQuery.data?.brands.map((b) => <option key={b.id} value={b.id}>{b.nameTh}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">หน่วยนับ *</label>
                  <select disabled={modalMode === 'view'} {...form.register('baseUnitId')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                    {lookupsQuery.data?.units.map((u) => <option key={u.id} value={u.id}>{u.nameTh}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">ประเภท *</label>
                  <select disabled={modalMode === 'view'} {...form.register('productType')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                    <option value="BOTTLED_WATER">น้ำดื่มบรรจุขวด</option>
                    <option value="RETURNABLE_JUG">ถังน้ำหมุนเวียน 20L</option>
                    <option value="OEM_PRODUCT">สินค้า OEM</option>
                    <option value="PACKAGING">บรรจุภัณฑ์</option>
                    <option value="RAW_MATERIAL">วัตถุดิบ</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">ราคาขายมาตรฐาน (THB) *</label>
                  <input disabled={modalMode === 'view'} {...form.register('standardPrice')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                  {form.formState.errors.standardPrice && <p className="text-xs text-[#B91C1C]">{form.formState.errors.standardPrice.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">ต้นทุนมาตรฐาน (THB) *</label>
                  <input disabled={modalMode === 'view'} {...form.register('standardCost')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">ปริมาตร (มล.)</label>
                  <input type="number" disabled={modalMode === 'view'} {...form.register('volumeMl')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">เลข อย. (FDA Reg No)</label>
                  <input disabled={modalMode === 'view'} {...form.register('fdaRegNo')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">อายุสินค้า (วัน)</label>
                  <input type="number" disabled={modalMode === 'view'} {...form.register('shelfLifeDays')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium">
                <input type="checkbox" disabled={modalMode === 'view'} {...form.register('isReturnable')} />
                <span>เป็นภาชนะหมุนเวียน (Returnable Container)</span>
              </label>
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
          entityType="Product"
          entityId={auditTarget.id}
          title={`${auditTarget.sku} — ${auditTarget.nameTh}`}
          onClose={() => setAuditTarget(null)}
        />
      )}
    </AppShell>
  );
}
