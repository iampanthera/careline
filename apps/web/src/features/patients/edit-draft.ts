import type { Patient, PatientInput } from './schema';

export function editable({ firstName, lastName, email, phoneNumber, dob }: Patient): PatientInput {
  return { firstName, lastName, email, phoneNumber, dob: dob.slice(0, 10) };
}

const labels: Record<keyof PatientInput, string> = {
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email address',
  phoneNumber: 'Phone number',
  dob: 'Date of birth',
};

// Reapply only the fields the user changed. Show the saved values for overlapping edits.
export function mergeDraft(original: Patient, draft: PatientInput, latest: Patient) {
  const before = editable(original);
  const values = editable(latest);
  const conflicts: string[] = [];
  for (const key of Object.keys(labels) as (keyof PatientInput)[]) {
    if (before[key] === draft[key]) continue;
    if (before[key] !== values[key] && values[key] !== draft[key]) {
      conflicts.push(labels[key] + ' currently saved as ' + values[key]);
    }
    values[key] = draft[key];
  }
  return { values, conflicts };
}
