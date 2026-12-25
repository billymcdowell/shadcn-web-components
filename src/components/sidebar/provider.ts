import { ContextProvider } from '@lit/context';
import { css, html, LitElement, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { offByDefault, onByDefault } from '../_internal/boolean-converter.js';
import { closestOfType } from '../_internal/focus.js';
import { providerContext } from './context.js';
import type { Sidebar } from './sidebar.js';

export type SidebarOpenChangeReason = 'trigger-press' | 'keyboard-shortcut' | 'escape-key' | 'outside-press';

export interface SidebarOpenChangeDetail {
  /** What it is about to be. */
  open: boolean;
  /** Whether this is the sheet of a narrow screen. */
  mobile: boolean;
  reason: SidebarOpenChangeReason;
}

/** A control that toggles the sidebar, and that focus can go back to. */
export interface SidebarTriggerElement extends HTMLElement {
  readonly control: HTMLElement;
}

/** How long the cookie of `remember` lasts, as upstream has it: a week. */
const rememberSeconds = 60 * 60 * 24 * 7;

const providers = new Set<SidebarProvider>();

/** Whether a key press there belongs to the text in it. On a Mac, Ctrl+B moves the caret. */
function isTextEntry(element: Element): boolean {
  if ((element as HTMLElement).isContentEditable) return true;
  if (element.matches('textarea, select, [role="textbox"], [role="searchbox"]')) return true;
  const notText = ['button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit'];
  return element instanceof HTMLInputElement && !notText.includes(element.type);
}

/** The one provider a press is for: the innermost around it, else the first on the page. */
function shortcutOwner(key: string, path: EventTarget[]): SidebarProvider | undefined {
  const takes = (provider: SidebarProvider) =>
    provider.shortcut !== 'false' && provider.shortcut.toLowerCase() === key && provider.checkVisibility();
  const around = path.find((node): node is SidebarProvider => node instanceof SidebarProvider && takes(node));
  if (around) return around;
  return [...providers]
    .filter(takes)
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0];
}

/**
 * Holds whether the sidebars in it are open, and lays them out beside the rest
 * of the page. It is at least as tall as the window.
 *
 * On a screen narrower than `mobile-breakpoint` a sidebar is a sheet, with its
 * own open state, `openMobile`.
 *
 * Ctrl+B, or Cmd+B, toggles. A press in a text field or an editor is left alone.
 * With several providers on a page, the one around focus gets it, else the
 * first.
 *
 * Setting `open` or `openMobile` from a script fires nothing. A user action fires
 * `sidebar-open-change` first, on this element; `preventDefault()` keeps it as
 * it is. The event bubbles, so check `event.target` when providers are nested.
 *
 * The element has `data-state`, `expanded` or `collapsed`, and `data-mobile` on
 * a narrow screen.
 *
 * @element shadcn-sidebar-provider
 *
 * @slot - `shadcn-sidebar` and `shadcn-sidebar-inset`, or your own layout.
 *
 * @fires {CustomEvent<SidebarOpenChangeDetail>} sidebar-open-change - Before a
 * user opens or closes a sidebar. Cancelable. Detail `{ open, mobile, reason }`,
 * where `reason` is `trigger-press`, `keyboard-shortcut`, `escape-key` or
 * `outside-press`.
 *
 * @cssprop --sidebar-width - Width of an open sidebar. 16rem.
 * @cssprop --sidebar-width-icon - Width of the rail of icons. 3rem.
 * @cssprop --sidebar-width-mobile - Width of the sheet on a narrow screen. 18rem.
 */
