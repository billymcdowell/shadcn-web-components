/**
 * The element that wraps the user's own control and opens an overlay. A subclass
 * says where the overlay's `OverlayRoot` is; the context it comes from has to
 * make the trigger render again when `open` changes.
 */
import { html, LitElement, type CSSResultGroup, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import type { OverlayRoot } from './overlay-root.js';
import { TriggerController, triggerStyles } from './trigger.js';

let contentIds = 0;

export abstract class OverlayTrigger extends LitElement {
  static override styles: CSSResultGroup = triggerStyles;

  /** Disables a trigger that holds only text. A control is disabled itself. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** What it opens, for `aria-haspopup`. */
  protected readonly popupRole: string = 'dialog';

  private registeredWith?: OverlayRoot;

  private readonly trigger = new TriggerController(this, {
    press: (event) => this.press(event),
    aria: () => this.ariaFor(),
  });

  /** The element that holds the open state. */
  protected abstract get root(): OverlayRoot | undefined;

  /** The control the trigger wraps, or the trigger itself. */
  get control(): HTMLElement {
    return this.trigger.control;
  }

  /** Whether the control, or the wrapper around it, is disabled. */
  protected get inactive(): boolean {
    return this.trigger.disabled;
  }

  /** The ARIA of whatever is pressed. `null` removes an attribute. */
  protected ariaFor(): Record<string, string | null> {
    const { root } = this;
    const content = root?.open ? root.contentElement : undefined;
    if (content && !content.id) content.id = `${content.localName}-${(contentIds += 1)}`;
    return {
      'aria-haspopup': this.popupRole,
      'aria-expanded': String(root?.open === true),
      'aria-controls': content?.id ?? null,
    };
  }

  /** The control was pressed. It toggles, unless a subclass does something else. */
  protected press(_event: Event): void {
    const { root } = this;
    root?.pressTrigger(this, !root.open);
  }

  private register(root: OverlayRoot | undefined): void {
    if (root === this.registeredWith) return;
    this.registeredWith?.removeTrigger(this);
    this.registeredWith = root;
    root?.addTrigger(this);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // Set again after a move, which took it out of the root's list.
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.register(undefined);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.register(this.root);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.state = this.root?.open ? 'open' : 'closed';
  }

  override render() {
    return html`<slot></slot>`;
  }
}
