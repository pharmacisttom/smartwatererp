'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthenticatedUser, PermissionCode } from '@smartwater/types';
import { apiFetch, ApiError } from '@/lib/api-client';

interface AppContextValue {
  user: AuthenticatedUser | null;
  isLoadingUser: boolean;
  hasPermission: (perm?: PermissionCode) => boolean;
  refetchUser: () => Promise<void>;
  setUserImmediate: (u: AuthenticatedUser | null) => void;
  locale: 'th' | 'en';
  toggleLocale: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function AppContextProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [locale, setLocale] = useState<'th' | 'en'>('th');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const savedTheme = window.localStorage.getItem('sw_theme');
    if (savedTheme === 'dark') {
      setTheme('dark');
      document.documentElement.classList.add('dark');
    }
    const savedLocale = window.localStorage.getItem('sw_locale');
    if (savedLocale === 'en' || savedLocale === 'th') {
      setLocale(savedLocale);
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    window.localStorage.setItem('sw_theme', next);
    document.documentElement.classList.toggle('dark', next === 'dark');
  };

  const toggleLocale = () => {
    const next = locale === 'th' ? 'en' : 'th';
    setLocale(next);
    window.localStorage.setItem('sw_locale', next);
  };

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        const res = await apiFetch<{ user: AuthenticatedUser }>('/auth/me');
        return res.user;
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === 401) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  const user = meQuery.data ?? null;

  const hasPermission = (perm?: PermissionCode): boolean => {
    if (!perm) return true;
    if (!user) return false;
    return user.permissions.includes(perm);
  };

  const refetchUser = async () => {
    await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
  };

  const setUserImmediate = (u: AuthenticatedUser | null) => {
    queryClient.setQueryData(['auth', 'me'], u);
  };

  return (
    <AppContext.Provider
      value={{
        user,
        isLoadingUser: meQuery.isLoading,
        hasPermission,
        refetchUser,
        setUserImmediate,
        locale,
        toggleLocale,
        theme,
        toggleTheme,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AppContextProvider>{children}</AppContextProvider>
    </QueryClientProvider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside Providers');
  }
  return ctx;
}
