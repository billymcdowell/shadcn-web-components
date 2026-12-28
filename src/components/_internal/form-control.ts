import { property } from 'lit/decorators.js';
import { FormElement } from './form-element.js';
import { isSubmitAttempt, watchSubmitAttempts } from './submit-attempt.js';

export type FormValue = string | File | FormData | null;

export interface Validity {
  flags: ValidityStateFlags;
  message: string;
}

/** What a native `input`, `textarea` or `select` offers for validation. */
type Validatable = HTMLElement & Partial<Pick<HTMLInputElement, 'validity' | 'validationMessage' | 'setCustomValidity'>>;

/**
 * A form control with a value, built around a control in its shadow root. On top
 * of `FormElement` it gives the host the form value, validation, reset, restore,
 * native `input` and `change` events and an invalid state.
 *
 * A subclass renders the control and implements:
 *
 * - `control`: that element.
 * - `formValue()`: what the form submits, `null` for nothing.
 * - `writeControl()` and `readControl()`: copy the properties to the control,
 *   and the control's state back after the user changes it.
 * - `resetValue()` and `restoreValue()`: go back to the attributes, or to a
 *   state the browser hands back.
 *
 * A setter for `value` or `checked` ends with `this.syncForm()`.
 *
 * When the control is a native `input`, `textarea` or `select`, validity and
 * messages come from it and `input` and `change` need no wiring. When it is
 * something else, override `validate()` and call `commitUserChange()`.
 *
 * The host has `aria-invalid="true"` and `data-invalid` once the value is invalid
 * and the user has changed it or tried to submit. Checking validity from a script
 * does not show it, unless that happens as the user presses a button or Enter.
 * Style the control with `[aria-invalid='true']`.
 */
export abstract class FormControl extends FormElement {
  private _dirty = false;
  private _touched = false;
  private _checking = false;
  private _customMessage = '';
  private _pageInvalid: string | null = null;
  private _writingInvalid = false;

  /** Whether the form needs a value. */
  @property({ type: Boolean, reflect: true }) required = false;

  /** A string, as on a native control, unless there can be several, as on a slider. */
  abstract value: unknown;

  protected abstract formValue(): FormValue;
  protected abstract writeControl(): void;
  protected abstract readControl(): void;
  protected abstract resetValue(): void;
  protected abstract restoreValue(state: FormValue): void;

  /** What the browser keeps to restore the field. `null` keeps nothing. */
  protected formState(): FormValue {
    return this.formValue();
  }

  /**
   * Where the browser points its message, and what it focuses for it. A group
   * whose control takes no focus returns the element that does.
   */
  protected get validityAnchor(): HTMLElement | null {
    return this.control;
  }

  /** Invalid because the page says so, whatever the value is. */
  protected get forcedInvalid(): boolean {
    return false;
  }

  /** Called after the user's input has reached the properties. */
  protected userInput(): void {}

  /** Called after the user's change has reached the properties. */
  protected userChange(): void {}

  constructor() {
    super();
    this.addEventListener('invalid', this._onInvalid);
  }

  protected override createRenderRoot(): HTMLElement | DocumentFragment {
    const root = super.createRenderRoot();
    root.addEventListener('input', this._onInput);
    root.addEventListener('change', this._onChange);
    root.addEventListener('focusout', this._onFocusOut);
    return root;
  }

