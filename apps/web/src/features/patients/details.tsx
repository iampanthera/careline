import type { Patient } from './schema';
import { Dialog } from 'radix-ui';
import { CalendarDays, Clock3, Mail, Pencil, Phone } from 'lucide-react';
import { DialogCloseButton } from '@/components/ui/dialog-close-button';
import { Button } from '@/components/ui/button';
import { age, formatDate, formatPhone, fullName } from './formatters';
import { ApiError } from '@/lib/api';
import { useOnline } from '@/lib/use-online';
import { usePatient } from './queries';
import { EditPatientButton } from './patient-actions';
import { Avatar } from './avatar';

export function Details({
  id,
  close,
  edit,
}: {
  id: string;
  close: () => void;
  edit: (patient: Patient) => void;
}) {
  const { data: p, isPending, isFetching, error, refetch } = usePatient(id);
  const online = useOnline();
  const missing = error instanceof ApiError && error.status === 404;
  const stale = !!error || !online;

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-50 w-full max-w-[440px] overflow-y-auto bg-card p-6 shadow-xl duration-250 data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:animate-in data-[state=open]:slide-in-from-right">
          <header className="flex items-center justify-between">
            <Dialog.Title className="text-lg font-semibold">Patient details</Dialog.Title>
            <DialogCloseButton />
          </header>
          <Dialog.Description className="sr-only">
            Patient contact information and record dates
          </Dialog.Description>
          {missing ? (
            <p role="alert" className="mt-8">
              This patient is no longer available.
            </p>
          ) : p ? (
            <>
              {stale && (
                <div className="mt-5 space-y-2 rounded-lg border p-3 text-warning" role="alert">
                  <p>These details may be out of date. Refresh before editing.</p>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isFetching || !online}
                    onClick={() => refetch()}
                  >
                    Retry
                  </Button>
                </div>
              )}
              <div className="mt-8 flex items-center gap-4">
                <Avatar patient={p} large />
                <div className="min-w-0 wrap-anywhere">
                  <h3 className="text-2xl font-semibold tracking-tight">{fullName(p)}</h3>
                  <p className="mt-1 text-neutral">{age(p.dob)} years old</p>
                </div>
              </div>
              <dl className="my-8 divide-y border-y">
                {(
                  [
                    [Mail, 'Email address', p.email],
                    [Phone, 'Phone number', formatPhone(p.phoneNumber)],
                    [CalendarDays, 'Date of birth', formatDate(p.dob)],
                    [Clock3, 'Added', formatDate(p.createdAt, true)],
                    [Clock3, 'Last updated', formatDate(p.updatedAt, true)],
                  ] as const
                ).map(([Icon, title, value]) => (
                  <div key={title} className="py-4">
                    <dt className="flex items-center gap-3 text-[13px] text-neutral">
                      <Icon size={16} />
                      {title}
                    </dt>
                    <dd className="mt-1 pl-7 font-medium wrap-anywhere">{value}</dd>
                  </div>
                ))}
              </dl>
              <EditPatientButton
                className="w-full"
                disabled={isFetching || stale}
                onClick={() => edit(p)}
              >
                <Pencil />
                Edit patient
              </EditPatientButton>
            </>
          ) : !online ? (
            <p role="alert" className="mt-8">
              You’re offline. Reconnect to load this patient.
            </p>
          ) : isPending ? (
            <p role="status" className="mt-10">
              Loading patient…
            </p>
          ) : (
            <div role="alert" className="mt-10 space-y-4">
              <p>Unable to load this patient.</p>
              <Button variant="outline" onClick={() => refetch()}>
                Retry
              </Button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
