interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className }: Readonly<BrandMarkProps>) {
  return (
    <svg
      viewBox="140 0 450 660"
      fill="none"
      stroke="currentColor"
      strokeWidth="17"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="m318 15 12 93M383 86l-2 20M493 66l-64 72M478 165l-23 16M572 230l-115 2M172 125l88 40M258 105l21 26M222 204l27 6M158 239l86 1" />
      <path d="M285 253C258 196 285 133 352 133c68 0 101 62 75 127" />
      <path d="M355 282c-30-32-45-57-35-84 12-32 65-32 75 7 8 35-20 60-45 80-40 27-75 45-75 95 2 60 65 120 105 150 50 35 120 50 150 15 25-35-10-65-65-62-65 7-135 57-205 70-45 7-75-13-65-43 10-30 60-35 90-5 35 35 60 60 93 77" />
      <path d="M355 282c35 33 85 73 90 113 3 30-30 45-60 35-25-10-35-35-29-60" />
      <path d="M193 602c37-27 77-22 117-5 50 18 80 13 120-5 35-17 70-12 117-4M230 625c50-10 90 15 135 15 40 0 75-25 103-40M430 642c25-27 45-27 70-20 25 6 35-4 56-11" />
    </svg>
  );
}
