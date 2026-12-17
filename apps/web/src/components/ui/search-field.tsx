import { Search, X } from 'lucide-react';
import { Button } from './button';

export function SearchField({
  label,
  placeholder,
  value,
  maxLength,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  maxLength?: number;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative flex flex-1 items-center lg:max-w-md">
      <Search size={18} className="absolute left-3.5 text-neutral" />
      <input
        type="text"
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        placeholder={placeholder}
        className="control h-10 pr-10 pl-10 text-sm"
      />
      {value && (
        <Button
          type="button"
          size="compact"
          variant="ghost"
          className="absolute right-1"
          aria-label="Clear search"
          onClick={() => onChange('')}
        >
          <X />
        </Button>
      )}
    </div>
  );
}
