import { ArrowDown, ArrowUp, RefreshCw } from 'lucide-react';
import { SearchField } from '@/components/ui/search-field';
import { Button } from '@/components/ui/button';
import { sortNames, type Filters, type Sort } from './schema';

type Props = { filters: Filters; update: (values: Partial<Filters>) => void };
export function Toolbar({
  filters,
  update,
  searchValue,
  search,
  refresh,
  busy,
}: Props & {
  searchValue: string;
  search: (value: string) => void;
  refresh: () => void;
  busy: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-4 lg:px-6 lg:py-5">
      <div className="w-full sm:flex-1">
        <SearchField
          label="Search patients"
          placeholder="Search by name, email or phone"
          maxLength={120}
          value={searchValue}
          onChange={search}
        />
      </div>
      <div className="flex items-center gap-1 lg:hidden">
        <select
          value={filters.sortBy}
          aria-label="Sort by"
          className="control h-10 w-auto px-1 text-sm"
          onChange={(e) => update({ sortBy: e.target.value as Sort })}
        >
          {Object.entries(sortNames).map(([key, title]) => (
            <option key={key} value={key}>
              {title}
            </option>
          ))}
        </select>
        <Button
          size="compact"
          variant="ghost"
          aria-label="Reverse sort order"
          onClick={() => update({ sortOrder: filters.sortOrder === 'asc' ? 'desc' : 'asc' })}
        >
          {filters.sortOrder === 'asc' ? <ArrowUp /> : <ArrowDown />}
        </Button>
      </div>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-2 text-[13px] text-neutral">
          <span className="hidden lg:inline">Rows per page</span>
          <select
            className="control h-10 w-auto px-2 text-sm text-foreground"
            aria-label="Rows per page"
            value={filters.limit}
            onChange={(e) => update({ limit: Number(e.target.value) })}
          >
            {[...new Set([5, 10, 25, 50, 100, filters.limit])]
              .sort((a, b) => a - b)
              .map((n) => (
                <option key={n}>{n}</option>
              ))}
          </select>
        </label>
        <Button
          variant="outline"
          size="icon"
          aria-label="Refresh patients"
          disabled={busy}
          onClick={refresh}
        >
          <RefreshCw className={busy ? 'animate-spin' : ''} />
        </Button>
      </div>
    </div>
  );
}
