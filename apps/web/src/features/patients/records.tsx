import { ChevronRight } from 'lucide-react';
import { SortableHeader } from '@/components/ui/sortable-header';
import { useCanAny } from '@/components/permissions';
import { RowActions } from './patient-actions';
import { formatDate, formatPhone, fullName } from './formatters';
import { type OpenPanel, type Patient, type Sort, type Filters, sortNames } from './schema';
import { Avatar } from './avatar';

export function Records({
  data,
  open,
  filters,
  sort,
}: {
  data: Patient[];
  open: (value: OpenPanel) => void;
  filters: Filters;
  sort: (field: Sort) => void;
}) {
  const showActions = useCanAny('patients.edit', 'patients.delete');
  function column(field: Sort) {
    return (
      <SortableHeader
        label={sortNames[field]}
        order={filters.sortBy === field ? filters.sortOrder : undefined}
        onSort={() => sort(field)}
      />
    );
  }
  return (
    <>
      <table className="hidden w-full table-fixed text-left lg:table">
        <caption className="sr-only">
          Patient directory. Select a first name for patient details.
        </caption>
        <colgroup>
          <col className="w-[16%]" />
          <col className="w-[12%]" />
          <col />
          <col className="w-[14%]" />
          <col className="w-[14%]" />
          <col className="w-[12%]" />
          {showActions && <col className="w-[10%]" />}
        </colgroup>
        <thead className="border-y bg-muted text-[13px] text-neutral [&_th]:font-semibold">
          <tr>
            <th scope="col" className="pl-6">
              First Name
            </th>
            {column('lastName')}
            <th scope="col">Email</th>
            <th scope="col">Phone</th>
            {column('dob')}
            {column('createdAt')}
            {showActions && (
              <th scope="col" className="pr-6 text-right">
                Actions
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y text-[13px] xl:text-sm">
          {data.map((p) => {
            const view = () => open({ type: 'detail', patient: p });
            return (
              <tr
                key={p.id}
                onClick={view}
                className="group h-[65px] cursor-pointer transition-colors hover:bg-accent/35 focus-within:bg-accent/35"
              >
                <td className="pr-2 pl-6">
                  <div className="flex items-center gap-3">
                    <Avatar patient={p} />
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        view();
                      }}
                      aria-label={'View ' + fullName(p)}
                      className="truncate rounded font-semibold group-hover:text-primary"
                    >
                      {p.firstName}
                    </button>
                  </div>
                </td>
                <td className="truncate pr-3 font-semibold">{p.lastName}</td>
                <td className="truncate pr-3 text-neutral" title={p.email}>
                  {p.email}
                </td>
                <td className="truncate pr-2">{formatPhone(p.phoneNumber)}</td>
                <td>{formatDate(p.dob)}</td>
                <td className="text-neutral">{formatDate(p.createdAt)}</td>
                {showActions && (
                  <td className="pr-4">
                    <RowActions patient={p} open={open} />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <ul className="grid gap-3 px-4 pb-4 md:grid-cols-2 lg:hidden">
        {data.map((p) => (
          <li key={p.id} className="rounded-xl border px-4 py-3.5">
            <div className="relative">
              <span className="flex items-center gap-2.5">
                <Avatar patient={p} />
                <span className="min-w-0 flex-1">
                  <button
                    type="button"
                    className="block max-w-full truncate rounded text-left font-semibold after:absolute after:inset-0"
                    aria-label={'View ' + fullName(p)}
                    onClick={() => open({ type: 'detail', patient: p })}
                  >
                    {fullName(p)}
                  </button>
                  <span className="block truncate text-[13px] text-neutral">{p.email}</span>
                </span>
                <ChevronRight size={17} className="text-neutral" />
              </span>
              <span className="mt-4 grid grid-cols-2 gap-2 text-[13px]">
                <span className="truncate">
                  <span className="mb-1 block text-xs text-neutral">Phone</span>
                  {formatPhone(p.phoneNumber)}
                </span>
                <span>
                  <span className="mb-1 block text-xs text-neutral">Date of birth</span>
                  {formatDate(p.dob)}
                </span>
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t pt-2 text-xs text-neutral">
              Added {formatDate(p.createdAt)}
              {showActions && <RowActions patient={p} open={open} />}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
