import type { Patient } from './schema';
const colors = [
  'bg-teal-100 text-teal-900',
  'bg-violet-100 text-violet-900',
  'bg-amber-100 text-amber-900',
  'bg-sky-100 text-sky-900',
  'bg-rose-100 text-rose-900',
  'bg-indigo-100 text-indigo-900',
];
export function Avatar({ patient: p, large = false }: { patient: Patient; large?: boolean }) {
  const index = (p.firstName.charCodeAt(0) + p.lastName.charCodeAt(0)) % colors.length;
  return (
    <span
      aria-hidden="true"
      className={`inline-grid shrink-0 place-items-center rounded-full font-semibold uppercase ${large ? 'size-16 text-xl' : 'size-9 text-[13px]'} ${colors[index]}`}
    >
      {p.firstName[0]}
      {p.lastName[0]}
    </span>
  );
}
