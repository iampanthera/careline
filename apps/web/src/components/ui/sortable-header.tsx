import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

export function SortableHeader({
  label,
  order,
  onSort,
}: {
  label: string;
  order?: 'asc' | 'desc';
  onSort: () => void;
}) {
  const Icon = order ? (order === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <th scope="col" aria-sort={order ? (order === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        onClick={onSort}
        className={`flex h-11 items-center gap-1.5 hover:text-primary ${order ? 'text-primary' : ''}`}
      >
        {label}
        <Icon size={14} />
      </button>
    </th>
  );
}
