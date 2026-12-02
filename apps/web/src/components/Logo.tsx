export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="brand-mark"
    >
      <circle cx="20" cy="20" r="16.25" stroke="currentColor" strokeWidth="2.5" />
      <path
        d="M20 10.5V20l6.4 3.7"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M20 3.75v3.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M33.4 27.5l-3-1.75" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="20" cy="20" r="2.6" fill="currentColor" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="brand-name">
      Ponto<span>Livre</span>
    </span>
  );
}
