import { ContextProvider, createContext } from '@lit/context';
import { html, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { OverlayRoot, type OpenChangeDetail, type OpenChangeReason } from '../_internal/overlay-root.js';

export type { OpenChangeDetail, OpenChangeReason };

export interface DialogContextValue {
  open: boolean;
  /** Opens or closes as a user action would, with its event. */
  setOpen: (open: boolean) => void;
  /** The element that holds the state, for the dialog's own parts. */
  root?: OverlayRoot;
}

export const dialogContext = createContext<DialogContextValue>('shadcn-dialog');

/**
 * Holds the open state of a dialog. It has no box of its own.
 *
 * Setting `open` from a script fires nothing. A user action fires
 * `dialog-open-change` first, on this element; `preventDefault()` keeps the
 * dialog as it is. The event bubbles, so check `event.target` when dialogs are
 * nested.
 *
 * @element shadcn-dialog
 *
 * @slot - The trigger and the content.
 *
 * @fires {CustomEvent<OpenChangeDetail>} dialog-open-change - Before a user
 * action opens or closes it. Cancelable. Detail `{ open, reason }`, where
 * `reason` is `trigger-press`, `close-press`, `escape-key` or `outside-press`.
 * @fires open - Deprecated: use `dialog-open-change`. Does not bubble.
 * @fires close - Deprecated: use `dialog-open-change`. Does not bubble.
 */
@customElement('shadcn-dialog')
export class Dialog extends OverlayRoot {
  protected readonly openChangeEvent: string = 'dialog-open-change';

  /** Keeps a press outside the dialog from closing it. Escape still does. */
  @property({ type: Boolean, attribute: 'disable-pointer-dismissal' }) disablePointerDismissal = false;

  private readonly provider = new ContextProvider(this, { context: dialogContext, initialValue: this.contextValue() });

  private contextValue(): DialogContextValue {
    return {
      open: this.open,
      setOpen: (open: boolean) => void this.requestOpenChange(open, open ? 'trigger-press' : 'close-press'),
      root: this,
    };
  }

  protected override openChangedByUser(open: boolean): void {
    this.dispatchEvent(new CustomEvent(open ? 'open' : 'close'));
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    // A new value each time, so the parts render again.
    this.provider.setValue(this.contextValue());
  }

  override render() {
    return html`<slot></slot>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-dialog': Dialog;
  }
}
