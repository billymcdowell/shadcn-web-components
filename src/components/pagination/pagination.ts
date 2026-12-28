import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import '../button/index.js';
import type { ButtonSize } from '../button/index.js';
import { chevronLeftIcon, chevronRightIcon, ellipsisIcon } from '../_internal/icons.js';
import { NamingController } from '../_internal/naming.js';

const hostStyles = css`
  :host([hidden]) {
    display: none;
  }
`;

/**
 * Links to the pages of a long list. It is a `nav` landmark named "Pagination";
 * say otherwise with `aria-label` or `label`.
 *
 * @element shadcn-pagination
 *
 * @slot - A `shadcn-pagination-content` element.
 *
 * @csspart nav - The navigation landmark.
 */
@customElement('shadcn-pagination')
export class Pagination extends LitElement {
  static override styles = [
    hostStyles,
    css`
      :host {
        display: flex;
        width: 100%;
        justify-content: center;
      }

      nav {
        display: contents;
      }
    `,
  ];

  /** The name of the landmark, when it has no `aria-label`. */
  @property({ type: String }) label = 'Pagination';

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('nav'),
      labelledBy: () => [this.renderRoot.querySelector('.name')],
    });
  }

  override render() {
    return html`<nav part="nav"><slot></slot></nav
      ><span class="name" hidden>${this.label}</span>`;
  }
}

/**
 * The list of pagination items.
 *
 * @element shadcn-pagination-content
 *
 * @slot - `shadcn-pagination-item` elements.
 *
 * @csspart list - The list.
 *
 * @cssprop --pagination-gap - Space between items.
 */
@customElement('shadcn-pagination-content')
export class PaginationContent extends LitElement {
  static override styles = [
    hostStyles,
    css`
      :host {
        display: block;
      }

      .list {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: var(--pagination-gap, 0.125rem);
      }
    `,
  ];

  override render() {
    return html`<div part="list" class="list" role="list"><slot></slot></div>`;
  }
}

/**
 * One item of the list.
 *
 * @element shadcn-pagination-item
 *
 * @slot - A link or an ellipsis.
 *
 * @csspart item - The list item.
 */
@customElement('shadcn-pagination-item')
export class PaginationItem extends LitElement {
  static override styles = [
    hostStyles,
    css`
      :host {
        display: contents;
      }
    `,
  ];

  override render() {
    return html`<div part="item" role="listitem"><slot></slot></div>`;
  }
}

/**
 * A link to a page, looking like a button: ghost, or outlined for the current
 * page. It is a real anchor, so middle and modified clicks work, and a
 * client-side router can call `preventDefault()` on the element's `click`.
 *
 * `aria-label` set on the element names the link.
 *
 * The element has `data-active` for the current page.
 *
 * @element shadcn-pagination-link
 *
 * @slot - The page number.
 *
 * @csspart link - The anchor.
 *
 * @cssprop --pagination-border-radius - Corner radius.
 * @cssprop --pagination-color - Text color.
 * @cssprop --pagination-hover-background - Background on hover.
 * @cssprop --pagination-hover-color - Text color on hover.
 * @cssprop --pagination-active-background - Background of the current page.
 * @cssprop --pagination-active-border - Border color of the current page.
 * @cssprop --pagination-active-color - Text color of the current page.
 */
@customElement('shadcn-pagination-link')
export class PaginationLink extends LitElement {
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  static override styles = [
    hostStyles,
    css`
      :host {
        display: inline-flex;
        vertical-align: middle;
      }

      /* An unset property leaves the button's own value in place. */
      shadcn-button {
        --button-border-radius: var(--pagination-border-radius);
        --button-color: var(--pagination-color);
        --button-bg: initial;
        --button-border: initial;
      }

      :host([current]) shadcn-button {
        --button-bg: var(--pagination-active-background);
        --button-border: var(--pagination-active-border);
        --button-color: var(--pagination-active-color, var(--pagination-color));
      }

      @media (hover: hover) {
        shadcn-button:not([disabled]):hover {
          --button-bg: var(--pagination-hover-background, var(--pagination-active-background));
          --button-color: var(--pagination-hover-color, var(--pagination-color));
        }
      }

      /* Forced colours drop the background that says what is chosen. */
      @media (forced-colors: active) {
        :host([current]) shadcn-button {
          forced-color-adjust: none;
          --button-bg: Highlight;
          --button-border: Highlight;
          --button-color: HighlightText;
        }
      }
    `,
  ];

  /** Where it leads. */
  @property({ type: String }) href = '#';

  /** Where the link opens. */
  @property({ type: String }) target = '';

  /** Relationship of the link to its target. */
  @property({ type: String }) rel = '';

  /** The accessible name, when what is shown does not say enough. */
  @property({ type: String }) label = '';

