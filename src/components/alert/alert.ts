import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { NamingController } from '../_internal/naming.js';

export type AlertVariant = 'default' | 'destructive';

/* Upstream's light red is under 4.5:1 on some surfaces, so it is moved towards the text color. */
const destructiveText = css`light-dark(color-mix(in oklab, var(--destructive) 85%, var(--foreground)), var(--destructive))`;

/**
 * A message that calls for attention, with an optional icon, title, description
 * and action.
 *
 * An `svg` that is a direct child is its icon. Anything else can be the icon with
 * `slot="icon"`.
 *
 * Its role is `alert`, which screen readers interrupt to announce when the
 * message appears. For a message that is on the page from the start, set a
 * quieter role on the element, such as `role="status"` or `role="note"`.
 * `aria-label`, `aria-labelledby` and `aria-describedby` set on the element
 * reach the alert.
 *
 * The element has `data-variant`.
 *
 * @element shadcn-alert
 *
 * @slot - `shadcn-alert-title`, `shadcn-alert-description`, `shadcn-alert-action`, an icon, or text.
 * @slot icon - An icon that is not a direct `svg` child.
 *
 * @csspart alert - The box.
 *
 * @cssprop --alert-action-space - Room kept for the action at the end of the box.
 */
@customElement('shadcn-alert')
export class Alert extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .alert {
      --_padding: var(--spacing-2-5);
      --_icon-space: calc(1rem + var(--spacing-2));
      position: relative;
      box-sizing: border-box;
      width: 100%;
      padding-block: var(--spacing-2);
      padding-inline: var(--_padding);
      overflow-wrap: break-word;
      text-align: start;
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      color: var(--card-foreground);
      background-color: var(--card);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
    }

    .destructive {
      color: ${destructiveText};
      --_description-color: ${destructiveText};
    }

    .with-icon {
      padding-inline-start: calc(var(--_padding) + var(--_icon-space));
    }

    .with-action {
      padding-inline-end: var(--alert-action-space, 4.5rem);
    }

    .content {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-0-5);
      min-width: 0;
    }

    /* Loose text and inline elements flow as one paragraph. */
    .content.loose {
      display: block;
    }

    ::slotted(svg),
    ::slotted([slot='icon']) {
      position: absolute;
      top: calc(var(--spacing-2) + var(--spacing-0-5));
      inset-inline-start: var(--_padding);
      width: 1rem;
      height: 1rem;
      pointer-events: none;
    }
  `;

  /** Visual style */
  @property({ type: String, reflect: true }) variant: AlertVariant = 'default';

  /** A quieter role than `alert`, such as `status` or `note`. The inner role gives way to it. */
  @property({ attribute: 'role' }) private _hostRole: string | null = null;

  @state() private _icon = false;
  @state() private _slottedIcon = false;
  @state() private _action = false;
  @state() private _loose = false;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('[role="alert"]') });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'alert';
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.variant = this.variant;
  }

  override render() {
    const classes = [
      this.variant,
      this._icon || this._slottedIcon ? 'with-icon' : '',
      this._action ? 'with-action' : '',
    ].join(' ');
    return html`<div part="alert" class="alert ${classes}" role=${this._hostRole == null ? 'alert' : nothing}>
      <slot name="icon" @slotchange=${this._findSlottedIcon}></slot>
      <div class="content ${this._loose ? 'loose' : ''}"><slot @slotchange=${this._findParts}></slot></div>
    </div>`;
  }

  private _findSlottedIcon(event: Event): void {
    this._slottedIcon = (event.currentTarget as HTMLSlotElement).assignedElements({ flatten: true }).length > 0;
  }

  private _findParts(event: Event): void {
    const nodes = (event.currentTarget as HTMLSlotElement).assignedNodes({ flatten: true });
    const elements = nodes.filter((node): node is Element => node instanceof Element);
    this._icon = elements.some((element) => element.localName === 'svg');
    this._action = elements.some((element) => element.localName === 'shadcn-alert-action');
    this._loose = nodes.some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim() !== '');
  }
}

/** Links in the title and the description. */
const links = css`
  ::slotted(a) {
    color: inherit;
    /* Important: a page reset's a { text-decoration: none } would unmark the link. */
    text-decoration-line: underline !important;
    text-underline-offset: 3px;
  }

  ::slotted(a:hover) {
    color: var(--foreground);
  }
`;

/**
 * The heading of an alert.
 *
 * @element shadcn-alert-title
 *
 * @slot - The text.
 */
@customElement('shadcn-alert-title')
export class AlertTitle extends LitElement {
  static override styles = [
    css`
      :host {
        display: block;
        font-weight: var(--font-medium);
      }

      :host([hidden]) {
        display: none;
      }
    `,
    links,
  ];

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'alert-title';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * What the alert has to say.
 *
 * @element shadcn-alert-description
 *
 * @slot - Text, or paragraphs.
 */
@customElement('shadcn-alert-description')
export class AlertDescription extends LitElement {
  static override styles = [
    css`
      :host {
        display: block;
        color: var(--_description-color, var(--muted-foreground));
        text-wrap: balance;
      }

      :host([hidden]) {
        display: none;
      }

      @media (min-width: 48rem) {
        :host {
          text-wrap: pretty;
        }
      }

      ::slotted(p) {
        margin: 0;
      }

      ::slotted(p:not(:last-child)) {
        margin-block-end: var(--spacing-4);
      }
    `,
    links,
  ];

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'alert-description';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * A button or a link in the top corner at the end of an alert.
 *
 * @element shadcn-alert-action
 *
 * @slot - The control.
 */
@customElement('shadcn-alert-action')
export class AlertAction extends LitElement {
  static override styles = css`
    :host {
      position: absolute;
      top: var(--spacing-2);
      inset-inline-end: var(--spacing-2);
      display: flex;
      gap: var(--spacing-2);
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'alert-action';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-alert': Alert;
    'shadcn-alert-title': AlertTitle;
    'shadcn-alert-description': AlertDescription;
    'shadcn-alert-action': AlertAction;
  }
}
