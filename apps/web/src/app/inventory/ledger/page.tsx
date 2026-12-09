'use client';

import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import type { PaginatedResponse, StockMovementType } from '@smartwater/types';
import { buildCsvContent, formatThaiDateTime } from '@smartwater/utils';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/crud/PageHeader';
import { DataTable } from '@/components/crud/DataTable';
import { apiFetch } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface LedgerRow {
  id: string;
  movementNo: string;
  movementType: StockMovementType;
  qty: string;
  baseQty: string;
  balanceAfter: string;
  referenceNo: string | null;
  createdAt: string;
  warehouse: { code: string; nameTh: string };
  product: { sku: string; nameTh: string };
  lot: { lotNumber: string };
  unit: { code: string };
}

export default function StockLedgerPage() {
  const { locale } = useAppContext();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const query = useQuery({
    queryKey: ['inventory', 'ledger', page, search, typeFilter],
    queryFn: () =>
      apiFetch<PaginatedResponse<LedgerRow>>(
        `/inventory/ledger?page=${page}&limit=15&search=${encodeURIComponent(search)}&movementType=${encodeURIComponent(typeFilter)}`,
      ),
  });

  const handleExport = () => {
    const rows = (query.data?.items ?? []).map((m) => [
      m.movementNo,
      m.movementType,
      m.warehouse.code,
      m.product.sku,
      m.lot.lotNumber,
      m.qty,
      m.unit.code,
      m.baseQty,
      m.balanceAfter,
      m.referenceNo ?? '',
    ]);
    const csv = buildCsvContent(['เลขเอกสาร', 'ประเภท', 'คลัง', 'SKU', 'Lot', 'จำนวน', 'หน่วย', 'หน่วยหลัก', 'คงเหลือหลังทำรายการ', 'อ้างอิง'], rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smartwater-stock-ledger.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns = useMemo<ColumnDef<LedgerRow>[]>(
    () => [
      { accessorKey: 'createdAt', header: 'วันเวลา', cell: ({ row }) => formatThaiDateTime(row.original.createdAt, locale) },
      { accessorKey: 'movementNo', header: 'เลขที่รายการ', cell: ({ row }) => <span className="font-mono text-xs font-semibold">{row.original.movementNo}</span> },
      { accessorKey: 'movementType', header: 'ประเภท' },
      { id: 'warehouse', header: 'คลัง', cell: ({ row }) => row.original.warehouse.code },
      { id: 'product', header: 'สินค้า', cell: ({ row }) => `${row.original.product.sku} — ${row.original.product.nameTh}` },
      { id: 'lot', header: 'Lot', cell: ({ row }) => <span className="font-mono text-xs">{row.original.lot.lotNumber}</span> },
      { id: 'qty', header: 'จำนวน', cell: ({ row }) => `${row.original.qty} ${row.original.unit.code} (Base: ${row.original.baseQty})` },
      { accessorKey: 'balanceAfter', header: 'ยอดคงเหลือ', cell: ({ row }) => <span className="font-mono font-semibold">{row.original.balanceAfter}</span> },
    ],
    [locale],
  );

  return (
    <AppShell>
      <PageHeader
        title="บัตรสต็อกและประวัติเคลื่อนไหว (Stock Ledger)"
        subtitle="บันทึกธุรกรรมสินค้าแบบ Append-Only ตรวจสอบย้อนหลังได้ทุกรายการ"
        breadcrumbs={[{ label: 'คลังสินค้าและจัดซื้อ', href: '/inventory/stock' }, { label: 'บัตรสต็อก' }]}
      />

      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isError={query.isError}
        onRetry={() => query.refetch()}
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="ค้นหาเลขที่เอกสาร, SKU, Lot..."
        page={page}
        onPageChange={setPage}
        sortOrder="desc"
        onToggleSort={() => undefined}
        canExport
        onExportCsv={handleExport}
        filterSlot={
          <select
            aria-label="กรองประเภทเคลื่อนไหว"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800"
          >
            <option value="">ทุกประเภทเคลื่อนไหว</option>
            <option value="RECEIVE">RECEIVE (รับเข้า)</option>
            <option value="ISSUE">ISSUE (เบิกออก)</option>
            <option value="TRANSFER_OUT">TRANSFER_OUT (โอนออก)</option>
            <option value="TRANSFER_IN">TRANSFER_IN (โอนเข้า)</option>
            <option value="ADJUSTMENT_IN">ADJUSTMENT_IN (ปรับเพิ่ม)</option>
            <option value="ADJUSTMENT_OUT">ADJUSTMENT_OUT (ปรับลด)</option>
          </select>
        }
      />
    </AppShell>
  );
}
