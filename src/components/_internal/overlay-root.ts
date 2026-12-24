import { css, LitElement, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';

/**
 * Why a user action opened or closed something.
 *
 * - `trigger-press`: its trigger was pressed.
 * - `close-press`: a control that closes it was pressed.
 * - `escape-key`: Escape, or the system's back gesture.
 * - `outside-press`: a press outside it.
 * - `focus-out`: focus moved somewhere else. Only for non-modal content.
 */
export type OpenChangeReason = 'trigger-press' | 'close-press' | 'escape-key' | 'outside-press' | 'focus-out';

export interface OpenChangeDetail {
  open: boolean;
  reason: OpenChangeReason;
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
  private readonly _triggers = new Set<HTMLElement>();
  private _activeTrigger?: HTMLElement;
  private _content?: HTMLElement;

  /** Why the last change happened. Absent when a script made it. */
  changeReason?: OpenChangeReason;

  /** Whether the content is shown. */
  @property({ type: Boolean, reflect: true })
  get open(): boolean {
    return this._open;
  }

  set open(value: boolean) {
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
    this.openChangedByUser(open);
    return true;
  }

  /** For the events of earlier versions. */
  protected openChangedByUser(_open: boolean): void {}

  /** The triggers, the one last pressed first. */
  get triggers(): HTMLElement[] {
    const active = this._activeTrigger;
    const rest = [...this._triggers].filter((trigger) => trigger !== active);
    return active && this._triggers.has(active) ? [active, ...rest] : rest;
  }

  addTrigger(trigger: HTMLElement): void {
    this._triggers.add(trigger);
  }

  removeTrigger(trigger: HTMLElement): void {
    this._triggers.delete(trigger);
  }

  /** A trigger was pressed: it is the one to anchor to and return focus to. */
  pressTrigger(trigger: HTMLElement, open: boolean): void {
    this._activeTrigger = trigger;
    this.requestOpenChange(open, 'trigger-press');
  }

  /** The content element, which triggers point `aria-controls` at. */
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
