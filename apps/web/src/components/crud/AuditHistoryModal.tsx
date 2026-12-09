'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { History, X } from 'lucide-react';
import { formatThaiDateTime } from '@smartwater/utils';
import { apiFetch } from '@/lib/api-client';
import { useAppContext } from '@/components/providers/Providers';

interface AuditItem {
  id: string;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson: unknown;
  afterJson: unknown;
  createdAt: string;
}

export function AuditHistoryModal({
  entityType,
  entityId,
  title,
  onClose,
}: {
  entityType: string;
  entityId: string;
  title: string;
  onClose: () => void;
}) {
  const { locale } = useAppContext();

  const query = useQuery({
    queryKey: ['audit-logs', entityType, entityId],
    queryFn: () =>
      apiFetch<{ items: AuditItem[] }>(
        `/audit-logs?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}&limit=50`,
      ),
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Audit history for ${title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
    >
      <div className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-xl bg-white shadow-xl border border-slate-200 dark:bg-slate-900 dark:border-slate-700">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-700">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-[#0369A1]" />
            <div>
              <h2 className="text-base font-bold text-[#0F172A] dark:text-slate-100">
                {locale === 'th' ? 'ประวัติการแก้ไข (Audit History)' : 'Audit History'}
              </h2>
              <p className="text-xs text-slate-500">{title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit history modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {query.isLoading && (
            <p className="text-sm text-slate-500">กำลังโหลดประวัติการดำเนินการ...</p>
          )}
          {query.isError && (
            <p className="text-sm text-[#B91C1C]">
              ไม่สามารถดึงประวัติ Audit Log ได้ (อาจไม่มีสิทธิ์ audit.read)
            </p>
          )}
          {query.data && query.data.items.length === 0 && (
            <p className="text-sm text-slate-500">ไม่พบประวัติการเปลี่ยนแปลงสำหรับรายการนี้</p>
          )}
          {query.data?.items.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800/60"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#0369A1]/10 px-2 py-0.5 font-semibold text-[#0369A1] dark:bg-sky-900/50 dark:text-sky-300">
                    {item.action}
                  </span>
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {item.actorEmail ?? 'SYSTEM'}
                  </span>
                </div>
                <span className="text-slate-500">
                  {formatThaiDateTime(item.createdAt, locale)}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {item.beforeJson !== null && item.beforeJson !== undefined && (
                  <pre className="overflow-x-auto rounded bg-white p-2 text-[11px] text-slate-600 border border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700">
                    {`Before:\n${JSON.stringify(item.beforeJson, null, 2)}`}
                  </pre>
                )}
                {item.afterJson !== null && item.afterJson !== undefined && (
                  <pre className="overflow-x-auto rounded bg-white p-2 text-[11px] text-slate-700 border border-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700">
                    {`After:\n${JSON.stringify(item.afterJson, null, 2)}`}
                  </pre>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
