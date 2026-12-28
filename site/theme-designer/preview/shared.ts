import { html, nothing, type TemplateResult } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';

interface CardOptions {
  description?: string;
  /** In the header's corner. */
  action?: TemplateResult;
  footer?: TemplateResult;
  size?: 'sm';
  className?: string;
}

/** Every card of the preview has this header, so titles and corners line up. */
export function card(title: string, body: TemplateResult, options: CardOptions = {}): TemplateResult {
  const { description, action, footer, size, className } = options;
  return html`<shadcn-card class=${ifDefined(className)} size=${ifDefined(size)}>
    <shadcn-card-header>
      <shadcn-card-title>${title}</shadcn-card-title>
      ${description ? html`<shadcn-card-description>${description}</shadcn-card-description>` : nothing}
      ${action ? html`<shadcn-card-action>${action}</shadcn-card-action>` : nothing}
    </shadcn-card-header>
    <shadcn-card-content>${body}</shadcn-card-content>
    ${footer ? html`<shadcn-card-footer>${footer}</shadcn-card-footer>` : nothing}
  </shadcn-card>`;
}

export const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];

export const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
