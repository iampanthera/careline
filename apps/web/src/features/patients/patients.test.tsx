import { editable, mergeDraft } from './edit-draft';
import { it, expect, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PermissionProvider } from '@/components/permissions';
import { patientActions, type Permission } from '@/lib/permissions';
import { matches } from './use-patient-mutation';
import { Directory } from './directory';
import { PatientForm } from './patient-form';
import { patientSchema } from './schema';
import type { Patient } from './schema';
const refresh = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ refresh }),
}));
const patient: Patient = {
  id: '00000000-0000-4000-8000-000000000001',
  version: 1,
  firstName: 'Olivia',
  lastName: 'Adams',
  dob: '1992-02-29T00:00:00.000Z',
  phoneNumber: '+14155550100',
  email: 'olivia@example.com',
  createdAt: '2026-03-01T00:00:00.000Z',
  updatedAt: '2026-03-01T00:00:00.000Z',
  deletedAt: null,
};
const page = { data: [patient], total: 1, page: 1, limit: 10 };
function directory(permissions: readonly Permission[]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <PermissionProvider permissions={permissions}>
        <Directory />
      </PermissionProvider>
    </QueryClientProvider>,
  );
  return client;
}
it('matches optimistic additions against every word and keeps phone searches contiguous', () => {
  const values = editable(patient);
  expect(matches(values, '  ADAMS   olivia  ')).toBe(true);
  expect(matches(values, 'Adams, Olivia')).toBe(true);
  expect(matches(values, '  ,Adams,,OLIVIA, ')).toBe(true);
  expect(matches(values, 'Adams,James')).toBe(false);
  expect(matches(values, 'Olivia smith')).toBe(false);
  expect(matches(values, 'Adams example.com')).toBe(true);
  expect(matches(values, '(415) 555-0100')).toBe(true);
  expect(matches(values, '415 0100')).toBe(false);
  expect(matches(values, '   ')).toBe(true);
});

it('validates calendar dates, names and phone numbers', () => {
  expect(patientSchema.safeParse({ ...patient, dob: '1992-02-29' }).success).toBe(true);
  expect(patientSchema.safeParse({ ...editable(patient), lastName: '𠮷田' }).success).toBe(true);
  for (const invalid of [
    { dob: '1990-02-29' },
    { phoneNumber: '12' },
    { firstName: '  ' },
    { firstName: 'A\0da' },
    { lastName: 'Adams\0' },
    { firstName: 'A\ud800da' },
    { lastName: 'Adams\udc00' },
    { dob: '2999-01-01' },
    { email: 'oops' },
  ])
    expect(patientSchema.safeParse({ ...patient, dob: '1992-02-29', ...invalid }).success).toBe(
      false,
    );
});
it('announces field errors and blocks invalid submissions', async () => {
  const save = vi.fn();
  const user = userEvent.setup();
  render(<PatientForm patient={patient} onSave={save} onClose={vi.fn()} />);
  await user.clear(screen.getByLabelText('Email address'));
  await user.type(screen.getByLabelText('Email address'), 'invalid');
  await user.clear(screen.getByLabelText('Date of birth'));
  await user.type(screen.getByLabelText('Date of birth'), '2999-02-28');
  await user.click(screen.getByText('Save changes'));
  expect(await screen.findByText('Enter a valid email address')).toBeVisible();
  expect(screen.getByText(/cannot be in the future/)).toBeVisible();
  expect(save).not.toHaveBeenCalled();
});
it.each([
  { label: 'all permissions', permissions: patientActions, create: true, edit: true, remove: true },
  {
    label: 'no permissions',
    permissions: [],
    create: false,
    edit: false,
    remove: false,
  },
  {
    label: 'create only',
    permissions: ['patients.create'],
    create: true,
    edit: false,
    remove: false,
  },
  { label: 'edit only', permissions: ['patients.edit'], create: false, edit: true, remove: false },
  {
    label: 'delete only',
    permissions: ['patients.delete'],
    create: false,
    edit: false,
    remove: true,
  },
] as const)(
  'shows the permitted actions in the table, cards and drawer for $label',
  async ({ permissions, create, edit, remove }) => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        Response.json(url.startsWith('/api/patients?') ? page : patient),
      ),
    );
    directory(permissions);
    const views = await screen.findAllByLabelText('View Olivia Adams');
    expect(screen.queryAllByRole('button', { name: 'Add patient' })).toHaveLength(create ? 1 : 0);
    expect(screen.queryAllByRole('columnheader', { name: 'Actions' })).toHaveLength(
      edit || remove ? 1 : 0,
    );
    // Both the desktop table and mobile card are mounted in jsdom.
    expect(screen.queryAllByLabelText('Edit Olivia Adams')).toHaveLength(edit ? 2 : 0);
    expect(screen.queryAllByLabelText('Delete Olivia Adams')).toHaveLength(remove ? 2 : 0);
    await user.click(views[0]!);
    await screen.findByRole('heading', { name: 'Olivia Adams' });
    expect(screen.queryAllByRole('button', { name: 'Edit patient' })).toHaveLength(edit ? 1 : 0);
    if (edit) {
      await user.click(screen.getByRole('button', { name: 'Edit patient' }));
      expect(await screen.findByRole('button', { name: 'Save changes' })).toBeEnabled();
    }
  },
);

