import { css, html, LitElement } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { inlineStyle } from '../_internal/inline-style.js';

export type SkeletonVariant = 'default' | 'circle' | 'text' | 'heading' | 'avatar' | 'button' | 'card';

/**
 * A placeholder in the shape of content that is loading. Give it a size, with
 * styles on the element, with `width` and `height`, or with a `variant`.
 *
 * It is hidden from assistive technology: say that the region is loading some
 * other way, such as `aria-busy` on it or a `shadcn-spinner`.
 *
 * @element shadcn-skeleton
 *
 * @csspart skeleton - The shape.
 *
 * @cssprop --skeleton-bg - Background color
 * @cssprop --skeleton-radius - Corner radius
 */
@customElement('shadcn-skeleton')
export class Skeleton extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      border-radius: var(--skeleton-radius, var(--radius-md));
    }

    :host([hidden]) {
      display: none;
    }

    /* Fills an element the page has given a size, and has its own size otherwise. */
    .skeleton {
      flex: 1 1 auto;
      min-height: 0;
      background-color: var(--skeleton-bg, var(--muted));
      border-radius: inherit;
      /* Forced colours drop backgrounds but paint this outline. */
      outline: 1px solid transparent;
      outline-offset: -1px;
      animation: pulse var(--animation-pulse-duration, 2s) var(--animation-pulse-easing, cubic-bezier(0.4, 0, 0.6, 1))
        infinite;
    }

    @keyframes pulse {
      50% {
        opacity: 0.5;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .skeleton {
        animation: none;
      }
    }

    .circle {
      border-radius: var(--radius-full);
    }

    .text {
      height: 1rem;
    }

    .heading {
      height: 2rem;
    }

    .avatar {
      width: 2.5rem;
      height: 2.5rem;
      border-radius: var(--radius-full);
    }

    .button {
      width: 6rem;
      height: 2.5rem;
    }

    .card {
      min-height: 200px;
    }
  `;

  /** A ready-made shape. */
  @property({ type: String }) variant: SkeletonVariant = 'default';

  /** CSS width of the shape */
  @property({ type: String }) width = '';

  /** CSS height of the shape */
  @property({ type: String }) height = '';

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'skeleton';
  }

  override render() {
    return html`<div
      part="skeleton"
      class="skeleton ${this.variant}"
      style=${inlineStyle({ width: this.width || undefined, height: this.height || undefined })}
      aria-hidden="true"
    ></div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-skeleton': Skeleton;
  }
}
