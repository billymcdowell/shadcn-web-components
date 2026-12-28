import { css, html, LitElement, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { NamingController } from '../_internal/naming.js';
import { shimmer } from '../../styles/shimmer.js';

export type MarkerVariant = 'default' | 'border' | 'separator';

/*
 * A link's underline has to survive a page reset such as `a { text-decoration:
 * none }`, which would otherwise leave it looking like the text around it.
 * `--marker-link-decoration` still turns it off.
 */
const linkLook = css`
  text-decoration-line: var(--marker-link-decoration, underline) !important;
  text-underline-offset: 3px !important;
`;

/**
 * A line in a conversation: a status, a note of what happened, or a labelled
 * divider. Put a `shadcn-marker-icon` and a `shadcn-marker-content` in it.
 *
 * With `href` the marker is a link. For a button, or your own link, wrap the
 * parts in it: `<shadcn-marker><button type="button">…</button></shadcn-marker>`.
 *
 * It has no role of its own. Set `role="status"` for progress that should be
 * announced. An icon with no text needs an `aria-label`.
 *
 * @element shadcn-marker
 *
 * @attr {string} role - `status` has a change announced. None by default.
 *
 * @slot - The icon and content, or a button or link around them.
 *
 * @csspart marker - The row, or the link when `href` is set.
 *
 * @cssprop --marker-link-decoration - Underline of its links. Default `underline`.
 */
@customElement('shadcn-marker')
export class Marker extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .marker {
      position: relative;
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
      box-sizing: border-box;
      width: 100%;
      min-height: 1rem;
      margin: 0;
      padding: 0;
      text-align: start;
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      color: var(--muted-foreground);
    }

    a.marker {
      ${linkLook}
      border-radius: var(--radius-sm);
      outline: none;
      transition: color var(--transition-fast);
    }

    a.marker:focus-visible {
      outline: 3px solid color-mix(in oklab, var(--ring) 50%, transparent);
    }

    a.marker:hover {
      color: var(--foreground);
    }

    .border {
      padding-block-end: var(--spacing-2);
      border-block-end: 1px solid var(--border);
    }

    .separator {
      justify-content: center;
      text-align: center;
    }

    .separator::before,
    .separator::after {
      content: '';
      flex: 1;
      min-width: 0;
      height: 1px;
      background: var(--border);
    }

    /* Forced colours drop the background, and the line with it. */
    @media (forced-colors: active) {
      .separator::before,
      .separator::after {
        background: CanvasText;
      }
    }

    .separator::before {
      margin-inline-end: var(--spacing-1);
    }

    .separator::after {
      margin-inline-start: var(--spacing-1);
    }

    ::slotted(a),
    ::slotted(button) {
      display: flex;
      flex: 1;
      align-items: center;
      gap: var(--spacing-2);
      min-width: 0;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: var(--radius-sm);
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: inherit;
      cursor: pointer;
      transition: color var(--transition-fast);
    }

    ::slotted(a) {
      ${linkLook}
    }

    ::slotted(a:focus-visible),
    ::slotted(button:focus-visible) {
      outline: 3px solid color-mix(in oklab, var(--ring) 50%, transparent);
    }

    /* A page reset colours links like their text, and would beat this. */
    ::slotted(a:hover),
    ::slotted(button:hover) {
      color: var(--foreground) !important;
    }

    .separator ::slotted(a),
    .separator ::slotted(button) {
      flex: 0 1 auto;
    }

    @media (prefers-reduced-motion: reduce) {
      a.marker,
      ::slotted(a),
      ::slotted(button) {
        transition: none;
      }
    }
  `;

  /** `border` draws a line under it; `separator` draws one each side. */
  @property({ type: String }) variant: MarkerVariant = 'default';

  /** Makes the marker a link to this URL. */
  @property({ type: String }) href?: string | null;

  /** Where the link opens. */
  @property({ type: String }) target?: string | null;

  /** Relationship of the link to its target. */
  @property({ type: String }) rel?: string | null;

  // A name or a role that arrives later changes what is drawn too.
  static override get observedAttributes(): string[] {
    return [...super.observedAttributes, 'aria-label', 'role'];
  }

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('a, [role="img"]') });
  }

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    super.attributeChangedCallback(name, old, value);
    if (name === 'aria-label' || name === 'role') this.requestUpdate();
  }

  override focus(options?: FocusOptions): void {
    const link = this.renderRoot?.querySelector('a');
    if (link) link.focus(options);
    else super.focus(options);
  }

  override render() {
    const classes = `marker ${this.variant}`;
    if (this.href != null) {
      return html`<a
        part="marker"
        class=${classes}
        href=${this.href}
        target=${this.target ?? nothing}
        rel=${this.rel ?? nothing}
        ><slot></slot
      ></a>`;
    }
    // A name on an element with no role is not read, so a marker that is only an
    // icon becomes an image. A role on the element takes the name itself.
    const named = this.hasAttribute('aria-label') && !this.hasAttribute('role');
    return html`<div part="marker" class=${classes} role=${named ? 'img' : nothing}><slot></slot></div>`;
  }
}

/**
 * The icon of a marker. It is decoration: screen readers pass over it, so the
 * content has to say what it shows.
 *
 * @element shadcn-marker-icon
 *
 * @slot - An icon or a `shadcn-spinner`.
 *
 * @csspart icon - The box around the icon.
 */
@customElement('shadcn-marker-icon')
export class MarkerIcon extends LitElement {
  static override styles = css`
    :host {
      display: inline-flex;
      flex: none;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    .icon {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 1rem;
      height: 1rem;
    }

    ::slotted(svg) {
      width: 1rem;
      height: 1rem;
    }
  `;

  override render() {
    return html`<span part="icon" class="icon" aria-hidden="true"><slot></slot></span>`;
  }
}

/**
 * The words of a marker.
 *
 * @element shadcn-marker-content
 *
 * @slot - Text. Links in it are underlined.
 *
 * @csspart content - The box around the text.
 *
 * @cssprop --marker-link-decoration - Underline of its links. Default `underline`.
 */
@customElement('shadcn-marker-content')
export class MarkerContent extends LitElement {
  static override styles = [
    shimmer,
    css`
      :host {
        display: block;
        min-width: 0;
      }

      :host([hidden]) {
        display: none;
      }

      .content {
        display: block;
        overflow-wrap: break-word;
      }

      ::slotted(a) {
        color: inherit;
        ${linkLook}
      }

      ::slotted(a:hover) {
        color: var(--foreground) !important;
      }
    `,
  ];

  /** Sweeps a highlight across the text, for something still under way. */
  @property({ type: Boolean, reflect: true }) shimmer = false;

  override render() {
    return html`<span part="content" class="content ${this.shimmer ? 'shimmer' : ''}"><slot></slot></span>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-marker': Marker;
    'shadcn-marker-icon': MarkerIcon;
    'shadcn-marker-content': MarkerContent;
  }
}
