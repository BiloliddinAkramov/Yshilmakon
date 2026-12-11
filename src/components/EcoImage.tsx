import { useState } from 'react';
import { Leaf } from 'lucide-react';

interface EcoImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function EcoImage({ src, alt, className = '', fallbackTitle }: EcoImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#eff5f1] via-[#f7f9f7] to-[#e4eee7] text-[#3f5748] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Leaf className="w-8 h-8 mb-2 text-[#15803d] opacity-70" strokeWidth={1.75} />
        <span className="text-xs font-medium text-[#526059] line-clamp-2 max-w-[180px]">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
