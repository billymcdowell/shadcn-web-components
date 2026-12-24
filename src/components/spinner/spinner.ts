import { css, html, LitElement, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { loaderCircleIcon } from '../_internal/icons.js';
import { NamingController } from '../_internal/naming.js';

export type SpinnerSize = 'sm' | 'default' | 'lg';

/**
 * Shows that something is going on, for work whose length is not known.
 *
 * It is a `status` named "Loading". Change the name with `label`, or with
 * `aria-label` or `aria-labelledby` on the element. Set `decorative` when text
 * beside it already says what is going on.
 *
 * With reduced motion it fades in and out instead of turning.
 *
 * @element shadcn-spinner
 *
 * @csspart spinner - The box around the icon.
 *
 * @cssprop --spinner-color - Color. It is the text color by default.
 * @cssprop --spinner-size - Size of a spinner with no `size`. Badge sets it for the spinners in it.
 */
@customElement('shadcn-spinner')
export class Spinner extends LitElement {
  static override styles = css`
    :host {
      display: inline-flex;
      flex-shrink: 0;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    .spinner {
      display: inline-flex;
      width: var(--spinner-size, 1rem);
      height: var(--spinner-size, 1rem);
      color: var(--spinner-color, inherit);
      animation: shadcn-spin var(--animation-spin-duration, 1s) var(--animation-spin-easing, linear) infinite;
    }

    .spinner.sm {
      width: 0.75rem;
      height: 0.75rem;
    }

    .spinner.lg {
      width: 1.5rem;
      height: 1.5rem;
    }

    svg {
      width: 100%;
      height: 100%;
    }

    .label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    @keyframes shadcn-spin {
      to {
        transform: rotate(360deg);
      }
    }

    @keyframes shadcn-spinner-pulse {
      50% {
        opacity: 0.25;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .spinner {
        animation: shadcn-spinner-pulse 2s ease-in-out infinite;
      }
    }
  `;

  /** Size. `default` follows `--spinner-size`, which is 1rem. */
  @property({ type: String }) size: SpinnerSize = 'default';

  /** What is said about the spinner, unless the element has an `aria-label` or `aria-labelledby`. */
  @property({ type: String }) label = 'Loading';

  /** Only for looks: no role and no name. */
  @property({ type: Boolean }) decorative = false;

  // The text inside follows the name, so that the announcement matches it.
  @property({ attribute: 'aria-label' }) private _hostLabel: string | null = null;

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('[role="status"]'),
      fallbackLabelledBy: () => [this.renderRoot.querySelector('.label')],
    });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'spinner';
  }

  override render() {
    return html`<span
      part="spinner"
      class="spinner ${this.size}"
      role=${this.decorative ? nothing : 'status'}
      aria-hidden=${this.decorative ? 'true' : nothing}
      >${loaderCircleIcon()}${this.decorative
        ? nothing
        : html`<span class="label">${this._hostLabel || this.label}</span>`}</span
    >`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-spinner': Spinner;
  }
}
