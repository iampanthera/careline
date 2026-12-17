'use client';

import { LogOut } from 'lucide-react';
import { Brand } from './brand';
import { Button } from './ui/button';
import { signOut } from '@/lib/api';
import { useSessionExpiry } from '@/lib/use-session-expiry';

export function AppHeader({ expiresAt }: { expiresAt: number }) {
  useSessionExpiry(expiresAt);
  return (
    <header className="border-b bg-card">
      <div className="wrap flex h-18 items-center justify-between">
        <Brand />
        <Button variant="ghost" className="px-2" aria-label="Logout" onClick={() => void signOut()}>
          <LogOut />
          <span className="hidden sm:inline">Logout</span>
        </Button>
      </div>
    </header>
  );
}
