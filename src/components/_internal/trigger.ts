/**
 * The behaviour of an element that wraps the user's own control to open or
 * close something. There is always exactly one Tab stop:
 *
 * - If the content has a control, native or a custom element such as
 *   `shadcn-button`, the ARIA goes on the control and the wrapper is inert.
 * - If it holds only text or graphics, the wrapper becomes the button itself.
 *
 * The wrapper is as wide as the control. One whose class has a static `fillsRow`,
 * such as a menu button of the sidebar, gets the whole row instead.
 */
import { css, type ReactiveController, type ReactiveControllerHost } from 'lit';
import { flatContains, isDisabled } from './focus.js';
import { mirrorAttribute } from './naming.js';

/** Lets the control stretch with the wrapper, and styles the wrapper when it is the button. */
export const triggerStyles = css`
  :host {
    display: inline-flex;
    vertical-align: middle;
  }

  :host([data-fill]) {
    display: flex;
  }

  :host([hidden]) {
    display: none;
  }

  ::slotted(*) {
    flex: auto;
  }

  :host([role='button']) {
    cursor: pointer;
    border-radius: var(--radius-sm);
  }

  :host([role='button'][aria-disabled='true']) {
    cursor: default;
    opacity: 0.5;
  }

  :host(:focus-visible) {
    outline: 3px solid color-mix(in oklab, var(--ring) 50%, transparent);
  }
`;

const controls =
  'button, a[href], input:not([type="hidden"]), select, textarea, summary, ' +
  '[tabindex]:not([tabindex="-1"]), [role="button"], [role="link"], [contenteditable]:not([contenteditable="false"])';

function isControl(element: Element): boolean {
  if (element.matches(controls)) return true;
  const shadow = element.shadowRoot;
  return !!shadow && (shadow.delegatesFocus || shadow.querySelector(controls) !== null);
}

export interface TriggerOptions {
  /** The control was pressed and is enabled. */
  press: (event: Event) => void;
  /** ARIA for whatever is pressed. `null` removes an attribute. */
  aria?: () => Record<string, string | null>;
  /**
   * A button the element draws in its shadow root when the page slots no
   * control. It renders it only while `slottedControl` is absent.
   */
  own?: () => HTMLElement | null | undefined;
}

export class TriggerController implements ReactiveController {
  private observer?: MutationObserver;
  private current?: HTMLElement;
  private applied: string[] = [];
  private readonly awaited = new WeakSet<Element>();
  private slotted?: HTMLElement;

  constructor(
    private readonly host: ReactiveControllerHost & HTMLElement,
    private readonly options: TriggerOptions,
  ) {
    host.addController(this);
  }

  /** The control the page put inside, if it did. */
  get slottedControl(): HTMLElement | undefined {
    return [...this.host.querySelectorAll<HTMLElement>('*')].find(isControl);
  }

  /** The user's control, or the wrapper where there is none. */
  get control(): HTMLElement {
    return this.current ?? this.host;
  }

  get disabled(): boolean {
    const { control, host } = this;
    if (host.hasAttribute('disabled')) return true;
    if (control === host) return false;
    return isDisabled(control) || control.hasAttribute('disabled') || control.getAttribute('aria-disabled') === 'true';
  }

  hostConnected(): void {
    this.observer = new MutationObserver((records) => {
      // The wrapper's own attributes are written here; only `disabled` is the page's.
      const ours = records.every(
        ({ type, target, attributeName }) => type === 'attributes' && target === this.host && attributeName !== 'disabled',
      );
      if (!ours) this.update();
    });
    this.observer.observe(this.host, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['disabled', 'href', 'tabindex', 'role', 'contenteditable'],
    });
    this.host.addEventListener('click', this.pressLast, true);
    this.host.addEventListener('click', this.onClick);
    this.host.addEventListener('keydown', this.onKeyDown);
    this.host.addEventListener('keyup', this.onKeyUp);
  }

  hostDisconnected(): void {
    this.observer?.disconnect();
    this.host.removeEventListener('click', this.pressLast, true);
    this.host.removeEventListener('click', this.onClick);
    this.host.removeEventListener('keydown', this.onKeyDown);
    this.host.removeEventListener('keyup', this.onKeyUp);
  }

  hostUpdated(): void {
    this.update();
  }

  update(): void {
    const { host } = this;
    const elements = [...host.querySelectorAll<HTMLElement>('*')];
    const control = elements.find(isControl);
    this.awaitElements(control ? elements.slice(0, elements.indexOf(control)) : elements);
    // The element renders its own button, or takes it away.
    if (this.options.own && control !== this.slotted) host.requestUpdate();
    this.slotted = control;

    const target = control ?? this.options.own?.() ?? host;
    if (this.current && this.current !== target) {
      this.applied.forEach((name) => mirrorAttribute(this.current!, name, null));
    }
    this.current = target;

    const { fillsRow } = target.constructor as { fillsRow?: boolean };
    mirrorAttribute(host, 'data-fill', fillsRow ? '' : null);

    const isButton = target === host;
    const disabled = isButton && host.hasAttribute('disabled');
    mirrorAttribute(host, 'role', isButton ? 'button' : null);
    mirrorAttribute(host, 'tabindex', isButton && !disabled ? '0' : null);
    mirrorAttribute(host, 'aria-disabled', disabled ? 'true' : null);

    const aria = this.options.aria?.() ?? {};
    this.applied = Object.keys(aria);
    for (const [name, value] of Object.entries(aria)) mirrorAttribute(target, name, value);
  }

  /** A custom element that has not rendered yet may turn out to be the control. */
  private awaitElements(elements: Element[]): void {
    for (const element of elements) {
      if (!element.localName.includes('-') || this.awaited.has(element)) continue;
      this.awaited.add(element);
      void customElements.whenDefined(element.localName).then(async () => {
        await (element as { updateComplete?: Promise<unknown> }).updateComplete;
        this.host.requestUpdate();
      });
    }
  }

  /**
   * Moves the press behind the listeners the page added to this element, so that
   * `preventDefault()` in one of them stops it.
   */
  private pressLast = (): void => {
    this.host.removeEventListener('click', this.onClick);
    this.host.addEventListener('click', this.onClick);
  };

  private onClick = (event: Event): void => {
    if (event.defaultPrevented || this.disabled) return;
    this.options.press(event);
  };

  private isOwnKey(event: KeyboardEvent): boolean {
    return this.control === this.host && !this.disabled && flatContains(this.host, event.composedPath()[0] as Node);
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (!this.isOwnKey(event) || event.defaultPrevented) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    // Space would scroll the page. It presses on release, as on a native button.
    event.preventDefault();
    if (event.key === 'Enter') this.host.click();
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (!this.isOwnKey(event) || event.key !== ' ') return;
    event.preventDefault();
    this.host.click();
  };
}
