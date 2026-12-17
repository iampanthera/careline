import { z } from 'zod';
import { today } from './formatters';
const name = z
  .string()
  .trim()
  .min(1, 'Enter a name')
  .max(80)
  .regex(/\p{L}/u, 'Include a letter')
  .regex(/^\P{Surrogate}*$/u, 'Enter a name with valid characters')
  .refine((value) => !value.includes('\0'), 'Names cannot contain a null character');
export const patientSchema = z.object({
  firstName: name,
  lastName: name,
  email: z.string().trim().max(254).email('Enter a valid email address').toLowerCase(),
  phoneNumber: z
    .string()
    .trim()
    .max(32)
    .regex(/^(?=(?:\D*\d){7,15}\D*$)\+?[\d ().-]+$/, 'Enter a phone number with 7 to 15 digits'),
  dob: z.iso
    .date('Enter a valid date')
    .refine(
      (value) => value >= '0001-01-01' && value <= today(),
      'Date of birth cannot be in the future',
    ),
});

// Stored values include UTC timestamps and a normalized phone number.
// Read validation must not apply transformations intended for form input.
export const patientRecord = z.object({
  id: z.uuid(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().min(1),
  phoneNumber: z.string().min(1),
  dob: z.iso.datetime(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  deletedAt: z.null(),
  version: z.int().positive(),
});
export const patientPage = z.object({
  data: z.array(patientRecord),
  total: z.int().nonnegative(),
  page: z.int().positive(),
  limit: z.int().min(1).max(100),
});
export type PatientInput = z.infer<typeof patientSchema>;
export type Patient = z.infer<typeof patientRecord>;
export type PatientPage = z.infer<typeof patientPage>;
export type Sort = 'lastName' | 'dob' | 'createdAt';
export type Filters = {
  page: number;
  limit: number;
  sortBy: Sort;
  sortOrder: 'asc' | 'desc';
  search: string;
};
export type OpenPanel =
  { type: 'detail' | 'edit' | 'delete'; patient: Patient } | { type: 'create' };
export const sortNames: Record<Sort, string> = {
  lastName: 'Last Name',
  dob: 'Date of Birth',
  createdAt: 'Added',
};
