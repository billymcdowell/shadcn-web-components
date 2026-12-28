/**
 * What Checkbox, Switch and Radio share: a native control in a box with a
 * larger hit area, the element's own text as its label, and for the first two
 * a checked state that behaves like a native checkbox's.
 */
import { css, html, type PropertyValues, type ReactiveController, type ReactiveControllerHost, type TemplateResult } from 'lit';
import { property } from 'lit/decorators.js';
import { FormControl, type FormValue } from './form-control.js';
import { submitImplicitly } from './implicit-submission.js';
import { focusStyle, invalidStyle, printedStyle } from './state-styles.js';

/** What in the text keeps its own click, as it does inside a native label. */
const interactive =
  'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [contenteditable]:not([contenteditable="false"])';

export const choiceStyles = css`
  :host {
    display: inline-flex;
    vertical-align: middle;
  }

  :host([hidden]) {
    display: none;
  }

  .root {
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-2);
    margin: 0;
    font-family: var(--font-sans);
    font-size: var(--font-size-sm);
    font-weight: var(--font-medium);
    line-height: 1;
    -webkit-user-select: none;
    user-select: none;
  }

  .text[hidden] {
    display: none;
  }

  .box {
    position: relative;
    display: inline-flex;
    flex: none;
    ${printedStyle}
  }

  /* The hit area. It reaches no further than the usual gap between two things. */
  .box::after {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--spacing-2));
  }

  /* Above every hit area, so a neighbour's never covers this control. */
  input {
    position: relative;
    z-index: 1;
    box-sizing: border-box;
    flex: none;
    margin: 0;
    padding: 0;
    appearance: none;
    outline: none;
    transition:
      background-color var(--transition-fast),
      border-color var(--transition-fast),
      box-shadow var(--transition-fast);
  }

  input:disabled,
  input:disabled ~ * {
    cursor: not-allowed;
    opacity: 0.5;
  }

  .root:has(input:disabled) {
    cursor: not-allowed;
  }

  .root:has(input:disabled) .text {
    opacity: 0.5;
  }
`;

/** The box of a checkbox or a radio, checked, focused and invalid. */
export const choiceBoxStyles = css`
  input {
    width: 1rem;
    height: 1rem;
    border: 1px solid var(--checkbox-border, var(--input));
    background-color: var(--checkbox-bg, light-dark(transparent, color-mix(in oklab, var(--input) 30%, transparent)));
  }

  input:checked {
    border-color: var(--primary);
    background-color: var(--primary);
  }

  input:focus-visible {
    ${focusStyle}
  }

  input[aria-invalid='true'] {
    ${invalidStyle}
  }

  input[aria-invalid='true']:checked {
    border-color: var(--primary);
  }

  .indicator {
    position: absolute;
    z-index: 1;
    inset: 0;
    display: grid;
    place-content: center;
    color: var(--primary-foreground);
    pointer-events: none;
    visibility: hidden;
  }

  input:checked ~ .indicator {
    visibility: visible;
  }

  @media (forced-colors: active) {
    input:checked {
      border-color: Highlight;
      background-color: Highlight;
    }

    .indicator {
      forced-color-adjust: none;
      color: HighlightText;
    }
  }
`;

/**
 * Makes the element's own content the label of its control: it is put in a
 * native `<label>` beside the control, which names it, and a click anywhere in
 * the element reaches the control once.
 */
export class ChoiceLabel implements ReactiveController {
  private observer?: MutationObserver;

  constructor(
    private readonly host: ReactiveControllerHost & HTMLElement,
    private readonly control: () => HTMLElement | null,
  ) {
    host.addController(this);
    host.addEventListener('click', this.forward, true);
  }

  hostConnected(): void {
    // A text that arrives later changes what is rendered around the slot.
    this.observer = new MutationObserver(() => this.host.requestUpdate());
    this.observer.observe(this.host, { childList: true, characterData: true, subtree: true });
  }

