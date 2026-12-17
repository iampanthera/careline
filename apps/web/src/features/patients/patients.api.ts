import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { queryString } from './filters';
import {
  patientPage,
  patientRecord,
  type Filters,
  type Patient,
  type PatientInput,
} from './schema';

export type Change =
  | { type: 'create'; values: PatientInput }
  | { type: 'edit'; patient: Patient; values: PatientInput }
  | { type: 'delete'; patient: Patient };

export const fetchPatients = (filters: Filters, signal: AbortSignal) =>
  api('patients?' + queryString(filters), patientPage, { signal });
export const fetchPatient = (id: string, signal?: AbortSignal) =>
  api('patients/' + id, patientRecord, { signal });

export async function savePatient(change: Change) {
  if (!navigator.onLine) throw new ApiError(0, 'You’re offline. Reconnect and submit again.');
  if (change.type === 'create') {
    return api('patients', patientRecord, { method: 'POST', body: JSON.stringify(change.values) });
  }
  const path = 'patients/' + change.patient.id;
  const headers = { 'If-Match': '"' + change.patient.version + '"' };
  if (change.type === 'delete') {
    await api(path, z.object({ ok: z.literal(true) }), { method: 'DELETE', headers });
    return null;
  }
  return api(path, patientRecord, { method: 'PUT', headers, body: JSON.stringify(change.values) });
}
