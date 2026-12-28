import { LitElement, html, css } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements, whenRegistered } from '../_internal/define.js';
import { mirrorAttribute, observeRoot } from '../_internal/naming.js';
import { associate, isLabelable, isMuted, watchDisabled, type Association } from './association.js';

/**
 * A label for a form control, native or shadcn. It names the control it points at
 * with `for`, or the one inside it, and clicking it focuses or activates that
 * control. Inside a `shadcn-field` it needs neither: it labels the field's
 * control. It is muted while the control, or a group around the label, is
 * disabled.
 *
 * A name the page gives the control with `aria-label` or `aria-labelledby` wins.
 *
 * @element shadcn-label
 *
 * @slot - Label text content
 *
 * @csspart label - The box around the content.
 *
 * @cssprop --label-color - Label text color override
 */
@customElement('shadcn-label')
export class Label extends LitElement {
  static styles = css`
    :host {
      display: inline-block;
    }

    :host([hidden]) {
      display: none;
    }

    .label {
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
      line-height: 1;
      color: var(--label-color, inherit);
      cursor: default;
      -webkit-user-select: none;
      user-select: none;
    }

    :host([data-disabled]) .label {
      cursor: not-allowed;
      opacity: 0.5;
    }
  `;

  /** The ID of the form control this label is for */
  @property({ type: String, reflect: true }) for?: string;

  private _labelled: HTMLElement | null = null;
  private _stops: (() => void)[] = [];

  constructor() {
    super();
    this.addEventListener('click', this._activateControl);
  }

  /** The control this label names, as on a native `<label>`. */
  get control(): HTMLElement | null {
    if (this.for) {
      const root = this.getRootNode() as Document | ShadowRoot;
      return root.getElementById?.(this.for) ?? null;
    }
    const inside = [...this.querySelectorAll<HTMLElement>('*')].find(isLabelable);
    if (inside) return inside;
    const field = this.parentElement?.closest<HTMLElement & { control?: HTMLElement | null }>('[data-slot="field"]');
    return field?.control ?? null;
  }

  /** What names the control: the label itself, unless a part of it says it better. */
  protected get labelSource(): Element {
    return this;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._stops = [
      observeRoot(this, ({ ids, touched }) => {
        if (ids || touched.has(this) || (this._labelled && touched.has(this._labelled))) this.syncControl();
      }),
      watchDisabled(this, () => this._mute()),
    ];
    // A label that was moved does not render again.
    void this.updateComplete.then(() => this.syncControl());
  }

  override disconnectedCallback(): void {
    this._stops.forEach((stop) => stop());
    this._stops = [];
    if (this._labelled) associate(this._labelled, this, null);
    this._labelled = null;
    super.disconnectedCallback();
  }

  /** Names the control again. A field calls it when its control changes. */
  syncControl(): void {
    if (!this.isConnected) return;
    const found = this.control;
    if (found) whenRegistered([found], () => this.syncControl());
    const control = found && isLabelable(found) ? found : null;
    if (this._labelled && this._labelled !== control) associate(this._labelled, this, null);
    this._labelled = control;
    if (control) associate(control, this, this.association());
    this._mute();
  }

  protected association(): Association {
    return { labels: [this.labelSource] };
  }

  protected override updated(): void {
    this.syncControl();
  }

  render() {
    return html`<label part="label" class="label"><slot></slot></label>`;
  }

  private _mute(): void {
    const muted = isMuted(this, this._labelled);
    mirrorAttribute(this, 'data-disabled', muted ? '' : null);
    // Says that the faint text belongs to something that cannot be used.
    const label = this.renderRoot.querySelector('label');
    if (label) mirrorAttribute(label, 'aria-disabled', muted ? 'true' : null);
  }

  private _activateControl(event: Event): void {
    if (event.defaultPrevented) return;
    const control = this.control;
    // A click on the control, or on a link in the label, already does its own thing.
    const path = event.composedPath();
    const handled = path
      .slice(0, path.indexOf(this))
      .some((node) => node instanceof Element && (node === control || node.matches('a[href]') || isLabelable(node)));
    if (!control || handled || !isLabelable(control)) return;
    control.focus();
    control.click();
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-label': Label;
  }
}
