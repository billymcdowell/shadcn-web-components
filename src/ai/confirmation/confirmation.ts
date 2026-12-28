import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import '../../components/button/button.js';
import '../../components/item/item.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { deepActiveElement, flatContains } from '../../components/_internal/focus.js';
import { NamingController } from '../../components/_internal/naming.js';

export type AiConfirmationApproval = 'requested' | 'approved' | 'denied';

export interface AiConfirmationApprovalDetail {
  approved: boolean;
  /** The `value` of the confirmation, such as the id of the approval. */
  value: string;
}

/**
 * Asks the person for a yes or no before something runs. It never answers by
 * itself and never takes focus. Once answered it says so in place of the
 * buttons, and announces it.
 *
 * @element shadcn-ai-confirmation
 *
 * @slot title - The question.
 * @slot - What happens on approval.
 * @slot icon - An icon before the question.
 * @slot approved - Shown once approved, instead of `approved-label`.
 * @slot denied - Shown once denied, instead of `denied-label`.
 *
 * @fires {CustomEvent<AiConfirmationApprovalDetail>} ai-confirmation-approval -
 * Before the user's answer is taken. Cancelable: the question stays open.
 * Detail `{ approved, value }`.
 *
 * @csspart confirmation - The group around the question.
 * @csspart item - The row, from `shadcn-item`.
 */
@customElement('shadcn-ai-confirmation')
export class AiConfirmation extends LitElement {
  static override styles = css`
    :host {
      display: block;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    /* An item cuts its text off. Nobody can approve the part of a command they do not see. */
    shadcn-item-title,
    shadcn-item-description::part(description) {
      -webkit-line-clamp: none;
      line-clamp: none;
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--spacing-2);
    }

    .result {
      border-radius: var(--radius-sm);
      color: var(--muted-foreground);
      font-weight: var(--font-medium);
      outline: none;
    }

    .result:focus-visible {
      outline: 3px solid color-mix(in oklab, var(--ring) 50%, transparent);
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `;

  /** Where the question stands. It is `requested` until there is an answer. */
  @property({ type: String }) approval: AiConfirmationApproval = 'requested';

  /** Says which request it is, in events. */
  @property({ type: String }) value = '';

  @property({ type: String, attribute: 'approve-label' }) approveLabel = 'Approve';

  @property({ type: String, attribute: 'deny-label' }) denyLabel = 'Deny';

  @property({ type: String, attribute: 'approved-label' }) approvedLabel = 'Approved';

  @property({ type: String, attribute: 'denied-label' }) deniedLabel = 'Denied';

  /** Stops the person from answering. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  @state() private parts = { icon: false, description: false };
  @state() private announcement = '';

  private observer?: MutationObserver;
  private holdsFocus = false;

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('.group'),
      labelledBy: () => [this.querySelector(':scope > [slot="title"]')],
    });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer ??= new MutationObserver(() => this.look());
    this.observer.observe(this, { childList: true, characterData: true, subtree: true, attributeFilter: ['slot'] });
    this.look();
  }

  override disconnectedCallback(): void {
    this.observer?.disconnect();
    super.disconnectedCallback();
  }

  private look(): void {
    const icon = this.querySelector(':scope > [slot="icon"]') !== null;
    const description = [...this.childNodes].some((node) =>
      node instanceof Element ? !node.hasAttribute('slot') : node.nodeType === Node.TEXT_NODE && !!node.textContent!.trim(),
    );
    if (icon !== this.parts.icon || description !== this.parts.description) this.parts = { icon, description };
  }

  private respond(approved: boolean, event: MouseEvent): void {
    // The second press of a double click must not answer what only just appeared.
    if (this.disabled || this.isAnswered || event.detail > 1) return;
    const allowed = this.dispatchEvent(
      new CustomEvent<AiConfirmationApprovalDetail>('ai-confirmation-approval', {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { approved, value: this.value },
      }),
    );
    // A listener may have answered from its own side.
    if (allowed && !this.isAnswered) this.approval = approved ? 'approved' : 'denied';
  }

  private get isAnswered(): boolean {
    return this.approval === 'approved' || this.approval === 'denied';
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (!changed.has('approval')) return;
    // The buttons are about to go, and focus must not fall to the page.
    const actions = this.renderRoot.querySelector('.actions');
    this.holdsFocus = !!actions && flatContains(actions, deepActiveElement());
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (!changed.has('approval')) return;
    if (!this.isAnswered) {
      this.announcement = '';
      return;
    }
    const result = this.renderRoot.querySelector<HTMLElement>('.result')!;
    if (this.holdsFocus) result.focus({ preventScroll: true });
    this.holdsFocus = false;
    // An answer that was there from the start is history, not news.
    if (!this.hasRendered) return;
    const slot = result.querySelector('slot')!;
    const own = slot.assignedNodes().map((node) => node.textContent ?? '');
    this.announcement = (own.length ? own.join(' ') : slot.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  private hasRendered = false;

  protected override firstUpdated(): void {
    queueMicrotask(() => (this.hasRendered = true));
  }

  override render() {
    return html`<div part="confirmation" class="group" role="group">
        <shadcn-item variant="outline" size="sm" exportparts="item">
          ${this.parts.icon
            ? html`<shadcn-item-media variant="icon"><slot name="icon"></slot></shadcn-item-media>`
            : nothing}
          <shadcn-item-content>
            <shadcn-item-title><slot name="title"></slot></shadcn-item-title>
            ${this.parts.description
              ? html`<shadcn-item-description><slot></slot></shadcn-item-description>`
              : nothing}
          </shadcn-item-content>
          <shadcn-item-actions>
            ${this.isAnswered
              ? html`<div class="result" tabindex="-1">
                  ${this.approval === 'approved'
                    ? html`<slot name="approved">${this.approvedLabel}</slot>`
                    : html`<slot name="denied">${this.deniedLabel}</slot>`}
                </div>`
              : html`<div class="actions">
                  <shadcn-button
                    size="sm"
                    variant="outline"
                    class="deny"
                    ?disabled=${this.disabled}
                    @click=${(event: MouseEvent) => this.respond(false, event)}
                    >${this.denyLabel}</shadcn-button
                  >
                  <shadcn-button
                    size="sm"
                    class="approve"
                    ?disabled=${this.disabled}
                    @click=${(event: MouseEvent) => this.respond(true, event)}
                    >${this.approveLabel}</shadcn-button
                  >
                </div>`}
          </shadcn-item-actions>
        </shadcn-item>
      </div>
      <span class="sr-only" role="status">${this.announcement}</span>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-confirmation': AiConfirmation;
  }
}
