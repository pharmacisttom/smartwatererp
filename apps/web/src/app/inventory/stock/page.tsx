'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, QrCode, X } from 'lucide-react';
import type { PaginatedResponse, QcStatus } from '@smartwater/types';
import { formatThaiDate } from '@smartwater/utils';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { DataTable } from '@/components/crud/DataTable';
import { showErrorDialog, showSuccessToast } from '@/components/crud/confirmAction';
import { apiFetch, ApiError } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface BalanceRow {
  id: string;
  warehouseId: string;
  productId: string;
  lotId: string;
  qtyOnHand: string;
  qtyReserved: string;
  qtyAvailable: string;
  reorderPoint: string;
  isLowStock: boolean;
  warehouse: { id: string; code: string; nameTh: string };
  product: { id: string; sku: string; barcode: string | null; nameTh: string; baseUnit: { id: string; code: string; nameTh: string } };
  lot: { id: string; lotNumber: string; qcStatus: QcStatus; expiresAt: string | null };
}

function qcBadgeClass(status: QcStatus): string {
  switch (status) {
    case 'RELEASED':
      return 'bg-green-100 text-[#15803D]';
    case 'QUARANTINED':
    case 'PENDING':
      return 'bg-amber-100 text-[#B45309]';
    case 'REJECTED':
    case 'RECALLED':
      return 'bg-red-100 text-[#B91C1C]';
  }
}

