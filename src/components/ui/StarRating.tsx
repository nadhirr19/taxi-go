import { useState } from 'react';
import { cn } from '@/utils/cn';

interface StarRatingProps {
  value: number;
  onChange?: (v: number) => void;
  readOnly?: boolean;
  size?: number;
}

/** Accessible 1–5 star rating; interactive unless readOnly. */
export function StarRating({ value, onChange, readOnly = false, size = 32 }: StarRatingProps) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <div className="flex items-center gap-1" role={readOnly ? 'img' : 'radiogroup'}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={readOnly}
          aria-label={`${star}`}
          onMouseEnter={() => !readOnly && setHover(star)}
          onMouseLeave={() => !readOnly && setHover(0)}
          onClick={() => onChange?.(star)}
          className={cn(
            'leading-none transition-transform',
            !readOnly && 'hover:scale-110',
            star <= shown ? 'text-brand' : 'text-border',
          )}
          style={{ fontSize: size }}
        >
          ★
        </button>
      ))}
    </div>
  );
}
