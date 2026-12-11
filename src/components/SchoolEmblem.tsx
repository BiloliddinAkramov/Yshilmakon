import { useState } from 'react';

interface SchoolEmblemProps {
  number: string;
  name: string;
  logoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

export function SchoolEmblem({ number, name, logoUrl, size = 'md' }: SchoolEmblemProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-9 h-9 text-xs rounded-lg'
      : size === 'lg'
        ? 'w-16 h-16 text-lg rounded-2xl'
        : 'w-11 h-11 text-sm rounded-xl';

  if (logoUrl && !failed) {
    return (
      <img
        src={logoUrl}
        alt={`${name} logotipi`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dims} object-cover border border-[#e4e9e5] bg-white shrink-0`}
      />
    );
  }

  const label = number.replace(/[^0-9A-Za-z]/g, '').slice(0, 4) || 'M';

  return (
    <div
      className={`${dims} shrink-0 flex items-center justify-center bg-[#f0fdf4] border border-[#cdebd7] text-[#15803d] font-display font-bold tracking-tight select-none tabular-nums`}
      aria-label={`${name} ramzi`}
    >
      {label}
    </div>
  );
}
