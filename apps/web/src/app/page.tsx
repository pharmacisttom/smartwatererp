'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Droplets } from 'lucide-react';
import { useAppContext } from '@/components/providers/Providers';

export default function HomePage() {
  const router = useRouter();
  const { user, isLoadingUser } = useAppContext();

  useEffect(() => {
    if (!isLoadingUser) {
      router.replace(user ? '/dashboard' : '/login');
    }
  }, [isLoadingUser, user, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
      <div className="flex items-center gap-2 text-[#0369A1]">
        <Droplets className="h-6 w-6 animate-pulse" />
        <span className="text-sm font-medium">SmartWater ERP...</span>
      </div>
    </div>
  );
}
