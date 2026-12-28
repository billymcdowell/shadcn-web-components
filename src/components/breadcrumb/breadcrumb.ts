import { css, html, LitElement, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { chevronRightIcon, ellipsisIcon } from '../_internal/icons.js';
import { NamingController } from '../_internal/naming.js';

const listStyles = css`
  .list {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-1-5);
    color: var(--muted-foreground);
    font-family: var(--font-sans);
    font-size: var(--font-size-sm);
    line-height: 1.25rem;
    overflow-wrap: break-word;
  }

  /* One left at the end, as when the trail is built in a loop. */
  ::slotted(shadcn-breadcrumb-separator:last-child) {
    display: none;
  }
`;

const hostStyles = css`
  :host([hidden]) {
    display: none;
  }
`;

const list = () => html`<div part="list" class="list" role="list"><slot></slot></div>`;

/**
 * The trail of pages that leads to this one. It is a `nav` landmark named
 * "breadcrumb"; say otherwise with `aria-label` or `label`.
 *
 * Put a `shadcn-breadcrumb-list` in it. Items put straight into it, as in 0.2.1,
 * get a list drawn around them.
 *
 * @element shadcn-breadcrumb
 *
 * @slot - A `shadcn-breadcrumb-list`.
 *
 * @csspart breadcrumb - The `nav`.
 * @csspart list - The list drawn when there is no `shadcn-breadcrumb-list`.
 */
@customElement('shadcn-breadcrumb')
export class Breadcrumb extends LitElement {
  static override styles = [
    listStyles,
    hostStyles,
    css`
      :host {
        display: block;
      }
    `,
  ];

  private observer?: MutationObserver;

  /** The name of the landmark, when it has no `aria-label`. */
  @property({ type: String }) label = 'breadcrumb';

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('nav'),
      labelledBy: () => [this.renderRoot.querySelector('.name')],
    });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer = new MutationObserver(() => this.requestUpdate());
    this.observer.observe(this, { childList: true });
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.observer?.disconnect();
    super.disconnectedCallback();
  }

  override render() {
    const own = this.querySelector(':scope > shadcn-breadcrumb-list');
    return html`<nav part="breadcrumb">${own ? html`<slot></slot>` : list()}</nav>
      <span class="name" hidden>${this.label || nothing}</span>`;
  }
}

/**
 * The list of crumbs and separators.
 *
 * @element shadcn-breadcrumb-list
 *
 * @slot - `shadcn-breadcrumb-item` and `shadcn-breadcrumb-separator` elements.
 *
 * @csspart list - The row, which wraps.
 */
@customElement('shadcn-breadcrumb-list')
export class BreadcrumbList extends LitElement {
  static override styles = [
    listStyles,
    hostStyles,
    css`
      :host {
        display: block;
      }
    `,
  ];

  override render() {
    return list();
  }
}

/**
 * One crumb.
 *
 * @element shadcn-breadcrumb-item
 *
 * @slot - A link, the page, an ellipsis or a menu.
 *
 * @csspart item - The list item.
 */
@customElement('shadcn-breadcrumb-item')
export class BreadcrumbItem extends LitElement {
  static override styles = [
    hostStyles,
    css`
      :host {
        display: inline-flex;
        min-width: 0;
      }

      .item {
        display: inline-flex;
        align-items: center;
        gap: var(--spacing-1);
        min-width: 0;
      }
    `,
  ];

  override render() {
    return html`<div part="item" class="item" role="listitem"><slot></slot></div>`;
  }
}

/**
 * A link to a page above this one.
 *
 * `aria-label` set on the element names the link. A client-side router can call
 * `preventDefault()` on the element's `click`.
 *
 * @element shadcn-breadcrumb-link
 *
 * @slot - The page's name.
 *
 * @csspart link - The anchor.
 */
@customElement('shadcn-breadcrumb-link')
export class BreadcrumbLink extends LitElement {
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  static override styles = [
    hostStyles,
    css`
      :host {
        display: inline;
      }

      a {
        border-radius: var(--radius-sm);
        color: inherit;
        text-decoration: none;
        outline: none;
        transition: color var(--transition-fast);
      }

      a:hover {
        color: var(--foreground);
      }

      a:focus-visible {
        outline: 3px solid color-mix(in oklab, var(--ring) 50%, transparent);
      }
    `,
  ];

