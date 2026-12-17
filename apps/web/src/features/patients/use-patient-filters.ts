import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { Filters, Sort } from './schema';
import { filtersFrom, queryString } from './filters';

// Delayed searches must merge with the latest navigation, including intervening sort changes.
function update(changes: Partial<Filters>) {
  const current = filtersFrom(new URLSearchParams(window.location.search));
  const next = { ...current, page: 1, ...changes };
  if (queryString(next) !== queryString(current)) {
    window.history.pushState(null, '', '?' + queryString(next));
  }
}

export function usePatientFilters() {
  const filters = filtersFrom(useSearchParams());
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const reset = () => {
      clearTimeout(timer.current);
      setDraft(null);
    };
    window.addEventListener('popstate', reset);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('popstate', reset);
    };
  }, []);
  function search(value: string) {
    clearTimeout(timer.current);
    setDraft(value);
    function apply() {
      update({ search: value });
      setDraft(null);
    }
    if (value === '') apply();
    else timer.current = setTimeout(apply, 300);
  }
  function sort(field: Sort) {
    update({
      sortBy: field,
      sortOrder: field === filters.sortBy && filters.sortOrder === 'asc' ? 'desc' : 'asc',
    });
  }
  return { filters, update, sort, search, searchValue: draft ?? filters.search };
}
