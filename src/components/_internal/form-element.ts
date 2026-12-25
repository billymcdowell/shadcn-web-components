import { LitElement, type CSSResultGroup, type CSSResultOrNative } from 'lit';
import { property, state } from 'lit/decorators.js';
import { isJoinTarget, joinStyles } from './join.js';
import { mirrorAttribute, NamingController } from './naming.js';

/**
 * A custom element that stands in a form for the real control in its shadow
 * root. It gives the host what a native control has apart from a value: `form`,
 * `labels`, `name`, `disabled` (also from a fieldset), focus, label clicks,
 * `autofocus`, and the page's ARIA on the control.
 *
 * Buttons extend this. Anything with a value extends `FormControl`.
 *
 * A subclass renders one control, returns it from `control`, and disables it
 * with `this.isDisabled`, not `this.disabled`.
 */
export abstract class FormElement extends LitElement {
  static formAssociated = true;

  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  /**
   * Host attributes copied onto the control as they are. Add to this list, do not
   * replace it. Names, descriptions, `title` and `aria-controls` are handled apart.
   */
  static forwardedAttributes: readonly string[] = [
    'aria-busy',
    'aria-current',
    'aria-disabled',
    'aria-expanded',
    'aria-haspopup',
    'aria-invalid',
    'aria-keyshortcuts',
    'aria-pressed',
    'aria-roledescription',
  ];

  // Every control can be joined to its neighbours; see `join.ts`.
  protected static override finalizeStyles(styles?: CSSResultGroup): CSSResultOrNative[] {
    return [...super.finalizeStyles(styles), joinStyles];
  }

  static override get observedAttributes(): string[] {
    return [...super.observedAttributes, ...this.forwardedAttributes, 'aria-controls'];
  }

  /**
   * Not called `internals`: axe-core finds it by that name, and version 4.14 then
   * takes the element for one without text, so a heading around it seems empty.
   */
  protected readonly elementInternals: ElementInternals;

  /** The element in the shadow root that is focused, clicked, named and validated. */
  protected abstract get control(): HTMLElement | null;

  private _disabled = false;
  private _name = '';

  @state() private _formDisabled = false;

  constructor() {
    super();
    this.elementInternals = this.attachInternals();
    this.addEventListener('click', this._interceptClick, true);
    new NamingController(this, { target: () => this.control, fallbackLabelledBy: () => this.fallbackLabels() });
    this.addController({ hostUpdated: () => this.afterRender() });
    void this.updateComplete.then(() => this._autofocus());
  }

  /** Whether the element is disabled. It stays `false` when only a fieldset disables it. */
  @property({ type: Boolean })
  get disabled(): boolean {
    return this._disabled;
  }

  // Attributes are written at once, as a native control writes them: the form reads them.
  set disabled(value: boolean) {
    this._disabled = Boolean(value);
    this.toggleAttribute('disabled', this._disabled);
  }

  /** The name the value is submitted under. */
  @property({ type: String })
  get name(): string {
    return this._name;
  }

  set name(value: string) {
    this._name = value ?? '';
    if (!this._name) this.removeAttribute('name');
    else if (this.getAttribute('name') !== this._name) this.setAttribute('name', this._name);
  }

  /** Disabled by its own attribute or by a fieldset around it. */
  protected get isDisabled(): boolean {
    return this.disabled || this._formDisabled;
  }

  /** The form the element belongs to. */
  get form(): HTMLFormElement | null {
    return this.elementInternals.form;
  }

  /** The `<label>` elements that name the element. */
  get labels(): NodeList {
    return this.elementInternals.labels;
  }

  formDisabledCallback(disabled: boolean): void {
    this._formDisabled = disabled;
  }

  attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    super.attributeChangedCallback(name, old, value);
    const forwarded = (this.constructor as typeof FormElement).forwardedAttributes;
    if (forwarded.includes(name) || name === 'aria-controls') this.requestUpdate();
  }

  /** Elements that name the control when the page does not, not even with a label. */
  protected fallbackLabels(): Element[] {
    return [];
  }

  /** Runs after every render, whatever a subclass does in `updated()`. */
  protected afterRender(): void {
    this.forwardAttributes();
    const control = this.control;
    if (control) control.toggleAttribute('data-join-target', isJoinTarget(control));
  }

  protected forwardAttributes(): void {
    const control = this.control;
    if (!control) return;
    for (const name of (this.constructor as typeof FormElement).forwardedAttributes) {
      mirrorAttribute(control, name, this.getAttribute(name));
    }
  }

  override focus(options?: FocusOptions): void {
    if (this.control) this.control.focus(options);
    else super.focus(options);
  }

  override blur(): void {
    if (this.control) this.control.blur();
    else super.blur();
  }

  /** Clicks the control: the event comes from inside and is seen once outside. */
  override click(): void {
    if (this.control) this.control.click();
    else super.click();
  }

  private _interceptClick = (event: Event): void => {
    // A disabled native control lets no click through.
    if (this.isDisabled) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    // A click on the host itself is a label's, or a script's. The control has
    // the behaviour, so it gets the click and listeners see that one only.
    const control = this.control;
    if (!control || event.composedPath()[0] !== this) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    control.focus();
    control.click();
  };

  private _autofocus(): void {
    const free = document.activeElement === null || document.activeElement === document.body;
    if (this.hasAttribute('autofocus') && this.isConnected && free) this.focus();
  }
}
