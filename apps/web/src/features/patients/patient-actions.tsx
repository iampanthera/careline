import { Pencil, Trash2 } from 'lucide-react';
import { withPermission } from '@/components/permissions';
import { Button } from '@/components/ui/button';
import { fullName } from './formatters';
import type { OpenPanel, Patient } from './schema';

export const AddPatientButton = withPermission('patients.create', Button);
export const EditPatientButton = withPermission('patients.edit', Button);
const DeletePatientButton = withPermission('patients.delete', Button);

type Actions = { patient: Patient; open: (value: OpenPanel) => void };
export function RowActions({ patient, open }: Actions) {
  return (
    <div
      className="flex items-center justify-end gap-0.5"
      onClick={(event) => event.stopPropagation()}
    >
      <EditPatientButton
        variant="ghost"
        size="compact"
        aria-label={'Edit ' + fullName(patient)}
        onClick={() => open({ type: 'edit', patient })}
        className="hover:bg-accent hover:text-primary [&_svg]:size-4"
      >
        <Pencil />
      </EditPatientButton>
      <DeletePatientButton
        variant="ghost"
        size="compact"
        aria-label={'Delete ' + fullName(patient)}
        onClick={() => open({ type: 'delete', patient })}
        className="hover:bg-error/10 hover:text-error [&_svg]:size-4"
      >
        <Trash2 />
      </DeletePatientButton>
    </div>
  );
}
