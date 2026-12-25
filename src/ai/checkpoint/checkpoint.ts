import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import '../../components/button/button.js';
import '../../components/marker/marker.js';
import '../../components/tooltip/tooltip.js';
import { onByDefault } from '../../components/_internal/boolean-converter.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { flatContains, deepActiveElement } from '../../components/_internal/focus.js';

export interface AiCheckpointRestoreDetail {
  /** The `value` of the checkpoint, such as the id of its message. */
  value: string;
}

/**
 * A point in a conversation that the person can go back to: a separator with a
 * label and a Restore button. It drops nothing itself: on `ai-checkpoint-restore`
 * the page removes what came after.
 *
 * Set `restorable="false"` on the last one, where there is nothing to go back
 * from.
 *
 * @element shadcn-ai-checkpoint
 *
 * @slot - The label, in text.
 * @slot icon - An icon before the label.
 *
 * @fires {CustomEvent<AiCheckpointRestoreDetail>} ai-checkpoint-restore - When
 * the user presses Restore. Detail `{ value }`.
 *
 * @csspart button - The native button.
 */
@customElement('shadcn-ai-checkpoint')
export class AiCheckpoint extends LitElement {
  static override styles = css`
    :host {
      display: block;
      outline: none;
    }

    :host([hidden]) {
      display: none;
    }

    :host(:focus-visible) {
      border-radius: var(--radius-sm);
      outline: 3px solid color-mix(in oklab, var(--ring) 50%, transparent);
    }

    .row {
      display: inline-flex;
      align-items: center;
      gap: var(--spacing-2);
    }

    /* As quiet as the text beside it. */
    shadcn-button::part(button) {
      color: var(--button-color, var(--muted-foreground));
    }

    @media (hover: hover) {
      shadcn-button::part(button):hover {
        color: var(--button-color, var(--foreground));
      }
    }
  `;

  /** Says which point it is, in events. */
  @property({ type: String }) value = '';

  /** Whether there is a Restore button. Turn it off with `restorable="false"`. */
  @property({ type: Boolean, converter: onByDefault }) restorable = true;

  /** The text of the button. */
  @property({ type: String, attribute: 'restore-label' }) restoreLabel = 'Restore';

  /** The name of the button, where `{label}` is the text of the checkpoint. */
  @property({ type: String, attribute: 'restore-to-label' }) restoreToLabel = 'Restore to {label}';

  /** Text of a tooltip on the button. Without it there is none. */
  @property({ type: String }) tooltip?: string;

  @state() private label = '';
  @state() private hasIcon = false;

  private observer?: MutationObserver;

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer ??= new MutationObserver(() => this.read());
    this.observer.observe(this, { childList: true, subtree: true, characterData: true, attributeFilter: ['slot'] });
    this.read();
  }

  override disconnectedCallback(): void {
    this.observer?.disconnect();
    super.disconnectedCallback();
  }

  private read(): void {
    this.label = [...this.childNodes]
      .filter((node) => !(node instanceof Element && node.hasAttribute('slot')) && node.nodeType !== Node.COMMENT_NODE)
      .map((node) => node.textContent ?? '')
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    this.hasIcon = this.querySelector(':scope > [slot="icon"]') !== null;
  }

  private restore(): void {
    this.dispatchEvent(
      new CustomEvent<AiCheckpointRestoreDetail>('ai-checkpoint-restore', {
        bubbles: true,
        composed: true,
        detail: { value: this.value },
      }),
    );
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    // The button goes once there is nothing left to restore. Focus stays here.
    if (!changed.has('restorable') || this.restorable) return;
    const button = this.renderRoot.querySelector('shadcn-button');
    if (!button || !flatContains(button, deepActiveElement())) return;
    this.tabIndex = -1;
    this.focus();
    this.addEventListener('blur', () => this.removeAttribute('tabindex'), { once: true });
  }

  override render() {
    const name = this.restoreToLabel.replace('{label}', () => this.label);
    const button = html`<shadcn-button
      size="xs"
      variant="outline"
      exportparts="button"
      aria-label=${name}
      @click=${this.restore}
      >${this.restoreLabel}</shadcn-button
    >`;
    return html`<shadcn-marker variant="separator">
      ${this.hasIcon ? html`<shadcn-marker-icon><slot name="icon"></slot></shadcn-marker-icon>` : nothing}
      <shadcn-marker-content>
        <span class="row">
          <slot></slot>
          ${!this.restorable
            ? nothing
            : this.tooltip
              ? html`<shadcn-tooltip>
                  <shadcn-tooltip-trigger>${button}</shadcn-tooltip-trigger>
                  <shadcn-tooltip-content>${this.tooltip}</shadcn-tooltip-content>
                </shadcn-tooltip>`
              : button}
        </span>
      </shadcn-marker-content>
    </shadcn-marker>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-checkpoint': AiCheckpoint;
  }
}
