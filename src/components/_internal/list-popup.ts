/**
 * The popup of Select and Combobox. Both are form controls, and a class can only
 * be one of `FormControl` and `OverlayRoot`, so the control holds a
 * `ListOverlay` for its open state and registers it with the floating base.
 */
import type { CSSResultGroup, PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from './define.js';
import { FloatingContent } from './floating-content.js';
import { floatingStyles, type Align } from './floating.js';
import { OverlayRoot } from './overlay-root.js';
import { listSurfaceStyles } from './list-styles.js';

/** The open state of a list's popup. It draws nothing and lives in the control's shadow root. */
@customElement('shadcn-internal-list-overlay')
export class ListOverlay extends OverlayRoot {
  /** The event that announces a change. */
  eventName = '';

  /** Called whenever `open` is set, by a user or a script. */
  changed?: () => void;

  protected get openChangeEvent(): string {
    return this.eventName;
  }

  override requestUpdate(...args: Parameters<OverlayRoot['requestUpdate']>): void {
    super.requestUpdate(...args);
    if (args[0] === 'open') this.changed?.();
  }
}

/**
 * A list beside its control. Focus stays on the control, or on a search field
 * in the list, so nothing here takes it away with a press.
 */
export abstract class ListPopup extends FloatingContent {
  static override styles: CSSResultGroup = [floatingStyles, listSurfaceStyles];

  /** How the list lines up along its side. `start` and `end` follow the text direction. */
  @property({ type: String }) override align: Align = 'center';

  /** @internal A long list stays with its field, and scrolls. */
  override get mayGoBeside(): boolean {
    return false;
  }

  constructor() {
    super();
    this.addEventListener('mousedown', (event) => {
      const [target] = event.composedPath();
      if (!(target instanceof HTMLInputElement)) event.preventDefault();
    });
  }

  protected override firstUpdated(changed: PropertyValues): void {
    super.firstUpdated(changed);
    // A popover is a group to Chromium, which here would be a group around the options.
    this.surface?.setAttribute('role', 'presentation');
    this.surface?.removeAttribute('tabindex');
  }

  /** Takes the list out of reach, or back. */
  setInert(inert: boolean): void {
    if (this.surface) this.surface.inert = inert;
  }

  // The floating base's way of saying it is on screen; see `opened`.
  protected override get takesFocus(): boolean {
    return true;
  }

  protected override get returnsFocus(): boolean {
    return false;
  }

  protected override get dismissOnFocusOut(): boolean {
    return true;
  }

  protected override takeFocus(): void {
    this.opened();
  }

  /** The list has been placed and can be scrolled. */
  protected opened(): void {}
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-internal-list-overlay': ListOverlay;
  }
}
