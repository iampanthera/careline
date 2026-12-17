'use client';
import { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Can, useCanAny } from '@/components/permissions';
import { AddPatientButton } from './patient-actions';
import { ApiError } from '@/lib/api';
import type { OpenPanel } from './schema';
import { usePatientFilters } from './use-patient-filters';
import { Results } from './results';
import { Toolbar } from './controls';
import { usePatients } from './queries';
import { type Change, usePatientMutation } from './use-patient-mutation';
import { Details } from './details';
import { DeleteDialog } from './delete-dialog';
import { PatientForm } from './patient-form';

export function Directory() {
  const router = useRouter();
  const canManage = useCanAny('patients.create', 'patients.edit', 'patients.delete');
  const controls = usePatientFilters();
  const { filters, update } = controls;
  const query = usePatients(filters);
  const mutation = usePatientMutation(filters);
  const [panel, setPanel] = useState<OpenPanel | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { data, isFetching, refetch } = query;
  function open(value: OpenPanel) {
    if (!panel && document.activeElement instanceof HTMLElement)
      opener.current = document.activeElement;
    setPanel(value);
  }
  function close() {
    setPanel(null);
    requestAnimationFrame(() => {
      const el = opener.current;
      (el?.isConnected && el !== document.body ? el : heading.current)?.focus();
    });
  }
  async function commit(change: Change) {
    try {
      await mutation.mutateAsync(change);
      close();
      if (change.type === 'delete' && data?.data.length === 1 && filters.page > 1)
        update({ page: filters.page - 1 });
      toast.success(
        { delete: 'Patient deleted', create: 'Patient added', edit: 'Patient updated' }[
          change.type
        ],
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        // The server may have revoked access while this form was open.
        close();
        router.refresh();
      }
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'Connection lost. Check your changes before retrying.',
      );
      throw error;
    }
  }
  const count = data?.total;
  return (
    <>
      <main className="wrap pt-7 pb-12 sm:pt-10">
        <div className="mb-6 flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-3">
              <h1
                ref={heading}
                tabIndex={-1}
                className="text-[27px] font-semibold tracking-[-.04em] outline-none sm:text-[32px]"
              >
                Patients
              </h1>
              {count !== undefined && (
                <span className="rounded-full bg-accent px-2.5 py-1 text-[13px] font-semibold text-primary">
                  {count}
                </span>
              )}
            </div>
            <p className="mt-1 hidden text-[15px] text-neutral sm:block">
              {canManage ? 'View and manage' : 'View'} your clinic’s patient records.
            </p>
          </div>
          <AddPatientButton onClick={() => open({ type: 'create' })}>
            <Plus />
            Add patient
          </AddPatientButton>
        </div>
        <section className="panel" aria-label="Patient records">
          <Toolbar
            searchValue={controls.searchValue}
            search={controls.search}
            filters={filters}
            update={update}
            refresh={() => {
              router.refresh();
              void refetch();
            }}
            busy={isFetching}
          />
          <div role="status" aria-live="polite" className="sr-only">
            {isFetching ? 'Loading patients' : count !== undefined ? count + ' patients found' : ''}
          </div>

          <Results query={query} controls={controls} open={open} />
        </section>
      </main>
      {panel?.type === 'detail' && (
        <Details
          id={panel.patient.id}
          close={close}
          edit={(patient) => open({ type: 'edit', patient })}
        />
      )}
      {panel?.type === 'delete' && (
        <Can permission="patients.delete">
          <DeleteDialog
            patient={panel.patient}
            onClose={close}
            onDelete={() => commit({ type: 'delete', patient: panel.patient })}
          />
        </Can>
      )}
      {(panel?.type === 'create' || panel?.type === 'edit') && (
        <Can permission={`patients.${panel.type}`}>
          <PatientForm
            patient={panel.type === 'edit' ? panel.patient : undefined}
            onClose={close}
            onSave={(values, current) =>
              commit(
                current ? { type: 'edit', patient: current, values } : { type: 'create', values },
              )
            }
          />
        </Can>
      )}
    </>
  );
}
