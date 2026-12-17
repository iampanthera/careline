import { ShieldCheck, UserRound } from 'lucide-react';
import type { Session } from '@/lib/session';

const labels = {
  admin: { name: 'Admin', Icon: ShieldCheck },
  user: { name: 'Viewer', Icon: UserRound },
};

export function RoleLabel({ role, email }: Pick<Session, 'role' | 'email'>) {
  const { name, Icon } = labels[role];
  return (
    <>
      <span className="rounded-full bg-accent p-2 text-primary">
        <Icon />
      </span>
      <span className="min-w-0 text-left">
        {name}
        <span className="mt-0.5 block truncate text-xs font-normal text-neutral">{email}</span>
      </span>
    </>
  );
}
