import { useState } from 'react';
import { AlertDialog } from 'radix-ui';
import { LoaderCircle, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api';
import { useOnline } from '@/lib/use-online';
import type { Patient } from './schema';
import { fullName } from './formatters';

export function DeleteDialog({
  patient,
  onDelete,
  onClose,
}: {
  patient: Patient;
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const online = useOnline();
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay" />
        <AlertDialog.Content className="dialog max-w-md">
          <TriangleAlert className="mb-4 text-error" size={26} />
          <AlertDialog.Title className="text-xl font-semibold">Delete patient?</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-neutral">
            This will remove{' '}
            <strong className="wrap-anywhere text-foreground">{fullName(patient)}</strong> from the
            patient directory.
          </AlertDialog.Description>
          {!online && (
            <p className="mt-3 text-warning" role="alert">
              You’re offline. Reconnect before deleting.
            </p>
          )}
          {stale && (
            <p className="mt-3 text-error" role="alert">
              This record changed or was removed. Cancel and review the directory.
            </p>
          )}
          <div className="mt-6 flex justify-end gap-3">
            <AlertDialog.Cancel asChild>
              <Button variant="outline" disabled={busy}>
                Cancel
              </Button>
            </AlertDialog.Cancel>
            <Button
              variant="destructive"
              disabled={busy || !online || stale}
              onClick={async () => {
                setBusy(true);
                try {
                  await onDelete();
                } catch (error) {
                  if (error instanceof ApiError && [412, 404].includes(error.status))
                    setStale(true);
                  setBusy(false);
                }
              }}
            >
              {busy && <LoaderCircle className="animate-spin" />}Delete patient
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
