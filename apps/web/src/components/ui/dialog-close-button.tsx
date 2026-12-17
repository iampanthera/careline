import { Dialog } from 'radix-ui';
import { X } from 'lucide-react';
import { Button } from './button';

export function DialogCloseButton({ disabled }: { disabled?: boolean }) {
  return (
    <Dialog.Close asChild>
      <Button variant="ghost" size="compact" aria-label="Close" disabled={disabled}>
        <X />
      </Button>
    </Dialog.Close>
  );
}
