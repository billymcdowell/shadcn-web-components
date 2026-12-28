import { css, html, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { CheckedControl, choiceBoxStyles, choiceStyles } from '../_internal/choice.js';
import { checkIcon, minusIcon } from '../_internal/icons.js';

export interface CheckboxChangeDetail {
  checked: boolean;
  value: string;
}

/**
 * A checkbox around a native one. It takes part in forms: it is submitted under
 * `name` with `value` (default `on`) while checked, validates `required`, and
 * resets to its `checked` attribute.
 *
 * Name it with the text inside it, a `<label>`, a `shadcn-label`, `aria-label`
 * or `aria-labelledby`. Space toggles it, and Enter presses the form's submit
 * button.
 *
 * @element shadcn-checkbox
 *
 * @slot - Label text. A click on it toggles the box.
 *
 * @fires input - The native event, when the user toggles it.
 * @fires change - The native event, after `input`.
 * @fires {CustomEvent<CheckboxChangeDetail>} checkbox-change - Deprecated: use `change`.
 *
 * @csspart checkbox - The native checkbox, drawn as the box.
 * @csspart indicator - The check or dash over the box.
 * @csspart label - What holds the slotted text.
 *
 * @cssprop --checkbox-bg - Background color of the unchecked box
 * @cssprop --checkbox-border - Border color of the unchecked box
 */
@customElement('shadcn-checkbox')
export class Checkbox extends CheckedControl {
  static styles = [
    choiceStyles,
    choiceBoxStyles,
    css`
      input {
        border-radius: min(4px, var(--radius-sm));
      }

      input:indeterminate {
        border-color: var(--primary);
        background-color: var(--primary);
      }

      .indicator svg {
        width: 0.875rem;
        height: 0.875rem;
      }

      input:indeterminate ~ .indicator {
        visibility: visible;
      }

      input:indeterminate ~ .indicator .check,
      input:not(:indeterminate) ~ .indicator .dash {
        display: none;
      }

      .indicator span {
        display: flex;
      }

      @media (forced-colors: active) {
        input:indeterminate {
          border-color: Highlight;
          background-color: Highlight;
        }
      }
    `,
  ];

  /**
   * Shows the box as neither checked nor unchecked, until the user clicks it.
   * It does not change what is submitted.
   */
  @property({ type: Boolean }) indeterminate = false;

  protected override writeControl(): void {
    super.writeControl();
    this.control!.indeterminate = this.indeterminate;
  }

  protected override readControl(): void {
    super.readControl();
    this.indeterminate = this.control!.indeterminate;
  }

  protected override userChange(): void {
    const detail: CheckboxChangeDetail = { checked: this.checked, value: this.value };
    this.dispatchEvent(new CustomEvent('checkbox-change', { bubbles: true, composed: true, detail }));
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.toggleAttribute('data-indeterminate', this.indeterminate);
  }

  protected renderControl() {
    return html`<input
        part="checkbox"
        type="checkbox"
        name=${this.name || nothing}
        ?disabled=${this.isDisabled}
        ?required=${this.required}
        @keydown=${this.handleKeydown}
      />
      <span part="indicator" class="indicator" aria-hidden="true"
        ><span class="check">${checkIcon()}</span><span class="dash">${minusIcon()}</span></span
      >`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-checkbox': Checkbox;
  }
}
