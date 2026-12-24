import { css, html, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { CheckedControl, choiceStyles } from '../_internal/choice.js';
import { focusStyle, invalidStyle } from '../_internal/state-styles.js';

export type SwitchSize = 'default' | 'sm';

export interface SwitchChangeDetail {
  checked: boolean;
  value: string;
}

/**
 * An on/off switch around a native checkbox. It takes part in forms: it is
 * submitted under `name` with `value` (default `on`) while on, validates
 * `required`, and resets to its `checked` attribute.
 *
 * Name it with the text inside it, a `<label>`, a `shadcn-label`, `aria-label`
 * or `aria-labelledby`. Space and Enter toggle it.
 *
 * @element shadcn-switch
 *
 * @slot - Label text. A click on it toggles the switch.
 *
 * @fires input - The native event, when the user toggles it.
 * @fires change - The native event, after `input`.
 * @fires {CustomEvent<SwitchChangeDetail>} switch-change - Deprecated: use `change`.
 *
 * @csspart switch - The native checkbox, drawn as the track.
 * @csspart thumb - The knob on the track.
 * @csspart label - What holds the slotted text.
 *
 * @cssprop --switch-bg - Background color of the track while off
 */
@customElement('shadcn-switch')
export class Switch extends CheckedControl {
  static styles = [
    choiceStyles,
    css`
      .box,
      input {
        border-radius: var(--radius-full);
      }

      input {
        width: 32px;
        height: 18.4px;
        border: 1px solid transparent;
        background-color: var(--switch-bg, light-dark(var(--input), color-mix(in oklab, var(--input) 80%, transparent)));
      }

      input:checked {
        background-color: var(--primary);
      }

      input:focus-visible {
        ${focusStyle}
      }

      input[aria-invalid='true'] {
        ${invalidStyle}
      }

      .switch__thumb {
        --_size: 16px;
        position: absolute;
        z-index: 1;
        top: calc(50% - var(--_size) / 2);
        inset-inline-start: 1px;
        width: var(--_size);
        height: var(--_size);
        border-radius: var(--radius-full);
        background-color: light-dark(var(--background), var(--foreground));
        pointer-events: none;
        transition: transform var(--transition-fast);
      }

      input:checked ~ .switch__thumb {
        background-color: light-dark(var(--background), var(--primary-foreground));
        transform: translateX(calc(100% - 2px));
      }

      input:checked ~ .switch__thumb:dir(rtl) {
        transform: translateX(calc(2px - 100%));
      }

      :host([size='sm']) input {
        width: 24px;
        height: 14px;
      }

      :host([size='sm']) .switch__thumb {
        --_size: 12px;
      }

      @media (forced-colors: active) {
        input:checked {
          background-color: Highlight;
        }

        .switch__thumb,
        input:checked ~ .switch__thumb {
          forced-color-adjust: none;
          background-color: CanvasText;
        }
      }
    `,
  ];

  /** Size of the switch */
  @property({ type: String, reflect: true }) size: SwitchSize = 'default';

  protected override userChange(): void {
    const detail: SwitchChangeDetail = { checked: this.checked, value: this.value };
    this.dispatchEvent(new CustomEvent('switch-change', { bubbles: true, composed: true, detail }));
  }

  // A switch is pressed by Enter as well, unlike a checkbox.
  protected override handleKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.isComposing || event.defaultPrevented) return;
    event.preventDefault();
    this.control?.click();
  }

  // The native checkbox gives the checked state; ARIA in HTML forbids `aria-checked` on it.
  /* eslint-disable lit-a11y/role-has-required-aria-attrs */
  protected renderControl() {
    return html`<input
        part="switch"
        class="switch"
        type="checkbox"
        role="switch"
        name=${this.name || nothing}
        ?disabled=${this.isDisabled}
        ?required=${this.required}
        @keydown=${this.handleKeydown}
      />
      <span part="thumb" class="switch__thumb" aria-hidden="true"></span>`;
  }
  /* eslint-enable lit-a11y/role-has-required-aria-attrs */
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-switch': Switch;
  }
}
