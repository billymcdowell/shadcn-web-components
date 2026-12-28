import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import '../../components/bubble/bubble.js';
import '../../components/button/button.js';
import '../../components/message/message.js';
import '../../components/tooltip/tooltip.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { checkIcon } from '../../components/_internal/icons.js';
import { copyIcon } from './icons.js';

export type AiMessageFrom = 'user' | 'assistant';
export type AiMessageStatus = 'running';

export interface AiMessagePressedChangeDetail {
  /** The `value` of the action. */
  value: string;
  pressed: boolean;
}

export interface AiMessageCopyDetail {
  text: string;
}

const srOnly = css`
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

/** Elements that flow with text: with one of these beside text, the reply is laid out as prose. */
const inline = new Set(['a', 'abbr', 'b', 'bdi', 'br', 'cite', 'code', 'em', 'i', 'kbd', 'mark', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'shadcn-ai-inline-citation']);

/**
 * One turn of a conversation with an agent. With `from="user"` what you put in it
 * is a muted bubble at the end; otherwise it is the reply, as plain content.
 * Actions go in the `actions` slot and follow the side of the message.
 *
 * Text is always text: the element reads no Markdown and no HTML. Give it
 * elements, such as `<p>` and `shadcn-code-block`, for more than a paragraph.
 *
 * Set `status="running"` while the reply streams. When it is removed the reply is
 * announced once. Inside `shadcn-ai-chat` the chat announces instead.
 *
 * @element shadcn-ai-message
 *
 * @slot - The text of the turn, or the elements of the reply.
 * @slot actions - `shadcn-ai-message-action` elements, or your own buttons.
 * @slot attachments - What was sent with the message, above it.
 *
 * @csspart reply - The box around a reply that is not from the user.
 */
@customElement('shadcn-ai-message')
export class AiMessage extends LitElement {
  static override styles = [
    srOnly,
    css`
      :host {
        display: block;
        min-width: 0;
      }

      :host([hidden]) {
        display: none;
      }

      shadcn-message-content::part(content) {
        gap: var(--spacing-2);
      }

      .reply {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-2);
        min-width: 0;
        overflow-wrap: break-word;
      }

      .reply.prose {
        display: block;
      }

      /* The browser's own margins would add to the gap. A page reset does the same. */
      .reply ::slotted(p),
      .reply ::slotted(ul),
      .reply ::slotted(ol),
      .reply ::slotted(pre) {
        margin-block: 0;
      }

      :host(:not([from='user'])) shadcn-message-footer::part(footer) {
        padding-inline: 0;
      }
    `,
  ];

  /** Who is speaking. The user's turn is a bubble at the end. */
  @property({ type: String, reflect: true }) from: AiMessageFrom = 'assistant';

  /** `running` while the reply is still arriving. */
  @property({ type: String, reflect: true }) status?: AiMessageStatus | null;

  @state() private hasActions = false;
  @state() private prose = false;
  @state() private announcement = '';

  private observer?: MutationObserver;

  /** The text of the turn, without its actions and attachments. */
  get text(): string {
    const nodes = [...this.childNodes].filter(
      (node) => !(node instanceof Element && node.hasAttribute('slot')) && node.nodeType !== Node.COMMENT_NODE,
    );
    if (this.looksLikeProse()) return nodes.map((node) => node.textContent ?? '').join('').trim();
    return nodes
      .map((node) => (node instanceof HTMLElement ? node.innerText || node.textContent || '' : (node.textContent ?? '')).trim())
      .filter(Boolean)
      .join('\n\n');
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer ??= new MutationObserver(() => this.look());
    this.observer.observe(this, { childList: true, subtree: true, characterData: true, attributeFilter: ['slot'] });
    this.look();
  }

  override disconnectedCallback(): void {
    this.observer?.disconnect();
    super.disconnectedCallback();
  }

  private looksLikeProse(): boolean {
    const own = [...this.childNodes].filter((node) => !(node instanceof Element && node.hasAttribute('slot')));
    const text = own.some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim() !== '');
    return text && own.every((node) => !(node instanceof Element) || inline.has(node.localName));
  }

  private look(): void {
    this.hasActions = this.querySelector(':scope > [slot="actions"]') !== null;
    this.prose = this.looksLikeProse();
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (!changed.has('status')) return;
    // A chat announces its own replies.
    const announces = changed.get('status') === 'running' && this.status !== 'running' && !this.closest('shadcn-ai-chat');
    this.announcement = announces ? this.text : '';
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (!changed.has('status')) return;
    if (this.status === 'running') this.setAttribute('aria-busy', 'true');
    else if (changed.get('status') === 'running') this.removeAttribute('aria-busy');
  }

  override render() {
    const user = this.from === 'user';
    const content = html`<slot></slot>`;
    return html`<shadcn-message align=${user ? 'end' : 'start'}>
        <shadcn-message-content>
          <slot name="attachments"></slot>
          ${user
            ? html`<shadcn-bubble align="end" variant="muted">
                <shadcn-bubble-content>${content}</shadcn-bubble-content>
              </shadcn-bubble>`
            : html`<div part="reply" class="reply ${this.prose ? 'prose' : ''}">${content}</div>`}
          ${this.hasActions
            ? html`<shadcn-message-footer><slot name="actions"></slot></shadcn-message-footer>`
            : nothing}
        </shadcn-message-content>
      </shadcn-message>
      <span class="sr-only" role="status">${this.announcement}</span>`;
  }
}

/**
 * An action on a message: a small ghost button with an icon, whose name shows in
 * a tooltip. Put your icon in it.
 *
 * With `toggle` it is a toggle button, such as "Good response". Toggles of one
 * message with the same `group` release each other. With `copy` it copies
 * `copy-text`, or without it the text of its message, and shows a check for two
 * seconds. For anything else, listen for `click`.
 *
 * @element shadcn-ai-message-action
 *
 * @slot - The icon. A `copy` action has one of its own.
 *
 * @fires {CustomEvent<AiMessagePressedChangeDetail>} ai-message-pressed-change -
 * Before the user presses or releases a `toggle` action. Cancelable.
 * @fires {CustomEvent<AiMessageCopyDetail>} ai-message-copy - Before a `copy`
 * action writes to the clipboard. Cancelable. Detail `{ text }`.
 *
 * @csspart button - The native button.
 */
@customElement('shadcn-ai-message-action')
export class AiMessageAction extends LitElement {
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  static override styles = [
    srOnly,
    css`
      :host {
        display: inline-flex;
        vertical-align: middle;
      }

      :host([hidden]) {
        display: none;
      }

      shadcn-button {
        --button-color: var(--muted-foreground);
      }

      shadcn-button:hover {
        --button-color: var(--foreground);
      }

      /* The pressed state shows in the icon, as upstream has it. */
      :host([pressed]) slot::slotted(svg) {
        fill: currentColor;
      }

      svg {
        width: 1rem;
        height: 1rem;
      }
    `,
  ];

  /** The name of the button, and the text of its tooltip. */
  @property({ type: String }) label = '';

  /** Makes it a toggle button. */
  @property({ type: Boolean }) toggle = false;

  /** Whether a toggle is pressed. */
  @property({ type: Boolean, reflect: true }) pressed = false;

  /** Toggles of one message with the same group release each other. */
  @property({ type: String }) group?: string;

  /** Says which action it is, in events. */
  @property({ type: String }) value = '';

  /** Makes pressing it copy text. */
  @property({ type: Boolean }) copy = false;

  /** What a `copy` action copies, instead of the text of its message. */
  @property({ type: String, attribute: 'copy-text' }) copyText?: string;

  /** The name a `copy` action has for two seconds after copying. */
  @property({ type: String, attribute: 'copied-label' }) copiedLabel = 'Copied';

  /** Whether it cannot be pressed. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  @state() private copied = false;

  private timer?: ReturnType<typeof setTimeout>;

  override disconnectedCallback(): void {
    clearTimeout(this.timer);
    this.copied = false;
    super.disconnectedCallback();
  }

  /** As on a native button: nothing happens when it is disabled. */
  override click(): void {
    this.renderRoot.querySelector('shadcn-button')?.click();
  }

  private handleClick(): void {
    if (this.toggle) this.press();
    if (this.copy) void this.write();
  }

  private press(): void {
    const pressed = !this.pressed;
    const allowed = this.dispatchEvent(
      new CustomEvent<AiMessagePressedChangeDetail>('ai-message-pressed-change', {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { value: this.value, pressed },
      }),
    );
    if (!allowed) return;
    this.pressed = pressed;
    if (!pressed || !this.group) return;
    for (const other of this.parentElement?.querySelectorAll<AiMessageAction>(':scope > shadcn-ai-message-action') ?? []) {
      if (other !== this && other.group === this.group) other.pressed = false;
    }
  }

  private async write(): Promise<void> {
    const message = this.closest('shadcn-ai-message');
    const text = this.copyText ?? message?.text ?? '';
    const allowed = this.dispatchEvent(
      new CustomEvent<AiMessageCopyDetail>('ai-message-copy', {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { text },
      }),
    );
    if (!allowed) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // No clipboard, or the browser refused: nothing was copied, so nothing says it was.
      return;
    }
    this.copied = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => (this.copied = false), 2000);
  }

  override render() {
    const name = this.copied ? this.copiedLabel : this.label;
    return html`<shadcn-tooltip>
        <shadcn-tooltip-trigger>
          <shadcn-button
            variant="ghost"
            size="icon-sm"
            exportparts="button"
            aria-label=${name}
            aria-pressed=${this.toggle ? String(this.pressed) : nothing}
            ?disabled=${this.disabled}
            @click=${this.handleClick}
          >
            ${this.copied ? checkIcon() : html`<slot>${this.copy ? copyIcon() : nothing}</slot>`}
          </shadcn-button>
        </shadcn-tooltip-trigger>
        <shadcn-tooltip-content>${name}</shadcn-tooltip-content>
      </shadcn-tooltip>
      <span class="sr-only" role="status">${this.copied ? this.copiedLabel : ''}</span>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-message': AiMessage;
    'shadcn-ai-message-action': AiMessageAction;
  }
}
