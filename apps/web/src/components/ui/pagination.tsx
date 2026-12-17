import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './button';

export function Pagination({
  page,
  limit,
  total,
  itemName,
  onPageChange,
}: {
  page: number;
  limit: number;
  total: number;
  itemName: string;
  onPageChange: (page: number) => void;
}) {
  const pages = Math.ceil(total / limit);
  const start = Math.max(1, Math.min(pages - 2, page - 1));
  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-center gap-4 border-t px-6 py-4 text-[13px] text-neutral sm:justify-between"
    >
      <span>
        Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total} {itemName}
      </span>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="compact"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft />
        </Button>
        {Array.from({ length: Math.min(3, pages) }, (_, i) => start + i).map((n) => (
          <Button
            aria-label={'Page ' + n}
            key={n}
            variant={n === page ? 'default' : 'ghost'}
            size="compact"
            aria-current={n === page ? 'page' : undefined}
            onClick={() => onPageChange(n)}
          >
            {n}
          </Button>
        ))}
        <Button
          variant="ghost"
          size="compact"
          aria-label="Next page"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
    </nav>
  );
}
