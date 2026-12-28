import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { NamingController } from '../_internal/naming.js';

export type SeparatorOrientation = 'horizontal' | 'vertical';

/**
 * A line that divides content. A horizontal one is as wide as its container. A
 * vertical one is as tall as the flex row or grid row it is in, so it needs no
 * height there.
 *
 * It has `role="separator"`. Set `decorative` when it only looks like a
 * division, so that screen readers pass over it. `aria-label` and
 * `aria-labelledby` set on the element name the separator.
 *
 * The element has `data-orientation`.
 *
 * @element shadcn-separator
 *
 * @csspart separator - The line.
 *
 * @cssprop --separator-color - Color of the line.
 */
@customElement('shadcn-separator')
export class Separator extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      flex-shrink: 0;
      width: 100%;
      height: 1px;
    }

    :host([orientation='vertical']) {
      align-self: stretch;
      width: 1px;
      height: auto;
    }

    :host([hidden]) {
      display: none;
    }

    .separator {
      flex: 1;
      background-color: var(--separator-color, var(--border));
    }

    /* Forced colours drop the background, and the line with it. */
    @media (forced-colors: active) {
      .separator {
        background: CanvasText;
      }
    }
  `;

  /** Which way the line runs. */
  @property({ type: String, reflect: true }) orientation: SeparatorOrientation = 'horizontal';

  /** Only for looks: no role, and screen readers pass over it. */
  @property({ type: Boolean }) decorative = false;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('[role="separator"]') });
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.orientation = this.orientation;
  }

  override render() {
    return html`<div
      part="separator"
      class="separator"
      role=${this.decorative ? 'none' : 'separator'}
      aria-orientation=${this.decorative ? nothing : this.orientation}
    ></div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-separator': Separator;
  }
}
