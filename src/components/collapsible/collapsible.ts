import { css, html, LitElement, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { DisclosurePanel, panelStyles } from '../_internal/disclosure.js';
import { closestOfType, flatDescendants } from '../_internal/focus.js';
import { mirrorAttribute, NamingController } from '../_internal/naming.js';
import { TriggerController, triggerStyles } from '../_internal/trigger.js';

export interface CollapsibleOpenChangeDetail {
  open: boolean;
  reason: 'trigger-press' | 'find-in-page';
}

let contentIds = 0;

/**
 * A region that a trigger opens and closes. Lay it out as you like: the element
 * is a block, and the trigger and content can be anywhere inside it.
 *
 * Setting `open` from a script fires nothing. A user action fires
 * `collapsible-open-change` first, on this element; `preventDefault()` keeps it
 * as it is. The event bubbles, so check `event.target` when they are nested.
 *
 * The element has `data-state`, `open` or `closed`, and `data-disabled`.
 *
 * @element shadcn-collapsible
 *
 * @slot - A `shadcn-collapsible-trigger`, a `shadcn-collapsible-content` and
 * anything else.
 *
 * @fires {CustomEvent<CollapsibleOpenChangeDetail>} collapsible-open-change -
 * Before a user opens or closes it. Cancelable. Detail `{ open, reason }`, where
 * `reason` is `trigger-press` or `find-in-page`.
 * @fires {CustomEvent<{ open: boolean }>} collapsible-change - Deprecated: use
 * `collapsible-open-change`. After the change.
 */
@customElement('shadcn-collapsible')
export class Collapsible extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  private _open = false;

  /** Whether the content is shown. */
  @property({ type: Boolean, reflect: true })
  get open(): boolean {
    return this._open;
  }

  set open(value: boolean) {
    this._open = Boolean(value);
    this.updateParts();
  }

  /** Stops a user from opening or closing it. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** @internal Something a user did. Returns whether it happened. */
  request(open: boolean, reason: CollapsibleOpenChangeDetail['reason']): boolean {
    if (this.disabled || open === this.open) return false;
    const allowed = this.dispatchEvent(
      new CustomEvent<CollapsibleOpenChangeDetail>('collapsible-open-change', {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { open, reason },
      }),
    );
    if (!allowed) return false;
    this.open = open;
    this.dispatchEvent(new CustomEvent('collapsible-change', { bubbles: true, composed: true, detail: { open } }));
    return true;
  }

  /** The parts of this one, not those of one nested in it. */
  private get parts(): (CollapsibleTrigger | CollapsibleContent)[] {
    return flatDescendants(this).filter(
      (element): element is CollapsibleTrigger | CollapsibleContent =>
        (element instanceof CollapsibleTrigger || element instanceof CollapsibleContent) &&
        closestOfType(element, Collapsible) === this,
    );
  }

  /** @internal */
  get trigger(): CollapsibleTrigger | undefined {
    return this.parts.find((part) => part instanceof CollapsibleTrigger);
  }

  /** @internal */
  get content(): CollapsibleContent | undefined {
    return this.parts.find((part) => part instanceof CollapsibleContent);
  }

  /** @internal Renders the parts again, after a change here or among them. */
  updateParts(): void {
    this.parts.forEach((part) => part.requestUpdate());
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.state = this.open ? 'open' : 'closed';
    this.toggleAttribute('data-disabled', this.disabled);
    this.updateParts();
  }

  override render() {
    return html`<slot @slotchange=${() => this.updateParts()}></slot>`;
  }
}

/**
 * Opens and closes its collapsible. Put text in it and it is a button. Wrap your
 * own control, such as a `shadcn-button`, and that control is the button.
 *
 * `aria-label` set on the element names the button.
 *
 * The element has `data-state`, `data-panel-open` while open, and
 * `data-disabled`.
 *
 * @element shadcn-collapsible-trigger
 *
 * @slot - The label, or your own control.
 *
 * @fires collapsible-toggle - Deprecated: use `collapsible-open-change`. When it
 * is pressed.
 *
 * @csspart trigger - The button drawn around text. Not there around your own
 * control.
 */