  protected override afterRender(): void {
    this.syncForm();
    super.afterRender();
  }

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    if (name === 'aria-invalid' && !this._writingInvalid) this._pageInvalid = value;
    super.attributeChangedCallback(name, old, value);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    watchSubmitAttempts();
    this._setFormValue();
  }

  formResetCallback(): void {
    this._dirty = false;
    this._touched = false;
    this.resetValue();
    this.syncForm();
  }

  formStateRestoreCallback(state: FormValue): void {
    this.restoreValue(state);
    this.syncForm();
  }

  /** The validity of the control, or of the value where there is no native control. */
  protected validate(): Validity {
    const control = this.control as Validatable | null;
    const flags: ValidityStateFlags = {};
    const validity = control?.validity;
    if (validity) {
      for (const key in validity) {
        const flag = key as keyof ValidityStateFlags;
        if (validity[flag]) flags[flag] = true;
      }
      delete (flags as { valid?: boolean }).valid;
    }
    return { flags, message: control?.validationMessage ?? '' };
  }

  /** Gives the form the current value and validity. Call it after a change from code. */
  protected syncForm(): void {
    const control = this.control as Validatable | null;
    if (control) this.writeControl();
    this._setFormValue();
    if (!control) return;
    control.setCustomValidity?.(this._customMessage);
    let { flags, message } = this.validate();
    if (this._customMessage && !control.setCustomValidity) {
      flags = { ...flags, customError: true };
      message = this._customMessage;
    }
    this.elementInternals.setValidity(flags, message, this.validityAnchor ?? control);
    this._showInvalid();
  }

  /**
   * For a control with no native `input` behind it: call after the user changes
   * the properties. It fires `input` and `change`.
   */
  protected commitUserChange(): void {
    this.commitUserInput();
    this.commitUserCommit();
  }

  /** The first half of `commitUserChange()`, for a change still under way, such as a drag. Fires `input`. */
  protected commitUserInput(): void {
    this._dirty = true;
    this.syncForm();
    this.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    this.userInput();
  }

  /** The second half, when the user settles on the value. Fires `change`. */
  protected commitUserCommit(): void {
    this._touched = true;
    this.syncForm();
    this.dispatchEvent(new Event('change', { bubbles: true }));
    this.userChange();
  }

  get validity(): ValidityState {
    this._flush();
    return this.elementInternals.validity;
  }

  get validationMessage(): string {
    this._flush();
    return this.elementInternals.validationMessage;
  }

  get willValidate(): boolean {
    this._flush();
    return this.elementInternals.willValidate;
  }

  checkValidity(): boolean {
    this._flush();
    this._checking = true;
    try {
      return this.elementInternals.checkValidity();
    } finally {
      this._checking = false;
    }
  }

  reportValidity(): boolean {
    this._flush();
    this._touched = true;
    this._showInvalid();
    return this.elementInternals.reportValidity();
  }

  /** Marks the control invalid with `message`, or clears that with an empty string. */
  setCustomValidity(message: string): void {
    this._customMessage = message;
    this._flush();
    this.syncForm();
  }

  /** Renders pending changes now, so that validity is current as it is on a native control. */
  private _flush(): void {
    if (this.hasUpdated && this.isUpdatePending) this.performUpdate();
  }

  private _setFormValue(): void {
    const state = this.formState();
    this.elementInternals.setFormValue(this.formValue(), state);
  }

  private _showInvalid(): void {
    const failed = this._touched && this.elementInternals.willValidate && !this.elementInternals.validity.valid;
    const show = this._pageInvalid !== null ? this._pageInvalid !== 'false' : this.forcedInvalid || failed;
    this.toggleAttribute('data-invalid', show);
    if (this._pageInvalid === null && show !== this.hasAttribute('aria-invalid')) {
      this._writingInvalid = true;
      if (show) this.setAttribute('aria-invalid', 'true');
      else this.removeAttribute('aria-invalid');
      this._writingInvalid = false;
      this.forwardAttributes();
    }
  }

  private _onInput = (event: Event): void => {
    if (event.target !== this.control) return;
    this._dirty = true;
    this.readControl();
    this.syncForm();
    this.userInput();
  };

  private _onChange = (event: Event): void => {
    if (event.target !== this.control) return;
    this._touched = true;
    this.readControl();
    this.syncForm();
    // The native event stops at the shadow root.
    this.dispatchEvent(new Event('change', { bubbles: true }));
    this.userChange();
  };

  private _onFocusOut = (): void => {
    if (!this._dirty) return;
    this._touched = true;
    this._showInvalid();
  };

  private _onInvalid = (): void => {
    // A script that only checks, as on page load, must not turn fields red.
    if (this._checking || !isSubmitAttempt()) return;
    this._touched = true;
    this._showInvalid();
  };
}
