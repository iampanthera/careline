import type { Filters } from './schema';
export function filtersFrom(params: Pick<URLSearchParams, 'get'>): Filters {
  const sort = params.get('sortBy');
  const number = (key: string, max: number, fallback: number) => {
    const value = Number(params.get(key));
    return Number.isInteger(value) && value > 0 && value <= max ? value : fallback;
  };
  return {
    search: (params.get('search') ?? '').slice(0, 120),
    page: number('page', 1_000_000, 1),
    limit: number('limit', 100, 10),
    sortBy: sort === 'dob' || sort === 'createdAt' ? sort : 'lastName',
    sortOrder: params.get('sortOrder') === 'desc' ? 'desc' : 'asc',
  };
}
export function queryString(f: Filters) {
  return new URLSearchParams({ ...f, limit: String(f.limit), page: String(f.page) }).toString();
}