it('refreshes session permissions and closes the dialog when a grant was revoked', async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init: RequestInit) =>
      init.method === 'DELETE'
        ? Response.json({ message: 'Permission revoked' }, { status: 403 })
        : Response.json(page),
    ),
  );
  directory(['patients.delete']);
  await user.click((await screen.findAllByLabelText('Delete Olivia Adams'))[0]!);
  await user.click(screen.getByText('Delete patient'));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(screen.getAllByLabelText('View Olivia Adams')).toHaveLength(2);
});

it('removes optimistically and restores the snapshot on 503 before revalidation finishes', async () => {
  const user = userEvent.setup();
  let fail!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => {
    fail = resolve;
  });
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json(page))
    .mockReturnValueOnce(pending)
    .mockImplementation(() => new Promise(() => {}));
  vi.stubGlobal('fetch', fetchMock);
  const client = directory(patientActions);
  const cached = () => client.getQueriesData({ queryKey: ['patients', 'list'] })[0]?.[1];
  await user.click((await screen.findAllByLabelText('Delete Olivia Adams'))[0]!);
  await user.click(screen.getByText('Delete patient'));
  await waitFor(() => expect(cached()).toEqual({ ...page, total: 0, data: [] }));
  await act(async () => fail(Response.json({ message: 'Retry' }, { status: 503 })));
  await waitFor(() => expect(cached()).toEqual(page));
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it('keeps explicit edits while adopting newer values for untouched fields', () => {
  const latest = { ...patient, lastName: 'Hill', phoneNumber: '4155550180', version: 2 };
  const result = mergeDraft(patient, { ...editable(patient), lastName: 'Cooper' }, latest);
  expect(result.values).toEqual({ ...editable(latest), lastName: 'Cooper' });
  expect(result.conflicts).toEqual(['Last name currently saved as Hill']);
});

it('keeps malformed successful responses out of the patient cache', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json({ data: [{ ...patient, version: undefined }], page: 1, total: 1, limit: 10 }),
    ),
  );
  const client = directory([]);
  expect(await screen.findByText('Unable to load patients')).toBeVisible();
  expect(client.getQueriesData({ queryKey: ['patients', 'list'] })[0]?.[1]).toBeUndefined();
});

it('keeps the committed version in the list and drawer when refresh fails', async () => {
  const user = userEvent.setup();
  const saved = { ...patient, version: 2, firstName: 'Ava' };
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json(page))
      .mockResolvedValueOnce(Response.json(saved))
      .mockImplementation(async () => Response.json({ message: 'Unavailable' }, { status: 503 })),
  );
  const client = directory(patientActions);
  await user.click((await screen.findAllByLabelText('Edit Olivia Adams'))[0]!);
  await user.clear(screen.getByLabelText('First name'));
  await user.type(screen.getByLabelText('First name'), 'Ava');
  await user.click(screen.getByText('Save changes'));
  await screen.findByText(/Couldn’t refresh/);
  expect(client.getQueryData(['patients', 'detail', saved.id])).toEqual(saved);
  expect(client.getQueriesData({ queryKey: ['patients', 'list'] })[0]?.[1]).toEqual({
    ...page,
    data: [saved],
  });
  await user.click(screen.getAllByLabelText('View Ava Adams')[0]!);
  expect(await screen.findByText(/may be out of date/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Edit patient' })).toBeDisabled();
});
