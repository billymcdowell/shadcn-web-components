import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { Toaster } from '../toast/toaster.js';

export { toast } from '../toast/toast-store.js';
export type {
  ToastAction,
  ToastData,
  ToastFunction,
  ToastId,
  ToastOptions,
  ToastPosition,
  ToastPromiseOptions,
  ToastType,
} from '../toast/toast-store.js';

/**
 * The 0.2.1 form of `shadcn-toaster`, which it now is, with its old defaults:
 * 4 seconds, no close buttons, and Alt+T as well as F6. It takes everything
 * `shadcn-toaster` does, and has the same parts.
 *
 * @deprecated Use `shadcn-toaster`.
 *
 * @element shadcn-sonner
 *
 * @csspart viewport - The region the toasts are in.
 * @csspart toast - One toast.
 * @csspart content - The inside of a toast.
 * @csspart icon - The status icon.
 * @csspart title - The title.
 * @csspart description - The description.
 * @csspart action - The action button.
 * @csspart cancel - The cancel button.
 * @csspart close-button - The close button.
 *
 * @cssprop [--sonner-offset=1rem] - Distance from the edge of the window.
 * @cssprop [--sonner-width=24rem] - The widest a toast gets.
 * @cssprop [--sonner-gap=0.75rem] - Space between the toasts of an open stack.
 */
@customElement('shadcn-sonner')
export class Sonner extends Toaster {
  override timeout = 4000;

  /** Milliseconds before a toast closes, unless it says itself. The same as `timeout`. */
  @property({ type: Number })
  get duration(): number {
    return this.timeout;
  }

  set duration(value: number) {
    this.timeout = value;
  }

  /** How many toasts are shown at once. The same as `limit`. */
  @property({ type: Number, attribute: 'visible-toasts' })
  get visibleToasts(): number {
    return this.limit;
  }

  set visibleToasts(value: number) {
    this.limit = value;
  }

  /** A close button on every toast that does not say otherwise. */
  @property({ type: Boolean, reflect: true, attribute: 'close-button' }) override closeButton = false;

  override closeLabel = 'Dismiss notification';

  protected override defaultLabel = 'Notifications (Alt+T)';

  protected override isHotkey(event: KeyboardEvent): boolean {
    return super.isHotkey(event) || (event.altKey && event.code === 'KeyT');
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-sonner': Sonner;
  }
}
