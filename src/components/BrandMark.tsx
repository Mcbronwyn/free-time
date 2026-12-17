interface BrandMarkProps {
  variant?: 'color' | 'tile' | 'mono';
  className?: string;
}

/**
 * Free Time "Friend Slot F" brand symbol.
 * - `color`: Hangout Violet (#7C3AED) schedule pills + Friend Coral (#E8455A) friend dot.
 * - `tile`: Reversed optically thinned white mark on a Hangout Violet rounded tile.
 * - `mono`: Single-colour mark inheriting `currentColor`.
 */
export function BrandMark({ variant = 'color', className = 'h-6 w-6' }: BrandMarkProps) {
  if (variant === 'tile') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 256 256"
        className={className}
        aria-hidden="true"
      >
        <rect x="0" y="0" width="256" height="256" rx="56" fill="#7C3AED" />
        <g transform="translate(46.08,46.08) scale(0.64)">
          <rect x="39.5" y="25.5" width="53" height="205" rx="26.5" fill="#FFFFFF" />
          <rect x="115.5" y="25.5" width="109" height="53" rx="26.5" fill="#FFFFFF" />
          <circle cx="144" cy="130" r="28.5" fill="#FFFFFF" />
        </g>
      </svg>
    );
  }

  const pillFill = variant === 'mono' ? 'currentColor' : '#7C3AED';
  const dotFill = variant === 'mono' ? 'currentColor' : '#E8455A';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      className={className}
      aria-hidden="true"
    >
      <rect x="38" y="24" width="56" height="208" rx="28" fill={pillFill} />
      <rect x="114" y="24" width="112" height="56" rx="28" fill={pillFill} />
      <circle cx="144" cy="130" r="30" fill={dotFill} />
    </svg>
  );
}
