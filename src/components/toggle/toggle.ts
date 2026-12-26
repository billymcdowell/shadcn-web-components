import { css, html, nothing } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { FormElement } from '../_internal/form-element.js';
import { chosenStyle, focusStyle, invalidStyle, printedStyle } from '../_internal/state-styles.js';

export type ToggleVariant = 'default' | 'outline';
export type ToggleSize = 'default' | 'sm' | 'lg';

export interface PressedChangeDetail {
  pressed: boolean;
}

export interface ToggleChangeDetail {
  pressed: boolean;
  value: string;
}

/** What a toggle asks of a group it is in. */
export interface ToggleParent {
  readonly disabled: boolean;
  readonly variant?: ToggleVariant;
  readonly size?: ToggleSize;
  /** The user wants `toggle` pressed or not. Returns `false` if that is refused. */
  press(toggle: Toggle, pressed: boolean): boolean;
  /** A script set `pressed` on `toggle`. */
  set(toggle: Toggle, pressed: boolean): void;
  /** The user's press has been applied. */
  pressedByUser(): void;
  /** Something about an item changed that the group shows. */
  requestUpdate(): void;
}

/**
 * A button that is pressed or not, such as Bold in a toolbar. Name it with its
 * text, `aria-label`, `aria-labelledby` or a label. It is not part of a form's
 * data; for that use a checkbox or a switch.
 *
 * Setting `pressed` from a script fires nothing. A user's press fires
 * `toggle-pressed-change` first; `preventDefault()` keeps it as it was.
 *
 * @element shadcn-toggle
 *
 * @slot - Content. Mark an icon beside text with `data-icon="inline-start"` or `"inline-end"`.
 *
 * @fires {CustomEvent<PressedChangeDetail>} toggle-pressed-change - Before a
 * press by the user changes `pressed`. Cancelable.
 * @fires {CustomEvent<ToggleChangeDetail>} toggle-change - Deprecated: use
 * `toggle-pressed-change`. After the change.
 *
 * @csspart toggle - The native button.
 *
 * @cssprop --toggle-border-radius - Corner radius override
 */
@customElement('shadcn-toggle')
export class Toggle extends FormElement {
  static styles = css`
    :host {
      display: inline-flex;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    .toggle {
      --_icon-size: 1rem;
      --_icon-padding: var(--spacing-2);
      box-sizing: border-box;
      display: inline-flex;
      flex: 1 0 auto;
      align-items: center;
      justify-content: center;
      gap: var(--spacing-1);
      min-width: var(--spacing-8);
      height: var(--spacing-8);
      margin: 0;
      padding: 0;
      padding-inline: var(--spacing-2-5);
      white-space: nowrap;
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
      line-height: 1.25rem;
      color: var(--foreground);
      background-color: transparent;
      border: 1px solid transparent;
      border-radius: var(--toggle-border-radius, var(--radius-lg));
      outline: none;
      -webkit-user-select: none;
      user-select: none;
      cursor: pointer;
      transition:
        color var(--transition-fast),
        background-color var(--transition-fast),
        border-color var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    .outline {
      border-color: var(--input);
    }

    .toggle[aria-pressed='true'] {
      background-color: var(--muted);
      ${printedStyle}
    }

    @media (hover: hover) {
      .toggle:hover {
        background-color: var(--muted);
      }
    }

    .size-sm {
      --_icon-size: 0.875rem;
      --_icon-padding: var(--spacing-1-5);
      min-width: var(--spacing-7);
      height: var(--spacing-7);
      border-radius: var(--toggle-border-radius, min(var(--radius-md), 12px));
      font-size: 0.8rem;
    }

    .size-lg {
      min-width: var(--spacing-9);
      height: var(--spacing-9);
    }

    .icon-start {
      padding-inline-start: var(--_icon-padding);
    }

    .icon-end {
      padding-inline-end: var(--_icon-padding);
    }

    /* Joined to its neighbours, as in a group with no spacing. */
    :host([data-join]) .toggle {
      padding-inline: var(--spacing-2);
    }

    .toggle:focus-visible {
      ${focusStyle}
    }

    .toggle[aria-invalid]:not([aria-invalid='false']) {
      ${invalidStyle}
    }

    .toggle:disabled {
      pointer-events: none;
      cursor: default;
      opacity: 0.5;
    }

    ::slotted(svg) {
      width: var(--_icon-size);
      height: var(--_icon-size);
      flex-shrink: 0;
      pointer-events: none;
    }

    @media (forced-colors: active) {
      .toggle[aria-pressed='true'] {
        ${chosenStyle}
      }
    }
  `;

