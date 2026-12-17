import { requireSession } from '@/lib/server';
import { PermissionProvider } from '@/components/permissions';
import { AppHeader } from '@/components/app-header';

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  return (
    <PermissionProvider permissions={session.permissions}>
      <AppHeader expiresAt={session.exp} />
      {children}
    </PermissionProvider>
  );
}