  /** Where it leads. */
  @property({ type: String }) href = '#';

  /** Where the link opens. */
  @property({ type: String }) target = '';

  /** Relationship of the link to its target. */
  @property({ type: String }) rel = '';

  /** Makes the link download its target, under this file name if not empty. */
  @property({ type: String }) download?: string;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('a') });
  }

  /** Follows the link, as a click on it does. */
  override click(): void {
    this.renderRoot.querySelector('a')?.click();
  }

  override render() {
    return html`<a
      part="link"
      href=${this.href ?? nothing}
      target=${this.target || nothing}
      rel=${this.rel || nothing}
      download=${this.download ?? nothing}
      ><slot></slot
    ></a>`;
  }
}

/**
 * The page being shown: the last crumb.
 *
 * @element shadcn-breadcrumb-page
 *
 * @slot - The page's name.
 *
 * @csspart page - The text, marked as the current page.
 */
@customElement('shadcn-breadcrumb-page')
export class BreadcrumbPage extends LitElement {
  static override styles = [
    hostStyles,
    css`
      :host {
        display: inline;
      }

      span {
        color: var(--foreground);
        font-weight: var(--font-normal);
      }
    `,
  ];

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('[role="link"]') });
  }

  override render() {
    return html`<span part="page" role="link" aria-disabled="true" aria-current="page"><slot></slot></span>`;
  }
}

/**
 * The mark between two crumbs: a chevron, or what you put in it. Screen readers
 * pass over it. One left at the end of the list is not shown.
 *
 * @element shadcn-breadcrumb-separator
 *
 * @slot - A mark of your own.
 *
 * @csspart separator - The box around the mark.
 */
@customElement('shadcn-breadcrumb-separator')
export class BreadcrumbSeparator extends LitElement {
  static override styles = [
    hostStyles,
    css`
      :host {
        display: inline-flex;
      }

      span {
        display: inline-flex;
        align-items: center;
      }

      svg,
      ::slotted(svg) {
        width: 0.875rem;
        height: 0.875rem;
      }

      /* On the HTML element: WebKit does not match :dir() on an SVG one. */
      span:dir(rtl) slot > svg {
        transform: scaleX(-1);
      }
    `,
  ];

  override render() {
    return html`<span part="separator" aria-hidden="true"><slot>${chevronRightIcon()}</slot></span>`;
  }
}

/**
 * Stands for the crumbs left out. Put it in a menu trigger to show them.
 *
 * @element shadcn-breadcrumb-ellipsis
 *
 * @slot - A mark of your own.
 *
 * @csspart ellipsis - The box around the mark.
 */
@customElement('shadcn-breadcrumb-ellipsis')
export class BreadcrumbEllipsis extends LitElement {
  static override styles = [
    hostStyles,
    css`
      :host {
        display: inline-flex;
      }

      .ellipsis {
        display: flex;
        width: 1.25rem;
        height: 1.25rem;
        align-items: center;
        justify-content: center;
      }

      svg,
      ::slotted(svg) {
        width: 1rem;
        height: 1rem;
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
    `,
  ];

  /** Read by screen readers in place of the mark. */
  @property({ type: String }) label = 'More';

  override render() {
    return html`<span part="ellipsis" class="ellipsis" aria-hidden="true"><slot>${ellipsisIcon()}</slot></span
      ><span class="sr-only">${this.label}</span>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-breadcrumb': Breadcrumb;
    'shadcn-breadcrumb-list': BreadcrumbList;
    'shadcn-breadcrumb-item': BreadcrumbItem;
    'shadcn-breadcrumb-link': BreadcrumbLink;
    'shadcn-breadcrumb-page': BreadcrumbPage;
    'shadcn-breadcrumb-separator': BreadcrumbSeparator;
    'shadcn-breadcrumb-ellipsis': BreadcrumbEllipsis;
  }
}
