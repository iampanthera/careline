import { useQuery } from '@tanstack/react-query';
import { fetchPatient, fetchPatients } from './patients.api';
import type { Filters } from './schema';

export const patientKeys = {
  all: ['patients'] as const,
  lists: ['patients', 'list'] as const,
  list: (filters: Filters) => ['patients', 'list', filters] as const,
  detail: (id: string) => ['patients', 'detail', id] as const,
};
export function usePatients(filters: Filters) {
  return useQuery({
    queryKey: patientKeys.list(filters),
    queryFn: ({ signal }) => fetchPatients(filters, signal),
  });
}
export function usePatient(id: string) {
  return useQuery({
    queryKey: patientKeys.detail(id),
    queryFn: ({ signal }) => fetchPatient(id, signal),
    refetchOnMount: 'always',
  });
}
