import { css, html, LitElement } from 'lit';
import { property } from 'lit/decorators.js';
import '../../components/button/button.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { NamingController } from '../../components/_internal/naming.js';
import { noScrollbar } from '../../styles/no-scrollbar.js';
import { registerScrollFadeProperties, scrollFade } from '../../styles/scroll-fade.js';

export interface AiSuggestionSelectDetail {
  /** The `value` of the suggestion, or its text. */
  value: string;
}

/**
 * A row of suggestions. It scrolls sideways when they do not fit, and fades the
 * edge that has more to show. It is a group named "Suggestions"; `label` or
 * `aria-label` renames it.
 *
 * @element shadcn-ai-suggestion-group
 *
 * @slot - `shadcn-ai-suggestion` elements.
 *
 * @csspart group - What scrolls.
 */
@customElement('shadcn-ai-suggestion-group')
export class AiSuggestionGroup extends LitElement {
  static override styles = [
    noScrollbar,
    scrollFade,
    css`
      /* A flow root keeps the negative margin of the row inside. */
      :host {
        display: flow-root;
        max-width: 100%;
        min-width: 0;
      }

      :host([hidden]) {
        display: none;
      }

      /* The room for a focus ring, given back outside so that the row does not move. */
      .group {
        display: flex;
        gap: var(--spacing-2);
        min-width: 0;
        margin: -3px;
        padding: 3px;
        overflow-x: auto;
        overscroll-behavior-x: contain;
        scroll-padding-inline: 2.75rem;
      }

      ::slotted(*) {
        flex: none;
      }
    `,
  ];

  /** The name of the group. */
  @property({ type: String }) label = 'Suggestions';

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('.group') });
  }

  static override get observedAttributes(): string[] {
    return [...super.observedAttributes, 'aria-label', 'aria-labelledby'];
  }

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    super.attributeChangedCallback(name, old, value);
    if (name.startsWith('aria-')) this.requestUpdate();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    registerScrollFadeProperties();
  }

  /*
   * Browsers leave a focused control that is partly in view where it is. Only for
   * the keys: a press must not move what is under the pointer.
   */
  private handleFocus(event: FocusEvent): void {
    if (!(event.composedPath()[0] as Element).matches(':focus-visible')) return;
    (event.target as Element).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  override render() {
    // What the page says on the element wins, through the naming controller.
    const named = this.hasAttribute('aria-label') || this.hasAttribute('aria-labelledby');
    return html`<div
      part="group"
      class="group scroll-fade-x no-scrollbar"
      role="group"
      tabindex="-1"
      aria-label=${named ? (this.getAttribute('aria-label') ?? '') : this.label}
      @focusin=${this.handleFocus}
    >
      <slot></slot>
    </div>`;
  }
}

/**
 * A prompt the person sends without typing: a small outline button. Its text is
 * the prompt; `value` sends something else than it shows.
 *
 * @element shadcn-ai-suggestion
 *
 * @slot - The text.
 *
 * @fires {CustomEvent<AiSuggestionSelectDetail>} ai-suggestion-select - When the
 * user presses it. Detail `{ value }`.
 *
 * @csspart button - The native button.
 */
@customElement('shadcn-ai-suggestion')
export class AiSuggestion extends LitElement {
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  static override styles = css`
    :host {
      display: inline-flex;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  /** What is sent, when it is not the text shown. */
  @property({ type: String }) value?: string;

  /** Whether it cannot be pressed. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('shadcn-button') });
  }

  /** As on a native button: nothing happens when it is disabled. */
  override click(): void {
    this.renderRoot.querySelector('shadcn-button')?.click();
  }

  private send(): void {
    if (this.disabled) return;
    const value = this.value ?? this.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    this.dispatchEvent(
      new CustomEvent<AiSuggestionSelectDetail>('ai-suggestion-select', {
        bubbles: true,
        composed: true,
        detail: { value },
      }),
    );
  }

  override render() {
    return html`<shadcn-button
      variant="outline"
      size="sm"
      exportparts="button"
      ?disabled=${this.disabled}
      @click=${this.send}
      ><slot></slot
    ></shadcn-button>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-suggestion-group': AiSuggestionGroup;
    'shadcn-ai-suggestion': AiSuggestion;
  }
}