  hostDisconnected(): void {
    this.observer?.disconnect();
  }

  render(box: TemplateResult): TemplateResult {
    // Without content there is no label part, and no gap for one.
    const empty = ![...(this.host.childNodes ?? [])].some(
      (node) => node.nodeType === Node.ELEMENT_NODE || (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()),
    );
    return html`<label class="root"
      ><span class="box">${box}</span><span class="text" part="label" ?hidden=${empty}><slot></slot></span
    ></label>`;
  }

  private forward = (event: Event): void => {
    const control = this.control();
    const path = event.composedPath();
    // A click on the host itself is a label's or a script's, which `FormElement` handles.
    if (!control || event.defaultPrevented || path[0] === control || path[0] === this.host) return;
    const inside = path.slice(0, path.indexOf(this.host));
    if (inside.some((node) => node instanceof Element && node.matches(interactive))) return;
    // Listeners see the control's click only, not this one as well.
    event.preventDefault();
    event.stopImmediatePropagation();
    control.focus();
    control.click();
  };
}

/** Enter on a checkbox or radio presses the form's submit button, as on a native one. */
export function submitOnEnter(event: KeyboardEvent, form: HTMLFormElement | null): void {
  if (event.key !== 'Enter' || event.isComposing || !form) return;
  // Once the event is over: any listener on the way out may still cancel it.
  setTimeout(() => {
    if (!event.defaultPrevented) submitImplicitly(form, { buttonOnly: true });
  });
}

/**
 * A form control that is on or off, around a native checkbox. `checked` behaves
 * as on a native one: the attribute is the state until the user or a script
 * changes it, and what a form reset goes back to.
 */
export abstract class CheckedControl extends FormControl {
  private _checked = false;
  private _changed = false;
  private _value = 'on';

  protected readonly choice = new ChoiceLabel(this, () => this.control);

  /** Whether it is checked. The `checked` attribute is the state a form reset goes back to. */
  @property({ type: Boolean })
  get checked(): boolean {
    // The native control is already right while its click is being handled.
    return this.control?.checked ?? this._checked;
  }

  set checked(checked: boolean) {
    this._changed = true;
    this._setChecked(Boolean(checked));
  }

  /** Submitted under `name` while checked. */
  @property({ type: String })
  get value(): string {
    return this._value;
  }

  set value(value: string) {
    this._value = value ?? 'on';
    this.syncForm();
  }

  protected get control(): HTMLInputElement | null {
    return this.renderRoot?.querySelector('input') ?? null;
  }

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    // Handled here: passing it on would make the attribute act as a property write.
    if (name === 'checked') {
      if (!this._changed) this._setChecked(value !== null);
      return;
    }
    super.attributeChangedCallback(name, old, value);
  }

  private _setChecked(checked: boolean): void {
    const old = this._checked;
    this._checked = checked;
    this.requestUpdate('checked', old);
    this.syncForm();
  }

  protected formValue(): FormValue {
    return this._checked ? this._value : null;
  }

  protected override formState(): FormValue {
    return this._checked ? 'checked' : 'unchecked';
  }

  protected writeControl(): void {
    this.control!.checked = this._checked;
  }

  protected readControl(): void {
    const old = this._checked;
    this._checked = this.control!.checked;
    this._changed = true;
    this.requestUpdate('checked', old);
  }

  protected resetValue(): void {
    this._changed = false;
    this._setChecked(this.hasAttribute('checked'));
  }

  protected restoreValue(state: FormValue): void {
    this.checked = state === 'checked';
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.toggleAttribute('data-checked', this._checked);
  }

  protected handleKeydown(event: KeyboardEvent): void {
    submitOnEnter(event, this.form);
  }

  override render(): TemplateResult {
    return this.choice.render(this.renderControl());
  }

  /** The native checkbox and what is drawn over it. */
  protected abstract renderControl(): TemplateResult;
}
