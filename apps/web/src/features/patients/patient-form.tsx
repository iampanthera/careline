'use client';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Dialog } from 'radix-ui';
import { LoaderCircle } from 'lucide-react';
import { DialogCloseButton } from '@/components/ui/dialog-close-button';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import type { Patient, PatientInput } from './schema';
import { patientSchema } from './schema';
import { today } from './formatters';
import { useOnline } from '@/lib/use-online';
import { fetchPatient } from './patients.api';
import { editable, mergeDraft } from './edit-draft';
import { ApiError } from '@/lib/api';

type FormProps = {
  patient?: Patient;
  onSave: (values: PatientInput, current?: Patient) => Promise<void>;
  onClose: () => void;
};
export function PatientForm({ patient, onSave, onClose }: FormProps) {
  const online = useOnline();
  const [base, setBase] = useState(patient);
  const [needsReview, setNeedsReview] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [review, setReview] = useState<string[]>();
  const [missing, setMissing] = useState(false);
  const {
    register,
    getValues,
    reset,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PatientInput>({
    resolver: zodResolver(patientSchema),
    defaultValues: patient ? editable(patient) : undefined,
  });
  const busy = isSubmitting || reviewing;
  const canSave = online && !busy && !needsReview && !missing;
  async function reviewLatest() {
    if (!base) return;
    setReviewing(true);
    try {
      const latest = await fetchPatient(base.id);
      const { values, conflicts } = mergeDraft(base, getValues(), latest);
      reset(values);
      setBase(latest);
      setNeedsReview(false);
      setReview(conflicts);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) setMissing(true);
      else setError('root', { message: 'Unable to refresh this patient. Try again.' });
    } finally {
      setReviewing(false);
    }
  }
  async function submit(values: PatientInput) {
    if (!canSave) return;
    try {
      await onSave(values, base);
    } catch (error) {
      if (error instanceof ApiError && error.status === 412) {
        setReview(undefined);
        setNeedsReview(true);
      } else if (error instanceof ApiError && error.status === 404) setMissing(true);
      else if (error instanceof ApiError && error.status === 409)
        setError('email', { message: error.message }, { shouldFocus: true });
      else setError('root', { message: 'Unable to save changes. Please try again.' });
    }
  }
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-xl font-semibold tracking-tight">
              {patient ? 'Edit patient' : 'Add patient'}
            </Dialog.Title>
            <DialogCloseButton disabled={busy} />
          </div>
          <Dialog.Description className="mt-1 text-neutral">
            All fields are required.
          </Dialog.Description>
          <form noValidate onSubmit={handleSubmit(submit)} className="mt-6 space-y-4">
            <fieldset disabled={busy} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="First name"
                  id="firstName"
                  autoComplete="off"
                  {...register('firstName')}
                  error={errors.firstName?.message}
                />
                <Field
                  label="Last name"
                  id="lastName"
                  autoComplete="off"
                  {...register('lastName')}
                  error={errors.lastName?.message}
                />
              </div>
              <Field
                label="Email address"
                id="email"
                type="email"
                autoComplete="off"
                {...register('email')}
                error={errors.email?.message}
              />
              <Field
                label="Phone number"
                id="phoneNumber"
                type="tel"
                placeholder="(415) 555-0123"
                autoComplete="off"
                {...register('phoneNumber')}
                error={errors.phoneNumber?.message}
              />
              <Field
                label="Date of birth"
                id="dob"
                type="date"
                max={today()}
                {...register('dob')}
                error={errors.dob?.message}
              />
            </fieldset>
            {!online && (
              <p role="alert" className="text-warning">
                You’re offline. Your draft is here. Reconnect and save when ready.
              </p>
            )}
            {missing ? (
              <p role="alert" className="text-error">
                This patient is no longer available. Your changes were not saved.
              </p>
            ) : needsReview ? (
              <div role="alert" className="space-y-2 rounded-lg border p-3 text-warning">
                <p>
                  Someone else updated this patient. Load the latest record to review your changes
                  before saving.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!online || busy}
                  onClick={reviewLatest}
                >
                  {reviewing ? 'Loading…' : 'Review latest'}
                </Button>
              </div>
            ) : (
              review && (
                <div
                  role="status"
                  className="space-y-2 rounded-lg border p-3 text-warning wrap-anywhere"
                >
                  <p>
                    Latest record loaded. Your edits are still in the form. Review them before
                    saving.
                  </p>
                  {review.map((note) => (
                    <p key={note}>{note}</p>
                  ))}
                </div>
              )
            )}
            {errors.root && (
              <p className="text-error" role="alert">
                {errors.root.message}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3 border-t pt-5">
              <Dialog.Close asChild>
                <Button type="button" variant="outline" disabled={busy}>
                  Cancel
                </Button>
              </Dialog.Close>
              <Button type="submit" disabled={!canSave}>
                {isSubmitting && <LoaderCircle className="animate-spin" />}
                {patient ? 'Save changes' : 'Create patient'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
