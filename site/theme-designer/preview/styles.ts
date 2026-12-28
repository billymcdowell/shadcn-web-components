import { html, type TemplateResult } from 'lit';

/**
 * What every tab shares. Everything here reads the theme's tokens and nothing else, so a
 * color, radius, font or spacing that looks wrong is the theme's, not the preview's.
 * The box is the container, never the window: queries are container queries.
 */
export const baseStyles = `
.pv {
  container: pv / inline-size;
  display: block;
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
  line-height: var(--leading-normal);
  color: var(--foreground);
}
.pv, .pv *, .pv *::before, .pv *::after { box-sizing: border-box; }
.pv-page { padding: var(--spacing-3); }
@container pv (min-width: 40rem) { .pv-page { padding: var(--spacing-6); } }

.pv-stack { display: flex; flex-direction: column; gap: var(--spacing-3); min-width: 0; }
.pv-stack-tight { gap: var(--spacing-2); }
.pv-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--spacing-2); min-width: 0; }
.pv-between { display: flex; align-items: center; justify-content: space-between; gap: var(--spacing-3); min-width: 0; }
.pv-grow { flex: 1; min-width: 0; }
.pv-muted { color: var(--muted-foreground); }
.pv-nums { font-variant-numeric: tabular-nums; }
.pv-small { font-size: var(--font-size-xs); }
.pv-strong { font-weight: var(--font-medium); color: var(--foreground); }
.pv-truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.pv-eyebrow { font-size: var(--font-size-xs); font-weight: var(--font-medium); letter-spacing: var(--tracking-widest); text-transform: uppercase; color: var(--muted-foreground); }
.pv-figure { font-family: var(--font-heading, var(--font-sans)); font-size: var(--font-size-3xl); font-weight: var(--font-semibold); letter-spacing: var(--tracking-tight); line-height: var(--leading-none); font-variant-numeric: tabular-nums; }
.pv-heading { margin: 0; font-family: var(--font-heading, var(--font-sans)); font-size: var(--font-size-xl); font-weight: var(--font-semibold); letter-spacing: var(--tracking-tight); line-height: var(--leading-tight); }
.pv-icon { width: 1rem; height: 1rem; flex-shrink: 0; }
.pv-mono { font-family: var(--font-mono); }
.pv-full { width: 100%; }
.pv shadcn-card { width: 100%; min-width: 0; }
.pv :is(shadcn-select, shadcn-combobox, shadcn-input, shadcn-textarea, shadcn-native-select, shadcn-input-group, shadcn-slider) { width: 100%; }
.pv-tile {
  display: flex; flex-direction: column; gap: var(--spacing-1); min-width: 0;
  padding: var(--spacing-3); border: 1px solid var(--border); border-radius: var(--radius-lg);
}
.pv-iconbox {
  display: grid; place-items: center; flex-shrink: 0; width: 2rem; height: 2rem;
  border-radius: var(--radius-md); background: var(--muted); color: var(--foreground);
}
.pv-iconbox .pv-icon { width: 1rem; height: 1rem; }
.pv-link { color: var(--foreground); text-underline-offset: 0.2em; }
.pv-hidden-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`;

export const styleTag = (css: string): TemplateResult => html`<style>${css}</style>`;
