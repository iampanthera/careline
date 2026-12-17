import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { sessionSchema } from '@/lib/session';
import { Can, PermissionProvider, withPermission } from './permissions';

it('keeps protected content unmounted without a grant and removes it on revocation', () => {
  const renderAction = vi.fn();
  const Edit = withPermission('patients.edit', function Edit({ label }: { label: string }) {
    renderAction();
    return <button>{label}</button>;
  });
  const controls = (
    <>
      <Edit label="Edit patient" />
      <Can permission="patients.delete">
        <button>Delete patient</button>
      </Can>
    </>
  );
  const { rerender } = render(controls);
  expect(renderAction).not.toHaveBeenCalled();
  expect(screen.queryByRole('button')).toBeNull();

  rerender(<PermissionProvider permissions={['patients.edit']}>{controls}</PermissionProvider>);
  expect(screen.getByRole('button', { name: 'Edit patient' })).toBeEnabled();
  expect(screen.queryByText('Delete patient')).toBeNull();

  rerender(<PermissionProvider permissions={['patients.delete']}>{controls}</PermissionProvider>);
  expect(screen.getByRole('button', { name: 'Delete patient' })).toBeEnabled();
  expect(screen.queryByText('Edit patient')).toBeNull();
});

const identity = { email: 'admin@example.org', role: 'admin', exp: 2000000000 };

it('uses only the grants on the session, even when the role is Admin', () => {
  const session = sessionSchema.parse({
    ...identity,
    permissions: ['patients.edit', 'future.write', 'patients.edit'],
  });
  expect(session.permissions).toEqual(['patients.edit']);
  render(
    <PermissionProvider permissions={session.permissions}>
      <Can permission="patients.edit">
        <button>Edit</button>
      </Can>
      <Can permission="patients.delete">
        <button>Delete</button>
      </Can>
    </PermissionProvider>,
  );
  expect(screen.getByRole('button', { name: 'Edit' })).toBeVisible();
  expect(screen.queryByText('Delete')).toBeNull();
});

it('rejects missing or malformed session grants without deriving access from the role', () => {
  expect(sessionSchema.safeParse(identity).success).toBe(false);
  expect(sessionSchema.safeParse({ ...identity, permissions: [true] }).success).toBe(false);
  expect(sessionSchema.parse({ ...identity, permissions: [] }).permissions).toEqual([]);
});
