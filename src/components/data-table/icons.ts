import { html, svg, type TemplateResult } from 'lit';

/** An icon from lucide, marked so that a button gives its end less padding. */
const endIcon = (paths: TemplateResult<2>) =>
  html`<svg data-icon="inline-end" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

export const arrowUpDownIcon = () =>
  endIcon(svg`<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>`);
export const arrowUpIcon = () => endIcon(svg`<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>`);
export const arrowDownIcon = () => endIcon(svg`<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>`);
export const chevronDownIcon = () => endIcon(svg`<path d="m6 9 6 6 6-6"/>`);
