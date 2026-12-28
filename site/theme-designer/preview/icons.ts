import { html, svg, type SVGTemplateResult, type TemplateResult } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';

// Plain strokes in the style of Lucide, drawn with `currentColor` so a theme colors them.
const shapes = {
  plus: svg`<path d="M5 12h14M12 5v14" />`,
  check: svg`<path d="M20 6 9 17l-5-5" />`,
  search: svg`<circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />`,
  more: svg`<circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" />`,
  mail: svg`<rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" />`,
  trash: svg`<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />`,
  download: svg`<path d="M12 3v12m0 0 4-4m-4 4-4-4M4 21h16" />`,
  upload: svg`<path d="M12 15V3m0 0 4 4m-4-4L8 7M4 21h16" />`,
  settings: svg`<circle cx="12" cy="12" r="3" /><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9 7 7m10 10 2.1 2.1m0-14.2L17 7M7 17l-2.1 2.1" />`,
  bell: svg`<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9ZM10 21a2 2 0 0 0 4 0" />`,
  star: svg`<path d="m12 2 3 6.5 7 .8-5.2 4.8 1.4 7-6.2-3.5L5.8 21l1.4-7L2 9.3l7-.8Z" />`,
  copy: svg`<rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />`,
  file: svg`<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" />`,
  folder: svg`<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />`,
  user: svg`<circle cx="12" cy="8" r="4" /><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" />`,
  userPlus: svg`<circle cx="9" cy="7" r="4" /><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M19 8v6M22 11h-6" />`,
  arrowUpRight: svg`<path d="M7 7h10v10M7 17 17 7" />`,
  arrowRight: svg`<path d="M5 12h14m-6-6 6 6-6 6" />`,
  card: svg`<rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" />`,
  bolt: svg`<path d="M13 2 4 14h7l-1 8 9-12h-7Z" />`,
  home: svg`<path d="M3 11 12 3l9 8v10H3z" />`,
  grid: svg`<rect x="3" y="3" width="7" height="9" rx="1" /><rect x="14" y="3" width="7" height="5" rx="1" /><rect x="14" y="12" width="7" height="9" rx="1" /><rect x="3" y="16" width="7" height="5" rx="1" />`,
  inbox: svg`<path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />`,
  chart: svg`<path d="M3 3v18h18" /><path d="M7 15v3M12 9v9M17 5v13" />`,
  info: svg`<circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" />`,
  alert: svg`<circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" />`,
  checkCircle: svg`<circle cx="12" cy="12" r="10" /><path d="m16 9-5.5 5.5L8 12" />`,
  terminal: svg`<path d="M12 19h8" /><path d="m4 17 6-6-6-6" />`,
  globe: svg`<circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" />`,
  sun: svg`<circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />`,
  share: svg`<circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />`,
  lock: svg`<rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />`,
  calendar: svg`<rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />`,
  layers: svg`<path d="m12 2 10 5-10 5L2 7Z" /><path d="m2 17 10 5 10-5M2 12l10 5 10-5" />`,
  panel: svg`<rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" />`,
} satisfies Record<string, SVGTemplateResult>;

export type IconName = keyof typeof shapes;

/** An icon that a component sizes itself, as the demos do. `slot` is `data-icon`'s value. */
export function icon(name: IconName, slot?: 'inline-start' | 'inline-end'): TemplateResult {
  return html`<svg
    data-icon=${ifDefined(slot)}
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >${shapes[name]}</svg>`;
}
