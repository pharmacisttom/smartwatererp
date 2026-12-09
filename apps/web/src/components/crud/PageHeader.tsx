import React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

export function PageHeader({
  title,
  subtitle,
  breadcrumbs,
  actions,
}: {
  title: string;
  subtitle?: string;
  breadcrumbs: Array<{ label: string; href?: string }>;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <nav aria-label="Breadcrumb" className="mb-1.5 flex flex-wrap items-center gap-1 text-xs text-slate-500">
          {breadcrumbs.map((b, idx) => (
            <React.Fragment key={b.label}>
              {idx > 0 && <ChevronRight className="h-3.5 w-3.5" />}
              {b.href ? (
                <Link href={b.href} className="hover:text-[#0369A1]">
                  {b.label}
                </Link>
              ) : (
                <span className="font-medium text-slate-700 dark:text-slate-300">{b.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
        <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] dark:text-slate-100">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
