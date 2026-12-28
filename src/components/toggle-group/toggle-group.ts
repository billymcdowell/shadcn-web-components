import { css, html, LitElement, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { isRtl } from '../_internal/direction.js';
import { closestOfType, flatDescendants } from '../_internal/focus.js';
import { inlineStyle } from '../_internal/inline-style.js';
import { mirrorAttribute, NamingController } from '../_internal/naming.js';
import { Toggle, type ToggleParent, type ToggleSize, type ToggleVariant } from '../toggle/toggle.js';

export type ToggleGroupType = 'single' | 'multiple';
export type ToggleGroupOrientation = 'horizontal' | 'vertical';

export interface ToggleGroupValueDetail {
  /** The values, separated by commas. */
  value: string;
  values: string[];
}

const split = (value: string): string[] => value.split(',').filter(Boolean);

/**
 * One item of a `shadcn-toggle-group`: a toggle whose `value` stands for it in
 * the group. The group gives it its variant, size and place.
 *
 * @element shadcn-toggle-group-item
 *
 * @slot - Content. Mark an icon beside text with `data-icon="inline-start"` or `"inline-end"`.
 *
 * @fires {CustomEvent<PressedChangeDetail>} toggle-pressed-change - Before a
 * press by the user. Cancelable.
 * @fires {CustomEvent<ToggleChangeDetail>} toggle-change - Deprecated: use
 * `toggle-group-value-change` on the group.
 *
 * @csspart toggle - The native button.
 */
@customElement('shadcn-toggle-group-item')
export class ToggleGroupItem extends Toggle {}

/**
 * A row or column of toggles of which one or several can be pressed. It is one
 * Tab stop, and the arrow keys, Home and End move within it, following the text
 * direction. Name it with `aria-label` or `aria-labelledby`.
 *
 * Give each item a `value`. Setting `value` from a script fires nothing; a
 * user's press fires `toggle-group-value-change` first, and `preventDefault()`
 * keeps the selection.
 *
 * @element shadcn-toggle-group
 *
 * @slot - `shadcn-toggle-group-item` elements.
 *
 * @fires {CustomEvent<ToggleGroupValueDetail>} toggle-group-value-change -
 * Before a press by the user changes the value. Cancelable.
 * @fires {CustomEvent<ToggleGroupValueDetail>} toggle-group-change - Deprecated:
 * use `toggle-group-value-change`. After the change.
 *
 * @csspart toggle-group - The element with the `group` role that lays out the items.
 */
@customElement('shadcn-toggle-group')
export class ToggleGroup extends LitElement implements ToggleParent {
  static styles = css`
    :host {
      display: inline-flex;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    .group {
      display: flex;
      align-items: center;
    }

    .vertical {
      flex-direction: column;
      align-items: stretch;
    }
  `;

  private _value = '';
  private _hasValue = false;
  private _focused?: Element;
  private _observer?: MutationObserver;

  /** Whether one item can be pressed, or several */
  @property({ type: String }) type: ToggleGroupType = 'single';

  /** The pressed values, separated by commas */
  @property({ type: String })
  get value(): string {
    return this._hasValue ? this._value : this.marked.join(',');
  }

  set value(value: string | readonly string[]) {
    this._value = Array.isArray(value) ? value.join(',') : String(value ?? '');
    this._hasValue = true;
    this.requestUpdate('value');
    this.showItems();
  }

  /** The pressed values as a list */
  get values(): string[] {
    return split(this.value);
  }

  set values(values: readonly string[]) {
    this.value = values;
  }

  /** Which way the items run, and which arrow keys move between them */
  @property({ type: String, reflect: true }) orientation: ToggleGroupOrientation = 'horizontal';

  /** The gap between items in steps of 0.25rem. `0` joins them into one control. */
  @property({ type: Number }) spacing = 2;

  /** Visual style of every item. Without it each item keeps its own. */
  @property({ type: String, reflect: true }) variant?: ToggleVariant;

  /** Size of every item. Without it each item keeps its own. */
  @property({ type: String, reflect: true }) size?: ToggleSize;

  /** Disables every item */
  @property({ type: Boolean, reflect: true }) disabled = false;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('.group') });
    this.addEventListener('keydown', this.handleKeydown);
    this.addEventListener('focusin', this.handleFocusin);
  }

  private get items(): Toggle[] {
    return flatDescendants(this).filter(
      (element): element is Toggle => element instanceof Toggle && closestOfType(element, ToggleGroup) === this,
    );
  }

  /** The values of items that were marked `pressed` before the group had one. */
  private get marked(): string[] {
    const values = this.items.filter((item) => item.pressed && item.value).map((item) => item.value);
    return this.type === 'multiple' ? values : values.slice(0, 1);
  }

  private next(value: string, pressed: boolean): string[] {
    const others = this.values.filter((each) => each !== value);
    if (this.type === 'multiple') return pressed ? [...others, value] : others;
    return pressed ? [value] : others;
  }

  press(item: Toggle, pressed: boolean): boolean {
    // An item without a value cannot be part of the group's, so it stands alone.
    if (!item.value) {
      item.showPressed(pressed);
      return true;
    }
    const values = this.next(item.value, pressed);
    const detail: ToggleGroupValueDetail = { value: values.join(','), values };
    const allowed = this.dispatchEvent(
      new CustomEvent('toggle-group-value-change', { bubbles: true, composed: true, cancelable: true, detail }),
    );
    if (allowed) this.value = values;
    return allowed;
  }

  set(item: Toggle, pressed: boolean): void {
    if (item.value) this.value = this.next(item.value, pressed);
    else item.showPressed(pressed);
  }

  pressedByUser(): void {
    const detail: ToggleGroupValueDetail = { value: this.value, values: this.values };
    this.dispatchEvent(new CustomEvent('toggle-group-change', { bubbles: true, composed: true, detail }));
  }

  private showItems(): void {
    const items = this.items;
    const values = this.values;
    const enabled = items.filter((item) => !this.disabled && !item.inactive);
    const tabStop = enabled.find((item) => item === this._focused) ?? enabled.find((item) => item.pressed) ?? enabled[0];
    const shown = items.filter((item) => !item.hidden);
    const [before, after] = this.orientation === 'vertical' ? ['top', 'bottom'] : ['start', 'end'];

    for (const item of items) {
      if (item.value) item.showPressed(values.includes(item.value));
      item.setParent(this, item === tabStop);
      const index = shown.indexOf(item);
      const sides = [index > 0 ? before : '', index < shown.length - 1 ? after : ''].join(' ').trim();
      mirrorAttribute(item, 'data-join', this.spacing === 0 && index >= 0 && sides ? sides : null);
    }
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._observer = new MutationObserver(() => this.requestUpdate());
    this._observer.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'hidden'],
    });
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this._observer?.disconnect();
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.showItems();
  }

  override render() {
    return html`<div
      part="toggle-group"
      class="group ${this.orientation}"
      role="group"
      style=${inlineStyle({ gap: `calc(${Math.max(0, this.spacing)} * var(--spacing-1))` })}
    >
      <slot @slotchange=${() => this.requestUpdate()}></slot>
    </div>`;
  }

  private handleFocusin = (event: FocusEvent): void => {
    const path = event.composedPath();
    const item = this.items.find((each) => path.includes(each));
    if (!item || item === this._focused) return;
    this._focused = item;
    this.showItems();
  };

  private handleKeydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const path = event.composedPath();
    const enabled = this.items.filter((item) => !item.inactive);
    const from = enabled.findIndex((item) => path.includes(item));
    if (from < 0) return;

    let [forward, back] = ['ArrowRight', 'ArrowLeft'];
    if (this.orientation === 'vertical') [forward, back] = ['ArrowDown', 'ArrowUp'];
    else if (isRtl(this)) [forward, back] = [back, forward];

    let to: number;
    if (event.key === forward) to = (from + 1) % enabled.length;
    else if (event.key === back) to = (from - 1 + enabled.length) % enabled.length;
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = enabled.length - 1;
    else return;
    event.preventDefault();
    enabled[to].focus();
  };
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-toggle-group': ToggleGroup;
    'shadcn-toggle-group-item': ToggleGroupItem;
  }
}