export default function StockBalancesPage() {
  const queryClient = useQueryClient();
  const { hasPermission, locale } = useAppContext();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [qcFilter, setQcFilter] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [barcodeResult, setBarcodeResult] = useState<string | null>(null);
  const [opModal, setOpModal] = useState<'receive' | 'issue' | 'transfer' | null>(null);

  // Modal Form States
  const [formWhId, setFormWhId] = useState('');
  const [formToWhId, setFormToWhId] = useState('');
  const [formProductId, setFormProductId] = useState('');
  const [formLotId, setFormLotId] = useState('');
  const [formLotNumber, setFormLotNumber] = useState('');
  const [formUnitId, setFormUnitId] = useState('');
  const [formQty, setFormQty] = useState('10');
  const [formUnitCost, setFormUnitCost] = useState('0.00');
  const [formQcStatus, setFormQcStatus] = useState<QcStatus>('RELEASED');
  const [formRef, setFormRef] = useState('');

  const balancesQuery = useQuery({
    queryKey: ['inventory', 'balances', page, search, warehouseFilter, qcFilter],
    queryFn: () =>
      apiFetch<PaginatedResponse<BalanceRow>>(
        `/inventory/balances?page=${page}&limit=15&search=${encodeURIComponent(search)}&warehouseId=${encodeURIComponent(warehouseFilter)}&qcStatus=${encodeURIComponent(qcFilter)}`,
      ),
  });

  const warehousesQuery = useQuery({
    queryKey: ['warehouses', 'dropdown'],
    queryFn: () => apiFetch<PaginatedResponse<{ id: string; code: string; nameTh: string }>>('/warehouses?limit=100&isActive=true'),
  });

  const productsQuery = useQuery({
    queryKey: ['products', 'dropdown'],
    queryFn: () => apiFetch<PaginatedResponse<{ id: string; sku: string; nameTh: string; baseUnitId: string; standardCost: string }>>('/products?limit=100&isActive=true'),
  });

  const unitsQuery = useQuery({
    queryKey: ['units', 'dropdown'],
    queryFn: () => apiFetch<Array<{ id: string; code: string; nameTh: string }>>('/units'),
  });

  const openReceive = () => {
    const firstProd = productsQuery.data?.items[0];
    setFormWhId(warehousesQuery.data?.items[0]?.id ?? '');
    setFormProductId(firstProd?.id ?? '');
    setFormUnitId(firstProd?.baseUnitId ?? '');
    setFormUnitCost(firstProd?.standardCost ?? '0.00');
    setFormLotNumber(`LOT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`);
    setFormQty('10');
    setFormQcStatus('RELEASED');
    setFormRef('');
    setOpModal('receive');
  };

  const openIssueOrTransfer = (mode: 'issue' | 'transfer', row?: BalanceRow) => {
    const target = row ?? balancesQuery.data?.items[0];
    setFormWhId(target?.warehouseId ?? warehousesQuery.data?.items[0]?.id ?? '');
    setFormToWhId(warehousesQuery.data?.items.find((w) => w.id !== target?.warehouseId)?.id ?? '');
    setFormProductId(target?.productId ?? '');
    setFormLotId(target?.lotId ?? '');
    setFormLotNumber(target?.lot.lotNumber ?? '');
    setFormUnitId(target?.product.baseUnit.id ?? '');
    setFormQty('1');
    setFormRef('');
    setOpModal(mode);
  };

  const submitOperation = useMutation({
    mutationFn: async () => {
      const idempotencyKey = `UI-${opModal}-${crypto.randomUUID()}`;
      if (opModal === 'receive') {
        return apiFetch('/inventory/receive', {
          method: 'POST',
          body: JSON.stringify({
            warehouseId: formWhId,
            productId: formProductId,
            unitId: formUnitId || undefined,
            lotNumber: formLotNumber,
            qty: formQty,
            unitCost: formUnitCost,
            qcStatus: formQcStatus,
            referenceNo: formRef,
            idempotencyKey,
          }),
        });
      }
      if (opModal === 'issue') {
        return apiFetch('/inventory/issue', {
          method: 'POST',
          body: JSON.stringify({
            warehouseId: formWhId,
            productId: formProductId,
            lotId: formLotId,
            unitId: formUnitId || undefined,
            qty: formQty,
            referenceNo: formRef,
            idempotencyKey,
          }),
        });
      }
      return apiFetch('/inventory/transfer', {
        method: 'POST',
        body: JSON.stringify({
          fromWarehouseId: formWhId,
          toWarehouseId: formToWhId,
          productId: formProductId,
          lotId: formLotId,
          unitId: formUnitId || undefined,
          qty: formQty,
          referenceNo: formRef,
          idempotencyKey,
        }),
      });
    },
    onSuccess: async () => {
      setOpModal(null);
      await queryClient.invalidateQueries({ queryKey: ['inventory'] });
      await showSuccessToast('บันทึกรายการเคลื่อนไหวสต็อกเรียบร้อย');
    },
    onError: async (err) => {
      await showErrorDialog('ไม่สามารถทำรายการสต็อกได้', err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาด');
    },
  });

  const handleBarcodeLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;
    try {
      const res = await apiFetch<{ matchType: string; product: { sku: string; nameTh: string }; balances: Array<{ qtyAvailable: string; warehouse: { code: string } }> }>(
        `/inventory/barcode/${encodeURIComponent(barcodeInput.trim())}`,
      );
      const summary = res.balances.map((b) => `${b.warehouse.code}: ${b.qtyAvailable}`).join(' | ') || 'ไม่มีสต็อกคงเหลือ';
      setBarcodeResult(`[${res.matchType}] ${res.product.sku} — ${res.product.nameTh} (${summary})`);
    } catch (err) {
      setBarcodeResult(err instanceof ApiError ? err.message : 'ไม่พบรหัส Barcode');
    }
  };

  const columns = useMemo<ColumnDef<BalanceRow>[]>(
    () => [
      { id: 'warehouse', header: 'คลังสินค้า', cell: ({ row }) => <span className="font-mono text-xs font-semibold">{row.original.warehouse.code}</span> },
      { id: 'sku', header: 'SKU / สินค้า', cell: ({ row }) => `${row.original.product.sku} — ${row.original.product.nameTh}` },
      { id: 'lot', header: 'Lot No.', cell: ({ row }) => <span className="font-mono text-xs">{row.original.lot.lotNumber}</span> },
      {
        id: 'qcStatus',
        header: 'สถานะ QC',
        cell: ({ row }) => (
          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${qcBadgeClass(row.original.lot.qcStatus)}`}>
            {row.original.lot.qcStatus}
          </span>
        ),
      },
      {
        id: 'qtyAvailable',
        header: 'คงเหลือพร้อมใช้',
        cell: ({ row }) => (
          <span className={`font-mono font-semibold ${row.original.isLowStock ? 'text-[#B45309]' : ''}`}>
            {row.original.qtyAvailable} {row.original.product.baseUnit.code}
            {row.original.isLowStock ? ' (ต่ำกว่าเกณฑ์)' : ''}
          </span>
        ),
      },
      {
        id: 'expiresAt',
        header: 'วันหมดอายุ',
        cell: ({ row }) => (row.original.lot.expiresAt ? formatThaiDate(row.original.lot.expiresAt, locale) : '-'),
      },
      {
        id: 'actions',
        header: 'ดำเนินการ',
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            {hasPermission('inventory.issue') && (
              <button
                type="button"
                onClick={() => openIssueOrTransfer('issue', row.original)}
                className="rounded bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
              >
                เบิก
              </button>
            )}
            {hasPermission('inventory.transfer') && (
              <button
                type="button"
                onClick={() => openIssueOrTransfer('transfer', row.original)}
                className="rounded bg-sky-50 px-2 py-1 text-xs font-medium text-[#0369A1] hover:bg-sky-100"
              >
                โอน
              </button>
            )}
          </div>
        ),
      },
    ],
    [hasPermission, locale],
  );

  return (
    <AppShell>
      <PageHeader
        title="คลังสินค้าและสต็อกคงเหลือ (Stock Balances)"
        subtitle="ตรวจสอบยอดคงเหลือตาม Lot, สถานะ QC, วันหมดอายุ พร้อมรับ-เบิก-โอนย้ายแบบ Transaction"
        breadcrumbs={[{ label: 'คลังสินค้าและจัดซื้อ', href: '/dashboard' }, { label: 'สต็อกคงเหลือ' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            {hasPermission('inventory.receive') && (
              <button type="button" onClick={openReceive} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0369A1] px-3 py-2 text-xs font-semibold text-white">
                <ArrowDownToLine className="h-4 w-4" />
                <span>รับสินค้าเข้า (Receive)</span>
              </button>
            )}
            {hasPermission('inventory.issue') && (
              <button type="button" onClick={() => openIssueOrTransfer('issue')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <ArrowUpFromLine className="h-4 w-4" />
                <span>เบิกสินค้า (Issue)</span>
              </button>
            )}
            {hasPermission('inventory.transfer') && (
              <button type="button" onClick={() => openIssueOrTransfer('transfer')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <ArrowLeftRight className="h-4 w-4" />
                <span>โอนย้ายคลัง (Transfer)</span>
              </button>
            )}
          </div>
        }
      />

      {/* Barcode Quick Lookup */}
      <form onSubmit={handleBarcodeLookup} className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <QrCode className="h-5 w-5 text-[#0891B2]" />
        <input
          type="text"
          value={barcodeInput}
          onChange={(e) => setBarcodeInput(e.target.value)}
          placeholder="สแกน/ค้นหา Barcode สินค้า หรือ Lot Barcode (เช่น 8859000006007)"
          className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
        />
        <button type="submit" className="rounded-lg bg-[#0891B2] px-3 py-1.5 text-xs font-semibold text-white">
          ตรวจ Barcode
        </button>
        {barcodeResult && <div className="w-full text-xs font-medium text-[#0369A1] pt-1">{barcodeResult}</div>}
      </form>

      <DataTable
        columns={columns}
        data={balancesQuery.data?.items ?? []}
        meta={balancesQuery.data?.meta}
        isLoading={balancesQuery.isLoading}
        isError={balancesQuery.isError}
        onRetry={() => balancesQuery.refetch()}
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="ค้นหา SKU, Lot, คลัง..."
        page={page}
        onPageChange={setPage}
        sortOrder="desc"
        onToggleSort={() => undefined}
        filterSlot={
          <div className="flex flex-wrap gap-2">
            <select aria-label="กรองคลัง" value={warehouseFilter} onChange={(e) => setWarehouseFilter(e.target.value)} className="rounded-lg border px-2.5 py-2 text-xs dark:bg-slate-800">
              <option value="">ทุกคลังสินค้า</option>
              {warehousesQuery.data?.items.map((w) => <option key={w.id} value={w.id}>{w.code}</option>)}
            </select>
            <select aria-label="กรองสถานะ QC" value={qcFilter} onChange={(e) => setQcFilter(e.target.value)} className="rounded-lg border px-2.5 py-2 text-xs dark:bg-slate-800">
              <option value="">ทุกสถานะ QC</option>
              <option value="RELEASED">RELEASED</option>
              <option value="QUARANTINED">QUARANTINED</option>
              <option value="PENDING">PENDING</option>
              <option value="RECALLED">RECALLED</option>
            </select>
          </div>
        }
      />

      {opModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold">
                {opModal === 'receive' ? 'รับสินค้าเข้าคลัง (Stock Receive)' : opModal === 'issue' ? 'เบิกสินค้าออกจากคลัง (Stock Issue)' : 'โอนย้ายสินค้าระหว่างคลัง (Transfer)'}
              </h2>
              <button type="button" onClick={() => setOpModal(null)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold">{opModal === 'transfer' ? 'คลังต้นทาง *' : 'คลังสินค้า *'}</label>
                <select value={formWhId} onChange={(e) => setFormWhId(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800">
                  {warehousesQuery.data?.items.map((w) => <option key={w.id} value={w.id}>{w.code} — {w.nameTh}</option>)}
                </select>
              </div>
              {opModal === 'transfer' && (
                <div>
                  <label className="mb-1 block font-semibold">คลังปลายทาง *</label>
                  <select value={formToWhId} onChange={(e) => setFormToWhId(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800">
                    {warehousesQuery.data?.items.map((w) => <option key={w.id} value={w.id}>{w.code} — {w.nameTh}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="mb-1 block font-semibold">สินค้า *</label>
                <select value={formProductId} disabled={opModal !== 'receive'} onChange={(e) => setFormProductId(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm disabled:bg-slate-100 dark:bg-slate-800">
                  {productsQuery.data?.items.map((p) => <option key={p.id} value={p.id}>{p.sku} — {p.nameTh}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold">Lot Number *</label>
                  <input value={formLotNumber} disabled={opModal !== 'receive'} onChange={(e) => setFormLotNumber(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm disabled:bg-slate-100 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">หน่วยนับ *</label>
                  <select value={formUnitId} onChange={(e) => setFormUnitId(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800">
                    {unitsQuery.data?.map((u) => <option key={u.id} value={u.id}>{u.code} — {u.nameTh}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold">จำนวน *</label>
                  <input value={formQty} onChange={(e) => setFormQty(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
                </div>
                {opModal === 'receive' ? (
                  <div>
                    <label className="mb-1 block font-semibold">สถานะ QC เริ่มต้น</label>
                    <select value={formQcStatus} onChange={(e) => setFormQcStatus(e.target.value as QcStatus)} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800">
                      <option value="RELEASED">RELEASED</option>
                      <option value="PENDING">PENDING</option>
                      <option value="QUARANTINED">QUARANTINED</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block font-semibold">เลขที่อ้างอิง</label>
                    <input value={formRef} onChange={(e) => setFormRef(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800" />
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setOpModal(null)} className="rounded-lg border px-4 py-2 text-xs">ยกเลิก</button>
                <button
                  type="button"
                  disabled={submitOperation.isPending}
                  onClick={() => submitOperation.mutate()}
                  className="rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-semibold text-white"
                >
                  {submitOperation.isPending ? 'กำลังบันทึก...' : 'ยืนยันรายการ'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
