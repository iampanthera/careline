import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type Change, savePatient } from './patients.api';
import { patientKeys } from './queries';
import type { Filters, Patient, PatientInput, PatientPage } from './schema';

export type { Change };

const phonePattern = /^[\d ().+-]+$/;

export function matches(values: PatientInput, search: string) {
  const input = search.trim().toLowerCase();
  const terms = phonePattern.test(input) ? [input] : input.split(/[\s,]+/).filter(Boolean);
  const fields = [values.firstName, values.lastName, values.email].map((v) => v.toLowerCase());
  const phone = values.phoneNumber.replace(/[ ().-]/g, '');
  return terms.every((term) => {
    const digits = phonePattern.test(term) ? term.replace(/\D/g, '') : '';
    return fields.some((v) => v.includes(term)) || phone.includes(digits || term);
  });
}

function replace(page: PatientPage, id: string, patient: Patient | null): PatientPage {
  if (!page.data.some((item) => item.id === id)) return page;
  if (!patient)
    return { ...page, total: page.total - 1, data: page.data.filter((item) => item.id !== id) };
  return { ...page, data: page.data.map((item) => (item.id === id ? patient : item)) };
}

function optimistic(
  page: PatientPage,
  change: Change,
  search: string,
  draftId: string,
): PatientPage {
  if (change.type === 'delete') return replace(page, change.patient.id, null);
  if (change.type === 'edit')
    return replace(page, change.patient.id, { ...change.patient, ...change.values });
  if (!matches(change.values, search)) return page;
  const now = new Date().toISOString();
  const draft = {
    ...change.values,
    id: draftId,
    version: 0,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  return { ...page, total: page.total + 1, data: [draft, ...page.data].slice(0, page.limit) };
}

export function usePatientMutation(filters: Filters) {
  const client = useQueryClient();
  return useMutation({
    // Never queue a clinical write for automatic replay on reconnect.
    networkMode: 'always',
    retry: false,
    mutationFn: savePatient,
    onMutate: async (change) => {
      const key = patientKeys.list(filters);
      await client.cancelQueries({ queryKey: patientKeys.all });
      const previous = client.getQueryData<PatientPage>(key);
      const id = change.type === 'create' ? 'draft-' + crypto.randomUUID() : change.patient.id;
      if (previous) client.setQueryData(key, optimistic(previous, change, filters.search, id));
      return { key, previous, id };
    },
    onSuccess: async (saved, _, snapshot) => {
      // Reconcile the committed result even if every subsequent read fails.
      await client.cancelQueries({ queryKey: patientKeys.all });
      const { id } = snapshot;
      client.setQueriesData<PatientPage>(
        { queryKey: patientKeys.lists },
        (page) => page && replace(page, id, saved),
      );
      if (saved) client.setQueryData(patientKeys.detail(saved.id), saved);
      else client.removeQueries({ queryKey: patientKeys.detail(id) });
    },
    onError: (_error, _change, snapshot) => {
      if (snapshot?.previous) client.setQueryData(snapshot.key, snapshot.previous);
    },
    onSettled: () => {
      // Background revalidation owns sorting and totals. It must not lock the dialog.
      void client.invalidateQueries({ queryKey: patientKeys.all });
    },
  });
}
