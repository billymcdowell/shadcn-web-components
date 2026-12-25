import { css, html, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { ChoiceLabel, choiceBoxStyles, choiceStyles, submitOnEnter } from '../_internal/choice.js';
import { isRtl } from '../_internal/direction.js';
import { closestOfType, flatDescendants } from '../_internal/focus.js';
import { FormControl, type FormValue, type Validity } from '../_internal/form-control.js';
import { FormElement } from '../_internal/form-element.js';

export type RadioGroupOrientation = 'vertical' | 'horizontal';

export interface RadioChangeDetail {
  value: string;
  checked: true;
}

export interface RadioGroupChangeDetail {
  value: string;
}

let requiredRadio: HTMLInputElement | undefined;

/** The browser's own words for a required radio that nothing was chosen for. */
function missingMessage(): string {
  requiredRadio ??= Object.assign(document.createElement('input'), { type: 'radio', name: 'r', required: true });
  return requiredRadio.validationMessage;
}

/**
 * One choice of a `shadcn-radio-group`, around a native radio button. Name it
 * with the text inside it, a `<label>`, a `shadcn-label`, `aria-label` or
 * `aria-labelledby`. The group holds the value and takes part in the form.
 *
 * @element shadcn-radio
 *
 * @slot - Label text. A click on it selects the radio.
 *
 * @fires {CustomEvent<RadioChangeDetail>} radio-change - Deprecated: use the group's `change`.
 *
 * @csspart radio - The native radio button, drawn as the circle.
 * @csspart indicator - The dot over the circle.
 * @csspart label - What holds the slotted text.
 *
 * @cssprop --checkbox-bg - Background color of the unchecked circle
 * @cssprop --checkbox-border - Border color of the unchecked circle
 */
@customElement('shadcn-radio')
export class Radio extends FormElement {
  static styles = [
    choiceStyles,
    choiceBoxStyles,
    css`
      .box,
      input {
        border-radius: var(--radius-full);
      }

      input {
        aspect-ratio: 1;
      }

      .indicator::after {
        content: '';
        width: 0.5rem;
        height: 0.5rem;
        border-radius: var(--radius-full);
        background-color: currentColor;
      }
    `,
  ];

  private _checked = false;
  private _value = 'on';
  private _groupDisabled = false;
  private _invalid = false;
  private _tabStop: boolean | null = null;

  private readonly choice = new ChoiceLabel(this, () => this.control);

  /** Whether it is the selected one. The `checked` attribute makes it the default. */
  @property({ type: Boolean })
  get checked(): boolean {
    return this._checked;
  }

  set checked(checked: boolean) {
    const group = this.group;
    if (group) group.setChecked(this, Boolean(checked));
    else this.showChecked(Boolean(checked));
  }

  /** The group's value while this radio is selected. */
  @property({ type: String })
  get value(): string {
    return this._value;
  }

  set value(value: string) {
    const old = this._value;
    this._value = value ?? 'on';
    this.requestUpdate('value', old);
    this.group?.requestUpdate();
  }

  /**
   * Makes the group required.
   *
   * @deprecated Set `required` on the group.
   */
  @property({ type: Boolean }) required = false;

  protected get control(): HTMLInputElement | null {
    return this.renderRoot?.querySelector('input') ?? null;
  }

  protected override get isDisabled(): boolean {
    return super.isDisabled || this._groupDisabled;
  }

  private get group(): RadioGroup | undefined {
    return closestOfType(this, RadioGroup);
  }

  /** Whether the group has it disabled, or it is disabled itself. */
  get inactive(): boolean {
    return this.isDisabled;
  }

  /** Called by the group to draw the selection. */
  showChecked(checked: boolean): void {
    this._checked = checked;
    if (this.control) this.control.checked = checked;
    this.toggleAttribute('data-checked', checked);
  }

  /** Called by the group. `tabStop` is whether Tab reaches this one. */
  showGroupState(disabled: boolean, invalid: boolean, tabStop: boolean | null): void {
    this._groupDisabled = disabled;
    this._invalid = invalid;
    this._tabStop = tabStop;
    this.requestUpdate();
  }

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    // The attribute is the default, so the group decides what it means now.
    if (name === 'checked') {
      const group = this.group;
      if (group) group.requestUpdate();
      else this.showChecked(value !== null);
      return;
    }
    super.attributeChangedCallback(name, old, value);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.group?.requestUpdate();
  }

  // The group points the form's validation message at the native radio.
  protected override firstUpdated(): void {
    this.group?.requestUpdate();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.control!.checked = this._checked;
  }

  override render() {
    return this.choice.render(
      html`<input
          part="radio"
          type="radio"
          tabindex=${this._tabStop === null ? nothing : this._tabStop ? '0' : '-1'}
          ?disabled=${this.isDisabled}
          aria-invalid=${this._invalid ? 'true' : nothing}
          @input=${this.handleInput}
          @change=${this.stop}
        />
        <span part="indicator" class="indicator" aria-hidden="true"></span>`,
    );
  }

  // The group speaks for the radios, so the native events end here.
  private stop(event: Event): void {
    event.stopPropagation();
  }

  private handleInput(event: Event): void {
    event.stopPropagation();
    this.showChecked(true);
    const detail: RadioChangeDetail = { value: this.value, checked: true };
    this.dispatchEvent(new CustomEvent('radio-change', { bubbles: true, composed: true, detail }));
    this.group?.select(this);
  }
}