  /** Whether it is the page being shown. */
  @property({ type: Boolean, reflect: true }) current = false;

  /** Whether it leads nowhere, as "previous" on the first page. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** The button size. A number is `icon`; text needs `default`. */
  @property({ type: String }) size: ButtonSize = 'icon';

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('shadcn-button') });
  }

  /** Follows the link, as a click on it does. */
  override click(): void {
    this.renderRoot.querySelector('shadcn-button')?.click();
  }

  protected renderContent() {
    return html`<slot></slot>`;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.toggleAttribute('data-active', this.current);
  }

  override render() {
    return html`<shadcn-button
      exportparts="button: link"
      variant=${this.current ? 'outline' : 'ghost'}
      size=${this.size}
      href=${this.href ?? nothing}
      target=${this.target || nothing}
      rel=${this.rel || nothing}
      aria-label=${this.label || nothing}
      aria-current=${this.current ? 'page' : nothing}
      ?disabled=${this.disabled}
      >${this.renderContent()}</shadcn-button
    >`;
  }
}

const directionStyles = css`
  .icon {
    display: inline-flex;
  }

  .icon svg,
  ::slotted(svg) {
    width: 1rem;
    height: 1rem;
    flex: none;
  }

  /* On the HTML element: WebKit does not match :dir() on an SVG one. */
  .icon:dir(rtl) slot > svg {
    transform: scaleX(-1);
  }

  .previous::part(button) {
    padding-inline-start: var(--spacing-1-5);
  }

  .next::part(button) {
    padding-inline-end: var(--spacing-1-5);
  }

  @media (max-width: 39.999rem) {
    .text {
      display: none;
    }

    .previous::part(button) {
      padding-inline-end: var(--spacing-1-5);
    }

    .next::part(button) {
      padding-inline-start: var(--spacing-1-5);
    }
  }
`;

/**
 * The link to the previous page: a chevron and, on a wide enough screen, a word.
 *
 * @element shadcn-pagination-previous
 *
 * @slot - Your own text, in place of `text`.
 * @slot icon - Your own icon.
 *
 * @csspart link - The anchor.
 */
@customElement('shadcn-pagination-previous')
export class PaginationPrevious extends PaginationLink {
  static override styles = [...PaginationLink.styles, directionStyles];

  /** The word shown. */
  @property({ type: String }) text = 'Previous';

  constructor() {
    super();
    this.label = 'Go to previous page';
    this.size = 'default';
  }

  protected override renderContent() {
    return html`<span class="icon"><slot name="icon">${chevronLeftIcon()}</slot></span
      ><span class="text"><slot>${this.text}</slot></span>`;
  }

  override firstUpdated(): void {
    this.renderRoot.querySelector('shadcn-button')!.classList.add('previous');
  }
}

/**
 * The link to the next page: a word, on a wide enough screen, and a chevron.
 *
 * @element shadcn-pagination-next
 *
 * @slot - Your own text, in place of `text`.
 * @slot icon - Your own icon.
 *
 * @csspart link - The anchor.
 */
@customElement('shadcn-pagination-next')
export class PaginationNext extends PaginationLink {
  static override styles = [...PaginationLink.styles, directionStyles];

  /** The word shown. */
  @property({ type: String }) text = 'Next';

  constructor() {
    super();
    this.label = 'Go to next page';
    this.size = 'default';
  }

  protected override renderContent() {
    return html`<span class="text"><slot>${this.text}</slot></span
      ><span class="icon"><slot name="icon">${chevronRightIcon()}</slot></span>`;
  }

  override firstUpdated(): void {
    this.renderRoot.querySelector('shadcn-button')!.classList.add('next');
  }
}

/**
 * Stands for the page numbers left out.
 *
 * @element shadcn-pagination-ellipsis
 *
 * @slot - Your own mark.
 *
 * @csspart ellipsis - The box around the mark.
 */
@customElement('shadcn-pagination-ellipsis')
export class PaginationEllipsis extends LitElement {
  static override styles = [
    hostStyles,
    css`
      :host {
        display: inline-flex;
        vertical-align: middle;
      }

      .ellipsis {
        display: inline-flex;
        width: var(--spacing-8);
        height: var(--spacing-8);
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
  @property({ type: String }) label = 'More pages';

  override render() {
    return html`<span part="ellipsis" class="ellipsis" aria-hidden="true"><slot>${ellipsisIcon()}</slot></span
      ><span class="sr-only">${this.label}</span>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-pagination': Pagination;
    'shadcn-pagination-content': PaginationContent;
    'shadcn-pagination-item': PaginationItem;
    'shadcn-pagination-link': PaginationLink;
    'shadcn-pagination-previous': PaginationPrevious;
    'shadcn-pagination-next': PaginationNext;
    'shadcn-pagination-ellipsis': PaginationEllipsis;
  }
}
