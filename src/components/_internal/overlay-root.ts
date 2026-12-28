import { css, LitElement, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';

/**
 * Why a user action opened or closed something.
 *
 * - `trigger-press`: its trigger was pressed.
 * - `trigger-hover`: the pointer rested on its trigger, or left. For submenus,
 *   menubars, navigation menus, tooltips and hover cards.
 * - `trigger-focus`: keyboard focus reached its trigger. Only for tooltips and
 *   hover cards.
 * - `close-press`: a control that closes it was pressed.
 * - `item-press`: an item of a menu, or a link of a navigation menu, was chosen.
 * - `escape-key`: Escape, or the system's back gesture.
 * - `outside-press`: a press outside it.
 * - `focus-out`: focus moved somewhere else. Only for non-modal content.
 * - `swipe`: it was swiped away. Only for drawers.
 */
export type OpenChangeReason =
  | 'trigger-press'
  | 'trigger-hover'
  | 'trigger-focus'
  | 'close-press'
  | 'item-press'
  | 'escape-key'
  | 'outside-press'
  | 'focus-out'
  | 'swipe';

export interface OpenChangeDetail {
  open: boolean;
  reason: OpenChangeReason;
}

/** The element that opens it. `control` is what the user presses, and what focus returns to. */
export interface TriggerElement extends HTMLElement {
  readonly control: HTMLElement;
}

/**
 * The element that holds the open state of an overlay. Its trigger and content
 * find it and register themselves. A user action goes through
 * `requestOpenChange`, which fires the cancelable event; a script sets `open`
 * and no event follows, as with a native control.
 */
export abstract class OverlayRoot extends LitElement {
  static override styles = css`
    :host {
      display: contents;
    }
  `;

  /** The name of the event that announces a change, for example `dialog-open-change`. */
  protected abstract readonly openChangeEvent: string;

  private _open = false;
  private readonly _triggers = new Set<TriggerElement>();
  private _activeTrigger?: TriggerElement;
  private _openedByTrigger = false;
  private _content?: HTMLElement;

  /** @internal Why the last change happened. Absent when a script made it. */
  changeReason?: OpenChangeReason;

  /** Whether the content is shown. */
  @property({ type: Boolean, reflect: true })
  get open(): boolean {
    return this._open;
  }

  set open(value: boolean) {
    if (value && !this._open) this._openedByTrigger = false;
    this._open = Boolean(value);
    this.changeReason = undefined;
  }

  /** Makes a change a user asked for. Returns whether it happened. */
  requestOpenChange(open: boolean, reason: OpenChangeReason, { cancelable = true } = {}): boolean {
    if (open === this.open) return false;
    const event = new CustomEvent<OpenChangeDetail>(this.openChangeEvent, {
      bubbles: true,
      composed: true,
      cancelable,
      detail: { open, reason },
    });
    if (!this.dispatchEvent(event)) return false;
    this.open = open;
    this.changeReason = reason;
    if (open) this._openedByTrigger = reason === 'trigger-press';
    this.openChangedByUser(open);
    return true;
  }

  /** For the events of earlier versions. */
  protected openChangedByUser(_open: boolean): void {}

  /** The triggers, the one last pressed first. */
  get triggers(): TriggerElement[] {
    const active = this._activeTrigger;
    const rest = [...this._triggers].filter((trigger) => trigger !== active);
    return active && this._triggers.has(active) ? [active, ...rest] : rest;
  }

  addTrigger(trigger: TriggerElement): void {
    this._triggers.add(trigger);
  }

  removeTrigger(trigger: TriggerElement): void {
    this._triggers.delete(trigger);
  }

  /** A trigger was pressed: it is the one to anchor to and return focus to. */
  pressTrigger(trigger: TriggerElement, open: boolean): void {
    this._activeTrigger = trigger;
    this.requestOpenChange(open, 'trigger-press');
  }

  /**
   * Where focus goes when it closes, best first. The trigger comes first if it
   * was pressed, because Safari does not focus a button on click; after a script
   * opened it, `before`, what had focus then.
   */
  focusTargets(before: Element | null): (Element | null | undefined)[] {
    const trigger = this.triggers[0]?.control;
    const previous = before === document.body ? null : before;
    return this._openedByTrigger ? [trigger, previous] : [previous, trigger];
  }

  /** @internal The content element, which triggers point `aria-controls` at. */
  get contentElement(): HTMLElement | undefined {
    return this._content;
  }

  set contentElement(content: HTMLElement | undefined) {
    if (content === this._content) return;
    this._content = content;
    this.requestUpdate();
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.dataset.state = this.open ? 'open' : 'closed';
  }
}