  @query('.toggle') private _button!: HTMLButtonElement | null;

  private _pressed = false;
  private _value = '';
  private _parent?: ToggleParent;
  private _tabStop: boolean | null = null;

  @state() private _iconStart = false;
  @state() private _iconEnd = false;

  /** Visual style */
  @property({ type: String, reflect: true }) variant: ToggleVariant = 'default';

  /** Size */
  @property({ type: String, reflect: true }) size: ToggleSize = 'default';

  /** Whether it is pressed */
  @property({ type: Boolean })
  get pressed(): boolean {
    return this._pressed;
  }

  set pressed(pressed: boolean) {
    if (this._parent) this._parent.set(this, Boolean(pressed));
    else this.showPressed(Boolean(pressed));
  }

  /** What stands for it in a toggle group */
  @property({ type: String })
  get value(): string {
    return this._value;
  }

  set value(value: string) {
    const old = this._value;
    this._value = value ?? '';
    this.requestUpdate('value', old);
    this._parent?.requestUpdate();
  }

  protected get control(): HTMLElement | null {
    return this._button;
  }

  protected override get isDisabled(): boolean {
    return super.isDisabled || this._parent?.disabled === true;
  }

  /** Whether it is disabled by itself, a fieldset or its group. */
  get inactive(): boolean {
    return this.isDisabled;
  }

  /** Called by a group that draws the state. */
  showPressed(pressed: boolean): void {
    const old = this._pressed;
    this._pressed = pressed;
    this.requestUpdate('pressed', old);
    this.toggleAttribute('data-pressed', pressed);
  }

  /** Called by a group, or with `undefined` when leaving it. */
  setParent(parent: ToggleParent | undefined, tabStop: boolean | null = null): void {
    this._parent = parent;
    this._tabStop = tabStop;
    this.requestUpdate();
  }

  override render() {
    const variant = this._parent?.variant ?? this.variant;
    const size = this._parent?.size ?? this.size;
    const icons = `${this._iconStart ? ' icon-start' : ''}${this._iconEnd ? ' icon-end' : ''}`;
    return html`<button
      part="toggle"
      class="toggle ${variant} size-${size}${icons}"
      type="button"
      aria-pressed=${this.pressed ? 'true' : 'false'}
      tabindex=${this._tabStop === null ? nothing : this._tabStop ? '0' : '-1'}
      ?disabled=${this.isDisabled}
      @click=${this.handleClick}
    >
      <slot @slotchange=${this.findIcons}></slot>
    </button>`;
  }

  private findIcons(event: Event): void {
    const marked = (event.currentTarget as HTMLSlotElement).assignedElements({ flatten: true }).map((each) => each.getAttribute('data-icon'));
    this._iconStart = marked.includes('inline-start');
    this._iconEnd = marked.includes('inline-end');
  }

  private handleClick(event: MouseEvent): void {
    if (event.defaultPrevented) return;
    const detail: PressedChangeDetail = { pressed: !this.pressed };
    const allowed = this.dispatchEvent(
      new CustomEvent('toggle-pressed-change', { bubbles: true, composed: true, cancelable: true, detail }),
    );
    if (!allowed) return;
    const parent = this._parent;
    if (!parent) this.showPressed(detail.pressed);
    else if (!parent.press(this, detail.pressed)) return;

    const change: ToggleChangeDetail = { pressed: this.pressed, value: this.value };
    this.dispatchEvent(new CustomEvent('toggle-change', { bubbles: true, composed: true, detail: change }));
    parent?.pressedByUser();
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-toggle': Toggle;
  }
}
