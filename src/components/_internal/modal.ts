/**
 * The base of every modal: a native `dialog` shown with `showModal()`, so it is
 * in the top layer and the rest of the page is inert. It adds what the browser
 * does not do the same way everywhere: the order of Escape and outside presses,
 * scroll lock, initial focus and focus return, the exit animation, and the name.
 *
 * A subclass is a content element. It names its title and description elements
 * and styles `.overlay` and `.panel`. Drag gestures move `panel` and fade
 * `overlay`; neither animation holds its end state while open, so inline styles
 * apply.
 */
import { ContextConsumer } from '@lit/context';
import { css, html, LitElement, nothing, type CSSResultGroup, type PropertyValues } from 'lit';
import { state } from 'lit/decorators.js';
import { dialogContext, type Dialog } from '../dialog/dialog-core.js';
import { exitAnimation } from './exit-animation.js';
import {
  deepActiveElement,
  flatContains,
  focusFirstAvailable,
  focusInitial,
  rendered,
  wrapTab,
} from './focus.js';
import {
  closeLayer,
  hasModalBelow,
  isEscaping,
  openLayer,
  raiseAbove,
  removeLayer,
  topLayer,
  type DismissReason,
  type Layer,
} from './layers.js';
import { NamingController } from './naming.js';
import type { OverlayRoot } from './overlay-root.js';
import { lockScroll } from './scroll-lock.js';

export type ModalRole = 'dialog' | 'alertdialog';

export const modalStyles = css`
  :host {
    display: contents;
  }

  :host([hidden]) {
    display: none;
  }

  /* \`dialog:modal\` as well, or the browser's own limits win. */
  dialog,
  dialog:modal {
    position: fixed;
    inset: 0;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    margin: 0;
    border: 0;
    padding: 0;
    overflow: auto;
    overscroll-behavior: contain;
    background: transparent;
    color: inherit;
    outline: none;
  }

  dialog[open] {
    display: flex;
    flex-direction: column;
  }

  dialog::backdrop {
    background: transparent;
  }

  .overlay {
    position: fixed;
    inset: 0;
  }

  .panel {
    position: relative;
    box-sizing: border-box;
    outline: none;
    text-align: start;
    white-space: normal;
  }

  @keyframes shadcn-modal-fade-in {
    from {
      opacity: 0;
    }
  }

  @keyframes shadcn-modal-fade-out {
    to {
      opacity: 0;
    }
  }

  dialog[data-state='open'] .overlay {
    animation: shadcn-modal-fade-in 100ms ease;
  }

  dialog[data-state='closed'] .overlay {
    animation: shadcn-modal-fade-out 100ms ease forwards;
  }

  /* Important, so that a subclass's animations do not need to repeat this. */
  @media (prefers-reduced-motion: reduce) {
    .overlay,
    .panel {
      animation: none !important;
    }
  }
`;

export abstract class ModalContent extends LitElement {
  static override styles: CSSResultGroup = modalStyles;

  /** The tag of the element whose text names the dialog. */
  protected abstract readonly titleElement: string;
  /** The tag of the element whose text describes it. */
  protected abstract readonly descriptionElement: string;
  protected readonly dialogRole: ModalRole = 'dialog';

  /** Whether another modal is underneath, which already has an overlay. */
  @state() private nested = false;

  private readonly context = new ContextConsumer(this, { context: dialogContext, subscribe: true });
  private readonly layer: Layer;
  private phase: 'closed' | 'open' | 'closing' = 'closed';
  private unlock?: () => void;
  private opener: Element | null = null;
  private lastFocused: Element | null = null;

  constructor() {
    super();
    const layer: Layer = {
      element: this,
      modal: true,
      surface: () => this.panel,
      triggers: () => this.root?.triggers ?? [],
      dismiss: (reason) => this.dismiss(reason),
      closeWithParent: (reason) => {
        if (reason) this.root?.requestOpenChange(false, reason, { cancelable: false });
        else if (this.root) this.root.open = false;
      },
      restack: () => this.restack(),
      stackChanged: () => {
        if (this.phase === 'open') this.nested = hasModalBelow(layer);
      },
    };
    this.layer = layer;

    new NamingController(this, {
      target: () => this.dialog,
      labelledBy: () => [this.ownPart(this.titleElement)],
      describedBy: () => [this.ownPart(this.descriptionElement)],
    });

    this.addEventListener('focusin', (event) => (this.lastFocused = event.composedPath()[0] as Element));
  }

  /** The element that holds the open state. */
  protected get root(): OverlayRoot | undefined {
    return this.context.value?.root;
  }

  /** Whether a press on the overlay closes it. */
  protected get dismissOnOutsidePress(): boolean {
    return !(this.root as Dialog | undefined)?.disablePointerDismissal;
  }

  /** Whether Escape and the back gesture close it. */
  protected get dismissOnEscape(): boolean {
    return true;
  }

  private get dialog(): HTMLDialogElement | null {
    return this.renderRoot.querySelector('dialog');
  }

  protected get panel(): HTMLElement | null {
    return this.renderRoot.querySelector('.panel');
  }

  protected get overlay(): HTMLElement | null {
    return this.renderRoot.querySelector('.overlay');
  }

