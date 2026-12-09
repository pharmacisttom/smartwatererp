'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, Plus, X } from 'lucide-react';
import type { PaginatedResponse, StockCountStatus } from '@smartwater/types';
import { formatThaiDateTime } from '@smartwater/utils';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { DataTable } from '@/components/crud/DataTable';
import { confirmAction, showErrorDialog, showSuccessToast } from '@/components/crud/confirmAction';
import { apiFetch, ApiError } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface StockCountRow {
  id: string;
  countNo: string;
  status: StockCountStatus;
  notes: string | null;
  countedAt: string;
  warehouse: { id: string; code: string; nameTh: string };
  lines: Array<{
    id: string;
    systemQty: string;
    countedQty: string;
    varianceQty: string;
    product: { sku: string; nameTh: string };
    lot: { lotNumber: string };
  }>;
}

export default function StockCountsPage() {
  const queryClient = useQueryClient();
  const { hasPermission, locale } = useAppContext();

  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [whId, setWhId] = useState('');
  const [balanceId, setBalanceId] = useState('');
  const [countedQty, setCountedQty] = useState('0');
  const [notes, setNotes] = useState('');

  const countsQuery = useQuery({
    queryKey: ['inventory', 'counts', page],
    queryFn: () => apiFetch<PaginatedResponse<StockCountRow>>(`/inventory/counts?page=${page}&limit=10`),
  });

  const warehousesQuery = useQuery({
    queryKey: ['warehouses', 'dropdown'],
    queryFn: () => apiFetch<PaginatedResponse<{ id: string; code: string; nameTh: string }>>('/warehouses?limit=100&isActive=true'),
  });

  const balancesForWhQuery = useQuery({
    queryKey: ['inventory', 'balances', 'for-count', whId],
    queryFn: () =>
      apiFetch<PaginatedResponse<{ id: string; productId: string; lotId: string; qtyOnHand: string; product: { sku: string }; lot: { lotNumber: string } }>>(
        `/inventory/balances?warehouseId=${encodeURIComponent(whId)}&limit=100`,
      ),
    enabled: Boolean(whId),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const bal = balancesForWhQuery.data?.items.find((b) => b.id === balanceId);
      if (!bal) throw new Error('กรุณาเลือกรายการสินค้า/Lot ที่ตรวจนับ');
      return apiFetch('/inventory/counts', {
        method: 'POST',
        body: JSON.stringify({
          warehouseId: whId,
          notes,
          lines: [{ productId: bal.productId, lotId: bal.lotId, countedQty }],
        }),
      });
    },
    onSuccess: async () => {
      setShowModal(false);
      await queryClient.invalidateQueries({ queryKey: ['inventory', 'counts'] });
      await showSuccessToast('สร้างใบตรวจนับสต็อกเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('สร้างใบตรวจนับไม่สำเร็จ', err instanceof ApiError ? err.message : (err as Error).message);
    },
  });

  const postMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/inventory/counts/${id}/post`, { method: 'POST', body: JSON.stringify({}) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['inventory'] });
      await showSuccessToast('บันทึกปรับยอดสต็อกเข้าบัญชีคลังเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('Post ไม่สำเร็จ', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const columns = useMemo<ColumnDef<StockCountRow>[]>(
    () => [
      { accessorKey: 'countNo', header: 'เลขที่ใบตรวจนับ', cell: ({ row }) => <span className="font-mono text-xs font-semibold">{row.original.countNo}</span> },
      { id: 'warehouse', header: 'คลังสินค้า', cell: ({ row }) => row.original.warehouse.code },
      {
        id: 'summary',
        header: 'รายการและผลต่าง',
        cell: ({ row }) =>
          row.original.lines.map((l) => `${l.product.sku}/${l.lot.lotNumber}: ระบบ ${l.systemQty} → นับจริง ${l.countedQty} (ต่าง ${l.varianceQty})`).join('; '),
      },
      { accessorKey: 'countedAt', header: 'วันที่ตรวจนับ', cell: ({ row }) => formatThaiDateTime(row.original.countedAt, locale) },
      {
        accessorKey: 'status',
        header: 'สถานะ',
        cell: ({ row }) => (
          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${row.original.status === 'POSTED' ? 'bg-green-100 text-[#15803D]' : 'bg-amber-100 text-[#B45309]'}`}>
            {row.original.status}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'ดำเนินการ',
        cell: ({ row }) =>
          row.original.status === 'DRAFT' && hasPermission('inventory.count') ? (
            <button
              type="button"
              onClick={async () => {
                const ok = await confirmAction({
                  title: 'ยืนยัน Post ปรับยอดสต็อก?',
                  text: `ระบบจะสร้าง Stock Movement ปรับยอดสำหรับ ${row.original.countNo} และไม่สามารถย้อนกลับได้โดยตรง`,
                });
                if (ok) postMutation.mutate(row.original.id);
              }}
              className="inline-flex items-center gap-1 rounded bg-[#0369A1] px-2.5 py-1 text-xs font-semibold text-white"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Post ปรับยอด</span>
            </button>
          ) : null,
      },
    ],
    [hasPermission, locale],
  );

  return (
    <AppShell>
      <PageHeader
        title="ตรวจนับและปรับยอดสต็อก (Stock Counts)"
        subtitle="บันทึกผลตรวจนับจริงและ Post รายการปรับยอดอัตโนมัติลง Stock Ledger"
        breadcrumbs={[{ label: 'คลังสินค้าและจัดซื้อ', href: '/inventory/stock' }, { label: 'ตรวจนับสต็อก' }]}
        actions={
          hasPermission('inventory.count') && (
            <button
              type="button"
              onClick={() => {
                const defaultWh = warehousesQuery.data?.items[0]?.id ?? '';
                setWhId(defaultWh);
                setBalanceId('');
                setCountedQty('0');
                setNotes('');
                setShowModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              <span>สร้างใบตรวจนับ</span>
            </button>
          )
        }
      />

      <DataTable
        columns={columns}
        data={countsQuery.data?.items ?? []}
        meta={countsQuery.data?.meta}
        isLoading={countsQuery.isLoading}
        isError={countsQuery.isError}
        onRetry={() => countsQuery.refetch()}
        search=""
        onSearchChange={() => undefined}
        page={page}
        onPageChange={setPage}
        sortOrder="desc"
        onToggleSort={() => undefined}
      />

      {showModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold">สร้างใบตรวจนับสต็อก</h2>
              <button type="button" onClick={() => setShowModal(false)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold">คลังสินค้า *</label>
                <select value={whId} onChange={(e) => { setWhId(e.target.value); setBalanceId(''); }} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800">
                  {warehousesQuery.data?.items.map((w) => <option key={w.id} value={w.id}>{w.code} — {w.nameTh}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">สินค้าและ Lot ในคลัง *</label>
                <select value={balanceId} onChange={(e) => {
                  setBalanceId(e.target.value);
                  const found = balancesForWhQuery.data?.items.find((b) => b.id === e.target.value);
                  if (found) setCountedQty(found.qtyOnHand);
                }} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800">
                  <option value="">-- เลือกรายการ --</option>
                  {balancesForWhQuery.data?.items.map((b) => (
                    <option key={b.id} value={b.id}>{b.product.sku} | {b.lot.lotNumber} (ระบบ: {b.qtyOnHand})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">จำนวนที่นับได้จริง *</label>
                <input value={countedQty} onChange={(e) => setCountedQty(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">หมายเหตุ</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border px-4 py-2 text-xs">ยกเลิก</button>
                <button type="button" disabled={createMutation.isPending} onClick={() => createMutation.mutate()} className="rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white">บันทึก Draft</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