@customElement('shadcn-sidebar-provider')
export class SidebarProvider extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      width: 100%;
      min-height: 100svh;
    }

    :host([hidden]) {
      display: none;
    }

    /* One inside another fills the room it is given. */
    :host([data-nested]) {
      flex: 1;
      min-width: 0;
      min-height: 0;
    }

    :host([contained]) {
      position: relative;
      height: 100%;
      min-height: 0;
      overflow: clip;
    }

    :host([data-inset]) {
      background: var(--sidebar);
    }
  `;

  private _open = true;
  private _remember = '';
  private connected = false;
  private media?: MediaQueryList;

  /** Whether the sidebar is open on a wide screen. Start it closed with `open="false"`. */
  @property({ converter: onByDefault })
  get open(): boolean {
    return this._open;
  }

  set open(value: boolean) {
    this._open = Boolean(value);
  }

  /** Whether the sheet of a narrow screen is open. */
  @property({ attribute: 'open-mobile', converter: offByDefault }) openMobile = false;

  /** Below this width of the window, in pixels, a sidebar is a sheet. 0 turns that off. */
  @property({ type: Number, attribute: 'mobile-breakpoint' }) mobileBreakpoint = 768;

  /** The letter that toggles with Ctrl or Cmd. Empty, or `false`, for none. */
  @property({ type: String }) shortcut = 'b';

  /**
   * Keeps what the user chose in a cookie of this name, for a week. A server can
   * read it and render `open="false"`. It wins over the `open` attribute.
   */
  @property({ type: String })
  get remember(): string {
    return this._remember;
  }

  set remember(value: string) {
    this._remember = value ?? '';
    if (this.connected) this.restore();
  }

  /**
   * Keeps its sidebars inside itself and not the window, for a preview or a
   * panel. Give the element around it a height.
   */
  @property({ type: Boolean, reflect: true }) contained = false;

  @state() private _mobile = false;

  /** Whether the screen is narrow, so that a sidebar is a sheet. */
  get mobile(): boolean {
    return this._mobile;
  }

  /** @internal The sidebars in it, for the inset to make room for. */
  readonly sidebars = new Set<Sidebar>();

  /** @internal */
  readonly triggers = new Set<SidebarTriggerElement>();

  /** @internal The trigger last pressed, which focus goes back to first. */
  lastTrigger?: SidebarTriggerElement;

  private readonly context = new ContextProvider(this, { context: providerContext, initialValue: { provider: this } });

  /** Opens or closes what is on screen, as a script: no event fires. */
  toggle(): void {
    if (this.mobile) this.openMobile = !this.openMobile;
    else this.open = !this.open;
  }

  /** Whether what is on screen is open. */
  private get shown(): boolean {
    return this.mobile ? this.openMobile : this.open;
  }

  /** @internal Makes a change a user asked for. Returns whether it happened. */
  requestOpenChange(open: boolean, reason: SidebarOpenChangeReason): boolean {
    const { mobile } = this;
    if (open === this.shown) return false;
    const event = new CustomEvent<SidebarOpenChangeDetail>('sidebar-open-change', {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: { open, mobile, reason },
    });
    if (!this.dispatchEvent(event)) return false;
    if (mobile) {
      this.openMobile = open;
    } else {
      this.open = open;
      this.store();
    }
    return true;
  }

  /** @internal */
  requestToggle(reason: SidebarOpenChangeReason): boolean {
    return this.requestOpenChange(!this.shown, reason);
  }

  /** @internal A sidebar came, went or changed its shape. */
  sidebarsChanged(): void {
    this.requestUpdate();
  }

  private restore(): void {
    if (!this.remember) return;
    const prefix = `${encodeURIComponent(this.remember)}=`;
    const found = document.cookie.split('; ').find((each) => each.startsWith(prefix));
    const value = found?.slice(prefix.length);
    if (value === 'true' || value === 'false') this.open = value === 'true';
  }

  private store(): void {
    if (!this.remember) return;
    const name = encodeURIComponent(this.remember);
    document.cookie = `${name}=${this.open}; path=/; max-age=${rememberSeconds}; SameSite=Lax`;
  }

  private watchScreen(): void {
    this.media?.removeEventListener('change', this.onScreenChange);
    const width = this.mobileBreakpoint;
    this.media = width > 0 ? window.matchMedia(`not all and (min-width: ${width}px)`) : undefined;
    this.media?.addEventListener('change', this.onScreenChange);
    this._mobile = this.media?.matches ?? false;
  }

  private onScreenChange = (): void => {
    const mobile = this.media?.matches ?? false;
    if (mobile === this._mobile) return;
    this._mobile = mobile;
    // A sheet that was left open would pop up on the way back.
    this.openMobile = false;
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.repeat || event.isComposing) return;
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    const path = event.composedPath();
    if (path[0] instanceof Element && isTextEntry(path[0])) return;
    if (shortcutOwner(event.key.toLowerCase(), path) !== this) return;
    event.preventDefault();
    this.requestToggle('keyboard-shortcut');
  };

  override connectedCallback(): void {
    super.connectedCallback();
    const outer = closestOfType(this, SidebarProvider);
    this.toggleAttribute('data-nested', outer !== undefined);
    providers.add(this);
    window.addEventListener('keydown', this.onKeyDown);
    // Both before the first render, so that nothing shows open and then closes.
    if (!this.connected) this.restore();
    this.connected = true;
    this.watchScreen();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    providers.delete(this);
    window.removeEventListener('keydown', this.onKeyDown);
    this.media?.removeEventListener('change', this.onScreenChange);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (changed.has('mobileBreakpoint') && this.hasUpdated) this.watchScreen();
    this.context.setValue({ provider: this });
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.state = this.open ? 'expanded' : 'collapsed';
    this.toggleAttribute('data-mobile', this.mobile);
    const inset = [...this.sidebars].some((sidebar) => sidebar.variant === 'inset');
    this.toggleAttribute('data-inset', inset);
  }

  override render() {
    return html`<slot></slot>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-sidebar-provider': SidebarProvider;
  }
}