@customElement('shadcn-collapsible-trigger')
export class CollapsibleTrigger extends LitElement {
  static override styles = [
    triggerStyles,
    css`
      button {
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: var(--radius-sm);
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
        outline: none;
      }

      button:focus-visible {
        outline: 3px solid color-mix(in oklab, var(--ring) 50%, transparent);
      }

      button:disabled {
        cursor: default;
        opacity: 0.5;
      }
    `,
  ];

  /** Stops this trigger. `disabled` on the collapsible stops them all. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** Whether the collapsible is open. */
  @property({ type: Boolean })
  get open(): boolean {
    return this.root?.open ?? false;
  }

  set open(value: boolean) {
    if (this.root) this.root.open = value;
  }

  private readonly trigger = new TriggerController(this, {
    press: () => this.press(),
    aria: () => ({
      'aria-expanded': String(this.open),
      'aria-controls': this.controlled?.id ?? null,
      'aria-disabled': this.disabled || this.root?.disabled ? 'true' : null,
    }),
    own: () => this.renderRoot.querySelector('button'),
  });

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('button') });
  }

  private get root(): Collapsible | undefined {
    return closestOfType(this, Collapsible);
  }

  /** The content, while it is there to point at. */
  private get controlled(): CollapsibleContent | undefined {
    const content = this.open ? this.root?.content : undefined;
    if (content && !content.id) content.id = `shadcn-collapsible-content-${(contentIds += 1)}`;
    return content;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.requestUpdate();
  }

  override focus(options?: FocusOptions): void {
    const control = this.trigger.control;
    if (control === this) super.focus(options);
    else control.focus(options);
  }

  private press(): void {
    this.dispatchEvent(new CustomEvent('collapsible-toggle', { bubbles: true, composed: true }));
    this.root?.request(!this.open, 'trigger-press');
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.state = this.open ? 'open' : 'closed';
    this.toggleAttribute('data-panel-open', this.open);
    this.toggleAttribute('data-disabled', this.disabled || Boolean(this.root?.disabled));
    // An id cannot be followed out of a shadow root; an element reference can.
    const button = this.renderRoot.querySelector('button');
    if (button && 'ariaControlsElements' in button) {
      const content = this.controlled;
      if (content) button.ariaControlsElements = [content];
      else mirrorAttribute(button, 'aria-controls', null);
    }
  }

  override render() {
    if (this.trigger.slottedControl) return html`<slot></slot>`;
    const disabled = this.disabled || Boolean(this.root?.disabled);
    return html`<button part="trigger" type="button" ?disabled=${disabled}><slot></slot></button>`;
  }
}

/**
 * What opens and closes. Its height animates, and while open it grows with its
 * content. Closed, it is out of the Tab order and the accessibility tree, and
 * find in page still finds what is in it and opens it, where the browser has
 * `hidden="until-found"`.
 *
 * The element has no box of its own: style `::part(content)`.
 *
 * @element shadcn-collapsible-content
 *
 * @slot - The content.
 *
 * @csspart panel - What opens and closes. Its `transition` sets the speed.
 * @csspart content - The box around the content. Put padding here.
 */
@customElement('shadcn-collapsible-content')
export class CollapsibleContent extends DisclosurePanel {
  static override styles = panelStyles;

  private _open = false;

  /** Whether the collapsible is open. */
  @property({ type: Boolean })
  get open(): boolean {
    return this.root?.open ?? this._open;
  }

  set open(value: boolean) {
    this._open = Boolean(value);
    if (this.root) this.root.open = value;
    else this.requestUpdate();
  }

  private get root(): Collapsible | undefined {
    return closestOfType(this, Collapsible);
  }

  protected get expanded(): boolean {
    return this.open;
  }

  protected override get locked(): boolean {
    return Boolean(this.root?.disabled);
  }

  protected reveal(): boolean {
    return this.root?.request(true, 'find-in-page') ?? false;
  }

  protected get returnFocusTo(): HTMLElement | undefined {
    return this.root?.trigger;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.requestUpdate();
    // The triggers point at the content, which has only now come.
    this.root?.updateParts();
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-collapsible': Collapsible;
    'shadcn-collapsible-trigger': CollapsibleTrigger;
    'shadcn-collapsible-content': CollapsibleContent;
  }
}