/**
 * A set of radios of which one can be chosen. It takes part in forms: the
 * chosen value is submitted under `name`, `required` blocks the form while
 * nothing is chosen, and a reset returns to the `value` attribute or, without
 * one, to the radio that has `checked`.
 *
 * Name the group with `aria-label`, `aria-labelledby`, a `<label>`, a
 * `shadcn-label` or the `<legend>` of the fieldset around it.
 *
 * It is one Tab stop. The arrow keys select the next or previous radio,
 * following the text direction, and skip disabled ones.
 *
 * @element shadcn-radio-group
 *
 * @slot - `shadcn-radio` elements, on their own or inside your own layout.
 *
 * @fires input - The native event, when the user chooses.
 * @fires change - The native event, after `input`.
 * @fires {CustomEvent<RadioGroupChangeDetail>} radio-group-change - Deprecated: use `change`.
 *
 * @csspart radio-group - The element with the `radiogroup` role that lays out the radios.
 */
@customElement('shadcn-radio-group')
export class RadioGroup extends FormControl {
  static styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .group {
      display: grid;
      justify-items: start;
      gap: var(--spacing-2);
    }

    .group[aria-orientation='horizontal'] {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--spacing-4);
    }
  `;

  private _value = '';
  private _hasValue = false;
  private _observer?: MutationObserver;

  /**
   * The chosen value, or an empty string. The `value` attribute is what a form
   * reset goes back to.
   */
  @property({ type: String })
  get value(): string {
    if (this._hasValue) return this._value;
    // As with native radios, the last one marked `checked` wins.
    return this.radios.filter((radio) => radio.hasAttribute('checked')).pop()?.value ?? '';
  }

  set value(value: string) {
    this._value = value ?? '';
    this._hasValue = true;
    this.requestUpdate('value');
    this.syncForm();
    this.showRadios();
  }

  /** How the radios are laid out */
  @property({ type: String, reflect: true }) orientation: RadioGroupOrientation = 'vertical';

  /** The radios of this group, not of a group nested in it. */
  private get radios(): Radio[] {
    return flatDescendants(this).filter(
      (element): element is Radio => element instanceof Radio && closestOfType(element, RadioGroup) === this,
    );
  }

  private get chosen(): Radio | undefined {
    const { value } = this;
    return value ? this.radios.find((radio) => radio.value === value) : undefined;
  }

  /** The radio Tab reaches: the chosen one, or else the first. */
  private get tabStop(): Radio | undefined {
    const enabled = this.radios.filter((radio) => !radio.inactive);
    const chosen = this.chosen;
    return chosen && enabled.includes(chosen) ? chosen : enabled[0];
  }

  protected get control(): HTMLElement | null {
    return this.renderRoot?.querySelector('.group') ?? null;
  }

  // The group itself takes no focus, so an invalid one sends the user to a radio.
  // To the native one inside: WebKit mishandles a custom element as the anchor.
  protected override get validityAnchor(): HTMLElement | null {
    return this.tabStop?.shadowRoot?.querySelector('input') ?? this.control;
  }

  protected override fallbackLabels(): Element[] {
    const legend = this.closest('fieldset')?.querySelector(':scope > legend');
    return legend ? [legend] : [];
  }

  /** Called by a radio the user chose. */
  select(radio: Radio): void {
    if (this.isDisabled || (this._hasValue && this._value === radio.value)) return;
    this.value = radio.value;
    this.commitUserChange();
  }

  /** Called by a radio whose `checked` a script set. */
  setChecked(radio: Radio, checked: boolean): void {
    if (checked) this.value = radio.value;
    else if (this.value === radio.value) this.value = '';
  }

  protected formValue(): FormValue {
    const chosen = this.chosen;
    return chosen && !chosen.disabled ? chosen.value : null;
  }

  protected override formState(): FormValue {
    return this.value;
  }

  protected override validate(): Validity {
    const required = this.required || this.radios.some((radio) => radio.required);
    const missing = required && !this.chosen;
    return { flags: missing ? { valueMissing: true } : {}, message: missing ? missingMessage() : '' };
  }

  protected writeControl(): void {}

  protected readControl(): void {}

  protected resetValue(): void {
    const attribute = this.getAttribute('value');
    this._hasValue = attribute !== null;
    this._value = attribute ?? '';
    this.requestUpdate('value');
    this.showRadios();
  }

  protected restoreValue(state: FormValue): void {
    if (typeof state === 'string') this.value = state;
  }

  protected override userChange(): void {
    const detail: RadioGroupChangeDetail = { value: this.value };
    this.dispatchEvent(new CustomEvent('radio-group-change', { bubbles: true, composed: true, detail }));
  }

  override focus(options?: FocusOptions): void {
    this.tabStop?.focus(options);
  }

  override blur(): void {
    for (const radio of this.radios) radio.blur();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._observer = new MutationObserver(() => this.requestUpdate());
    this._observer.observe(this, { childList: true, subtree: true });
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this._observer?.disconnect();
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.showRadios();
  }

  private showRadios(): void {
    const chosen = this.chosen;
    const tabStop = this.tabStop;
    const invalid = this.hasAttribute('data-invalid');
    for (const radio of this.radios) {
      radio.showChecked(radio === chosen);
      radio.showGroupState(this.isDisabled, invalid, radio === tabStop);
    }
  }

  override render() {
    return html`<div
      part="radio-group"
      class="group"
      role="radiogroup"
      aria-orientation=${this.orientation === 'horizontal' ? 'horizontal' : 'vertical'}
      aria-required=${this.required ? 'true' : nothing}
      @keydown=${this.handleKeydown}
      @click=${this.handleClick}
    >
      <slot @slotchange=${() => this.requestUpdate()}></slot>
    </div>`;
  }

  // A click that a label of the group, or a script, sends to the group itself.
  private handleClick(event: MouseEvent): void {
    if (event.target === this.control && !event.isTrusted) this.focus();
  }

  private handleKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const path = event.composedPath();
    const radios = this.radios;
    const from = radios.find((radio) => path.includes(radio));
    // Keys on a link in a radio's text are the link's.
    if (!from || path[0] !== from.shadowRoot?.querySelector('input')) return;
    if (event.key === 'Enter') return submitOnEnter(event, this.form);

    const forward = isRtl(this) ? 'ArrowLeft' : 'ArrowRight';
    const back = forward === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
    let step = 0;
    if (event.key === 'ArrowDown' || event.key === forward) step = 1;
    else if (event.key === 'ArrowUp' || event.key === back) step = -1;
    else return;
    event.preventDefault();

    const enabled = radios.filter((radio) => !radio.inactive);
    const next = enabled[(enabled.indexOf(from) + step + enabled.length) % enabled.length];
    next?.focus();
    next?.click();
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-radio': Radio;
    'shadcn-radio-group': RadioGroup;
  }
}
