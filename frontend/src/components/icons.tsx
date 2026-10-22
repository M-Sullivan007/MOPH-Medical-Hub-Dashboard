// Simple line icons for the three hubs (drawn for this project; no third-party assets).

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** Hospital building with a medical cross. */
export function ServiceIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
      <path d="M4 21V8l8-4 8 4v13" />
      <path d="M2 21h20" />
      <path d="M12 8.5v5M9.5 11h5" />
      <path d="M10 21v-4h4v4" />
    </svg>
  );
}

/** Laboratory flask. */
export function RndIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
      <path d="M9 3h6M10 3v6l-5.5 9.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3" />
      <path d="M7.5 15h9" />
      <circle cx="11" cy="18" r=".6" fill="currentColor" />
      <circle cx="14" cy="17" r=".6" fill="currentColor" />
    </svg>
  );
}

/** Medicine capsule with a small tablet. */
export function ProductIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
      <g transform="rotate(-45 10 12)">
        <rect x="3" y="8.5" width="14" height="7" rx="3.5" />
        <path d="M10 8.5v7" />
      </g>
      <circle cx="18.5" cy="17.5" r="3" />
      <path d="M16.4 19.6l4.2-4.2" />
    </svg>
  );
}

export const HUB_ICONS: Record<string, () => JSX.Element> = {
  service: ServiceIcon,
  rnd: RndIcon,
  product: ProductIcon,
};

/** Four-point sparkle used as a divider, as on the reference cover. */
export function Sparkle() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M12 2 13.8 10.2 22 12 13.8 13.8 12 22 10.2 13.8 2 12 10.2 10.2Z" fill="currentColor" />
    </svg>
  );
}
