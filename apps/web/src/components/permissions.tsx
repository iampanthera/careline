'use client';

import { createContext, useContext, type ComponentType, type ReactNode } from 'react';
import type { Permission } from '@/lib/permissions';

const PermissionContext = createContext<readonly Permission[]>([]);

export function PermissionProvider({
  permissions,
  children,
}: {
  permissions: readonly Permission[];
  children: ReactNode;
}) {
  return <PermissionContext.Provider value={permissions}>{children}</PermissionContext.Provider>;
}

export function useCanAny(...permissions: Permission[]) {
  const granted = useContext(PermissionContext);
  return permissions.some((permission) => granted.includes(permission));
}

export function Can({ permission, children }: { permission: Permission; children: ReactNode }) {
  return useCanAny(permission) ? children : null;
}

export function withPermission<Props extends object>(
  permission: Permission,
  Component: ComponentType<Props>,
) {
  function Guarded(props: Props) {
    return useCanAny(permission) ? <Component {...props} /> : null;
  }
  Guarded.displayName = `withPermission(${permission}, ${Component.displayName ?? Component.name})`;
  return Guarded;
}
