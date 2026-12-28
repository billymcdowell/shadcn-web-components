import { html, svg, type SVGTemplateResult } from 'lit';

/*
 * Icon shapes from Lucide 1.96.0, ISC License, Copyright (c) 2026 Lucide Icons
 * and Contributors.
 */
const icon = (shapes: SVGTemplateResult) => html`<svg
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  ${shapes}
</svg>`;

export const plusIcon = () => icon(svg`<path d="M5 12h14" /><path d="M12 5v14" />`);
export const arrowUpIcon = () => icon(svg`<path d="m5 12 7-7 7 7" /><path d="M12 19V5" />`);
export const squareIcon = () =>
  icon(svg`<rect width="14" height="14" x="5" y="5" rx="2" fill="currentColor" />`);
export const fileTextIcon = () =>
  icon(
    svg`<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" /><path d="M14 2v5a1 1 0 0 0 1 1h5" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" />`,
  );
