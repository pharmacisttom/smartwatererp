'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Globe,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { useAppContext } from '@/components/providers/Providers';
import { SIDEBAR_NAV_GROUPS } from '@/lib/navigation';
import { apiFetch } from '@/lib/api-client';
import { confirmAction } from '@/components/crud/confirmAction';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoadingUser, hasPermission, setUserImmediate, locale, toggleLocale, theme, toggleTheme } =
    useAppContext();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    overview: true,
    factory: true,
    'sales-crm': true,
    'inventory-procurement': true,
    logistics: true,
    finance: true,
    organization: true,
  });

  useEffect(() => {
    if (!isLoadingUser && !user) {
      router.replace('/login');
    }
  }, [isLoadingUser, user, router]);

  const filteredGroups = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    return SIDEBAR_NAV_GROUPS.map((group) => {
      const items = group.items.filter((item) => {
        if (!hasPermission(item.permission)) return false;
        if (!q) return true;
        return (
          item.labelTh.toLowerCase().includes(q) ||
          item.labelEn.toLowerCase().includes(q)
        );
      });
      return { ...group, items };
    }).filter((g) => g.items.length > 0);
  }, [sidebarSearch, user]);

  const handleLogout = async () => {
    const confirmed = await confirmAction({
      title: locale === 'th' ? 'ยืนยันออกจากระบบ?' : 'Sign out?',
      text: locale === 'th' ? 'คุณต้องการสิ้นสุดเซสชันการใช้งานปัจจุบันหรือไม่' : 'End your current session?',
      confirmText: locale === 'th' ? 'ออกจากระบบ' : 'Sign out',
      cancelText: locale === 'th' ? 'ยกเลิก' : 'Cancel',
    });
    if (!confirmed) return;

    try {
      await apiFetch('/auth/logout', { method: 'POST', csrfToken: user?.csrfToken });
    } catch {
      // ignore cookie cleanup error
    }
    setUserImmediate(null);
    router.replace('/login');
  };

  if (isLoadingUser || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-slate-950">
        <div className="flex items-center gap-3 text-[#0369A1]">
          <Droplets className="h-6 w-6 animate-pulse" />
          <span className="text-sm font-medium">กำลังตรวจสอบสิทธิ์ผู้ใช้งาน...</span>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200 dark:bg-slate-900 dark:border-slate-800">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-3 dark:border-slate-800">
        <Link href="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0369A1] text-white shadow-sm">
            <Droplets className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-[#0F172A] dark:text-slate-100">
                SmartWater ERP
              </div>
              <div className="truncate text-[11px] font-medium text-[#0891B2]">
                v1.0 Foundation
              </div>
            </div>
          )}
        </Link>
        <button
          type="button"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!collapsed && (
        <div className="p-3 border-b border-slate-100 dark:border-slate-800">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
              placeholder={locale === 'th' ? 'ค้นหาเมนู...' : 'Search menu...'}
              aria-label="Search sidebar menu"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#0369A1] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>
      )}

      <nav aria-label="Primary Sidebar Navigation" className="flex-1 overflow-y-auto px-2 py-3 space-y-3">
        {filteredGroups.map((group) => {
          const isOpen = openGroups[group.id] ?? true;
          return (
            <div key={group.id}>
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => setOpenGroups((prev) => ({ ...prev, [group.id]: !isOpen }))}
                  className="flex w-full items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  <span>{locale === 'th' ? group.titleTh : group.titleEn}</span>
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? '' : '-rotate-90'}`} />
                </button>
              )}
              {(isOpen || collapsed) && (
                <ul className="mt-1 space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          title={locale === 'th' ? item.labelTh : item.labelEn}
                          className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                            active
                              ? 'bg-[#0369A1] text-white shadow-sm'
                              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="h-4 w-4 shrink-0" />
                            {!collapsed && (
                              <span className="truncate">
                                {locale === 'th' ? item.labelTh : item.labelEn}
                              </span>
                            )}
                          </span>
                          {!collapsed && item.phaseBadge && (
                            <span
                              className={`ml-1.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                              }`}
                            >
                              {item.phaseBadge}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A] dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:block shrink-0 transition-all duration-200 ${collapsed ? 'w-16' : 'w-64'}`}>
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs">
              <span className="inline-flex items-center rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                DEMO / DEV
              </span>
              <span className="truncate font-medium text-slate-600 dark:text-slate-300">
                {user.companyName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLocale}
              aria-label="Switch language"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Globe className="h-3.5 w-3.5 text-[#0891B2]" />
              <span>{locale === 'th' ? 'TH' : 'EN'}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <div className="hidden md:flex flex-col items-end pl-2 pr-1">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                {user.fullName}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {user.roles.map((r) => r.code).join(', ')}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Logout"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-red-50 hover:text-[#B91C1C] dark:bg-slate-800 dark:text-slate-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{locale === 'th' ? 'ออก' : 'Logout'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 min-w-0">{children}</main>
      </div>
    </div>
  );
}
