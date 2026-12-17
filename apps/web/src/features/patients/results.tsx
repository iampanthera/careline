import { CloudOff, SearchX, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import { Records } from './records';
import type { OpenPanel } from './schema';
import type { usePatients } from './queries';
import type { usePatientFilters } from './use-patient-filters';

type Props = {
  query: ReturnType<typeof usePatients>;
  controls: ReturnType<typeof usePatientFilters>;
  open: (panel: OpenPanel) => void;
};

export function Results({ query, controls, open }: Props) {
  const { data, isPending, isPaused, refetch, isError } = query;
  const { filters, sort, update, search } = controls;
  if (!data) {
    if (isPending && !isPaused) return <Skeleton />;
    return (
      <div className="grid justify-items-center gap-3 border-t px-6 py-24" role="alert">
        <CloudOff className="text-warning" size={36} />
        <h2 className="text-lg font-semibold">Unable to load patients</h2>
        <p className="text-neutral">
          {isPaused
            ? 'You’re offline. Reconnect to load patients.'
            : 'The directory is temporarily unavailable.'}
        </p>
        <Button disabled={isPaused} onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <>
      {(isError || isPaused) && (
        <div
          role="alert"
          className="flex items-center justify-center gap-3 border-t p-3 text-warning"
        >
          {isPaused ? 'Offline. Showing saved records.' : 'Couldn’t refresh records.'}
          <Button size="sm" variant="outline" disabled={isPaused} onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      )}
      {data.data.length ? (
        <>
          <Records data={data.data} open={open} filters={filters} sort={sort} />
          <Pagination
            page={filters.page}
            limit={filters.limit}
            total={data.total}
            itemName="patients"
            onPageChange={(page) => update({ page })}
          />
        </>
      ) : (
        <div className="grid justify-items-center gap-3 border-t px-6 py-24">
          {filters.search ? (
            <SearchX size={34} className="text-neutral" />
          ) : (
            <UsersRound size={34} className="text-neutral" />
          )}
          <h2 className="text-lg font-semibold">
            {filters.page > 1
              ? 'No patients on this page'
              : filters.search
                ? 'No matches for this search'
                : 'No patients yet'}
          </h2>
          {(filters.search || filters.page > 1) && (
            <Button variant="outline" onClick={() => search('')}>
              Clear filters
            </Button>
          )}
        </div>
      )}
    </>
  );
}
function Skeleton() {
  return (
    <div aria-hidden className="animate-pulse border-t">
      <div className="hidden h-11 bg-muted lg:block" />
      {Array.from({ length: 8 }, (_, i) => (
        <div className="flex h-24 items-center gap-4 border-t px-6 lg:h-[65px]" key={i}>
          <span className="size-9 rounded-full bg-muted" />
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-4 flex-1 rounded bg-muted max-sm:last:hidden" />
          ))}
        </div>
      ))}
    </div>
  );
}
