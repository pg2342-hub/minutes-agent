// One drawn icon set: 16px grid, 1.5 stroke, round caps. Property and UI icons only.
import type { ReactNode } from "react";

function I({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <svg className="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden={label ? undefined : true} role={label ? "img" : undefined} aria-label={label}>
      {children}
    </svg>
  );
}

export const Icons = {
  // Aa: the title property
  title: () => (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      <text x="1" y="12.5" fontSize="10.5" fontWeight="600" fill="currentColor" fontFamily="inherit">Aa</text>
    </svg>
  ),
  person: () => (
    <I>
      <circle cx="8" cy="5.5" r="2.6" />
      <path d="M2.8 13.6c.6-2.6 2.7-4.1 5.2-4.1s4.6 1.5 5.2 4.1" />
    </I>
  ),
  calendar: () => (
    <I>
      <rect x="2.2" y="3.2" width="11.6" height="10.6" rx="2" />
      <path d="M2.2 6.6h11.6M5.4 1.8v2.6M10.6 1.8v2.6" />
    </I>
  ),
  flag: () => (
    <I>
      <path d="M3.5 14V2.4M3.5 2.8h8.2l-1.8 3 1.8 3H3.5" />
    </I>
  ),
  page: () => (
    <I>
      <path d="M4 1.8h5.4L12.6 5v9.2H4z" />
      <path d="M9.2 1.9V5.2h3.3M6 8.4h4.4M6 10.9h4.4" />
    </I>
  ),
  database: () => (
    <I>
      <rect x="2" y="2.4" width="12" height="11.2" rx="1.8" />
      <path d="M2 6.2h12M2 9.9h12M6.4 6.2v7.4" />
    </I>
  ),
  table: () => (
    <I>
      <rect x="2" y="3" width="12" height="10" rx="1.6" />
      <path d="M2 6.4h12M6.2 6.4V13" />
    </I>
  ),
  pencil: () => (
    <I>
      <path d="M10.6 2.6l2.8 2.8-7.8 7.8H2.8v-2.8z" />
    </I>
  ),
  check: () => (
    <I>
      <path d="M3 8.4l3.2 3.2L13 4.6" />
    </I>
  ),
  chevron: () => (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  link: () => (
    <I>
      <path d="M6.6 9.4a2.8 2.8 0 0 0 4 0l2-2a2.8 2.8 0 0 0-4-4l-.9.9" />
      <path d="M9.4 6.6a2.8 2.8 0 0 0-4 0l-2 2a2.8 2.8 0 0 0 4 4l.9-.9" />
    </I>
  ),
  external: () => (
    <I>
      <path d="M9.4 2.4h4.2v4.2M13.4 2.6L7.6 8.4" />
      <path d="M12 9.4v3a1.6 1.6 0 0 1-1.6 1.6H4a1.6 1.6 0 0 1-1.6-1.6V5.6A1.6 1.6 0 0 1 4 4h3" />
    </I>
  ),
  copy: () => (
    <I>
      <rect x="5.4" y="5.4" width="8.2" height="8.2" rx="1.6" />
      <path d="M10.6 5.4V4A1.6 1.6 0 0 0 9 2.4H4A1.6 1.6 0 0 0 2.4 4v5A1.6 1.6 0 0 0 4 10.6h1.4" />
    </I>
  ),
  info: () => (
    <I>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 7.2v3.8M8 5h.01" />
    </I>
  ),
  warn: () => (
    <I>
      <path d="M8 2.2l6.2 11H1.8z" />
      <path d="M8 6.6v3M8 11.4h.01" />
    </I>
  ),
  shield: () => (
    <I>
      <path d="M8 1.8l5 1.9v4.1c0 3-2.1 5.3-5 6.4-2.9-1.1-5-3.4-5-6.4V3.7z" />
    </I>
  ),
  gear: () => (
    <I>
      <circle cx="8" cy="8" r="2.2" />
      <path d="M8 1.6v1.6M8 12.8v1.6M14.4 8h-1.6M3.2 8H1.6M12.5 3.5l-1.1 1.1M4.6 11.4l-1.1 1.1M12.5 12.5l-1.1-1.1M4.6 4.6L3.5 3.5" />
    </I>
  ),
  chart: () => (
    <I>
      <path d="M2.4 13.6h11.2M4.6 11V7.6M8 11V4.4M11.4 11V6.2" />
    </I>
  ),
  sparkle: () => (
    <I>
      <path d="M8 1.8c.5 3.2 1.4 4.6 4.8 5.2-3.4.6-4.3 2-4.8 5.2-.5-3.2-1.4-4.6-4.8-5.2C6.6 6.4 7.5 5 8 1.8z" />
    </I>
  ),
  menu: () => (
    <I>
      <path d="M2.6 4.4h10.8M2.6 8h10.8M2.6 11.6h10.8" />
    </I>
  ),
  plug: () => (
    <I>
      <path d="M5.6 1.8v3M10.4 1.8v3M3.8 4.8h8.4v2.6A4.2 4.2 0 0 1 8 11.6a4.2 4.2 0 0 1-4.2-4.2zM8 11.6v2.6" />
    </I>
  ),
  github: () => (
    <I>
      <path d="M6 13.8c-3 .9-3-1.5-4.2-1.8M10 14.4v-2.3a2 2 0 0 0-.6-1.6c1.9-.2 3.9-.9 3.9-4.2a3.3 3.3 0 0 0-.9-2.3 3 3 0 0 0-.1-2.3s-.7-.2-2.3.9a8 8 0 0 0-4.1 0C4.3 1.5 3.6 1.7 3.6 1.7a3 3 0 0 0-.1 2.3 3.3 3.3 0 0 0-.9 2.3c0 3.3 2 4 3.9 4.2a2 2 0 0 0-.6 1.6v2.3" />
    </I>
  ),
};

/** The Minutes mark: a page with three lines and a tick, drawn, never an emoji. */
export function Mark() {
  return (
    <span className="mark" aria-hidden="true">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 4.5h10M3 8h6M3 11.5h4" />
        <path d="M9.6 11.6l1.6 1.6 3-3.4" />
      </svg>
    </span>
  );
}
