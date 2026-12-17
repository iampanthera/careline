import type { Patient } from './schema';
export const today = () => new Date().toISOString().slice(0, 10);
export const fullName = (p: Patient) => p.firstName + ' ' + p.lastName;
export function age(dob: string) {
  const date = today();
  return (
    Number(date.slice(0, 4)) - Number(dob.slice(0, 4)) - Number(date.slice(5) < dob.slice(5, 10))
  );
}
export function formatDate(iso: string, withTime = false) {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeZone: withTime ? undefined : 'UTC',
    ...(withTime ? { timeStyle: 'short' } : {}),
  }).format(new Date(iso));
}
export function formatPhone(value: string) {
  const digits = value.replace(/\D/g, '');
  const local = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  return local.length === 10 && (!value.startsWith('+') || digits.startsWith('1'))
    ? `(${local.slice(0, 3)}) ${local.slice(3, 6)}-${local.slice(6)}`
    : value;
}