  /** The first title or description that belongs to this content and not to one nested in it. */
  private ownPart(tag: string): Element | undefined {
    return [...this.querySelectorAll(tag)].find((element) => element.parentElement?.closest(this.localName) === this);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // Set again after a move: the move closed the native dialog.
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.phase === 'closed') return;
    const hadFocus = this.lastFocused !== null;
    this.phase = 'closed';
    removeLayer(this.layer);
    this.dialog?.close();
    this.unlock?.();
    this.unlock = undefined;
    queueMicrotask(() => {
      if (this.isConnected) return;
      this.lastFocused = null;
      if (hadFocus && deepActiveElement() === document.body) this.returnFocus();
    });
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const root = this.root;
    if (root) root.contentElement = this;
    const open = root?.open === true;
    if (open && this.phase !== 'open') this.show();
    else if (!open && this.phase === 'open') void this.hide();
  }

  private setState(value: 'open' | 'closed'): void {
    this.dataset.state = value;
    if (this.dialog) this.dialog.dataset.state = value;
  }

  private show(): void {
    const dialog = this.dialog;
    if (!dialog || !this.isConnected) return;
    const reopened = this.phase === 'closing';
    // A moved dialog keeps what it remembered.
    if (!reopened && this.lastFocused === null) this.opener = deepActiveElement();
    this.phase = 'open';
    this.setState('open');
    this.unlock ??= lockScroll();
    // Read before showing, which moves focus itself.
    const remembered = this.lastFocused;
    openLayer(this.layer, this.opener);
    this.nested = hasModalBelow(this.layer);
    if (!dialog.open) {
      dialog.showModal();
      // The browsers choose differently; `moveFocusIn` chooses once the content is there.
      this.panel?.focus();
    }
    raiseAbove(this.layer);
    if (!reopened) void this.moveFocusIn(remembered);
  }

  private async moveFocusIn(remembered: Element | null): Promise<void> {
    await rendered(this);
    const panel = this.panel;
    if (this.phase !== 'open' || !panel) return;
    const active = deepActiveElement();
    // The page, or a control's own `autofocus`, may have been here first.
    if (active !== panel && flatContains(panel, active)) return;
    // What had focus before the element was moved or closed by the browser.
    if (remembered && remembered !== panel && flatContains(panel, remembered) && focusFirstAvailable([remembered])) {
      return;
    }
    focusInitial(panel, panel);
  }

  private async hide(): Promise<void> {
    const dialog = this.dialog;
    if (!dialog) return;
    this.phase = 'closing';
    closeLayer(this.layer, this.root?.changeReason);
    this.setState('closed');
    await exitAnimation(dialog);
    if (this.phase === 'closing') this.finishClose();
  }

  private finishClose(): void {
    const active = deepActiveElement();
    // Focus that has already gone somewhere else stays there.
    const hadFocus = active === null || active === document.body || flatContains(this, active);
    this.phase = 'closed';
    this.lastFocused = null;
    this.dialog?.close();
    this.unlock?.();
    this.unlock = undefined;
    if (hadFocus) this.returnFocus();
  }

  /** To the trigger, else to what had focus before. Safari does not focus a button on click. */
  private returnFocus(): void {
    const triggers = (this.root?.triggers ?? []).map(
      (trigger) => (trigger as { control?: Element }).control ?? trigger,
    );
    const before = this.opener === document.body ? null : this.opener;
    focusFirstAvailable([triggers[0], before]);
  }

  private restack(): void {
    const dialog = this.dialog;
    if (!dialog?.open) return;
    const focused = deepActiveElement();
    dialog.close();
    dialog.showModal();
    if (focused && flatContains(this, focused)) (focused as HTMLElement).focus();
  }

  private dismiss(reason: DismissReason): void {
    if (reason === 'outside-press' && !this.dismissOnOutsidePress) return;
    if (reason === 'escape-key' && !this.dismissOnEscape) return;
    this.root?.requestOpenChange(false, reason);
  }

  /** The browser asks to close: a back gesture, or an Escape that got past the layer stack. */
  private onCancel(event: Event): void {
    // A file input in the content fires `cancel` too, and it bubbles.
    if (event.target !== this.dialog) return;
    event.preventDefault();
    if (!isEscaping()) topLayer()?.dismiss('escape-key');
  }

  /** The browser closed it anyway, as it may after a `cancel` that was refused once. */
  private onClose(event: Event): void {
    const dialog = this.dialog;
    if (event.target !== dialog || !dialog || dialog.open || !this.isConnected) return;
    if (this.phase === 'closing') return this.finishClose();
    if (this.phase !== 'open') return;
    const remembered = this.lastFocused;
    dialog.showModal();
    this.panel?.focus();
    raiseAbove(this.layer);
    void this.moveFocusIn(remembered);
  }

  private onKeyDown(event: KeyboardEvent): void {
    const panel = this.panel;
    // A nested dialog sees its own Tab first and marks it handled.
    if (panel) wrapTab(event, panel, panel);
  }

  /** What goes in the panel. */
  protected renderPanel(): unknown {
    return html`<slot></slot>`;
  }

  override render() {
    return html`
      <dialog
        role=${this.dialogRole === 'alertdialog' ? 'alertdialog' : nothing}
        aria-modal="true"
        @cancel=${this.onCancel}
        @close=${this.onClose}
        @keydown=${this.onKeyDown}
      >
        ${this.nested ? nothing : html`<div part="overlay" class="overlay"></div>`}
        <div part="content" class="panel" tabindex="-1">${this.renderPanel()}</div>
      </dialog>
    `;
  }
}
