import { css, html, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import '../../components/message-scroller/message-scroller.js';
import { MessageScrollerProvider } from '../../components/message-scroller/message-scroller.js';
import { onByDefault } from '../../components/_internal/boolean-converter.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { mirrorAttribute } from '../../components/_internal/naming.js';
import '../message/message.js';
import type { AiMessage } from '../message/message.js';
import '../prompt-input/prompt-input.js';
import type { AiPromptInput, AiPromptInputStatus } from '../prompt-input/prompt-input.js';

export type AiChatStatus = AiPromptInputStatus;

const contentTag = 'shadcn-message-scroller-content';
const rowTag = 'shadcn-message-scroller-item';

/**
 * A conversation: the thread, which keeps the reader's place while a reply
 * streams, and the field below it.
 *
 * It keeps no history and calls nothing. The page writes a
 * `shadcn-message-scroller-content` with one `shadcn-message-scroller-item` for
 * each turn, adds to it, and listens for `ai-prompt-input-submit`. The chat is a
 * `shadcn-message-scroller-provider`, so it has its methods and events.
 *
 * While `status` is `running` or `pending` new text is not announced; the last
 * reply is announced once when it ends. The chat never moves focus.
 *
 * Give it a height.
 *
 * @element shadcn-ai-chat
 *
 * @slot header - Above the thread, such as its title.
 * @slot - A `shadcn-message-scroller-content`.
 * @slot empty - Shown while there is no turn.
 * @slot input - Replaces the built-in `shadcn-ai-prompt-input`.
 *
 * @csspart header - The box around the header.
 * @csspart thread - The box around the thread.
 * @csspart composer - The box around the field.
 *
 * @cssprop --ai-chat-padding - Room at the sides, 2rem, or 1rem in a narrow chat.
 */
@customElement('shadcn-ai-chat')
export class AiChat extends MessageScrollerProvider {
  static override styles = [
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-4);
        box-sizing: border-box;
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 0;
        container-type: inline-size;
        font-family: var(--font-sans);
      }

      :host([hidden]) {
        display: none;
      }

      .header,
      .composer {
        flex: none;
        padding-inline: var(--ai-chat-padding, var(--spacing-8));
      }

      .header {
        padding-block-start: var(--ai-chat-padding, var(--spacing-8));
      }

      .composer {
        padding-block-end: var(--ai-chat-padding, var(--spacing-8));
      }

      .header[hidden] {
        display: none;
      }

      .thread {
        position: relative;
        flex: 1;
        min-height: 0;
      }

      shadcn-message-scroller-viewport::part(viewport) {
        padding-inline: var(--ai-chat-padding, var(--spacing-8));
      }

      .header[hidden] + .thread shadcn-message-scroller-viewport::part(viewport) {
        padding-block-start: var(--ai-chat-padding, var(--spacing-8));
      }

      .empty {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        overflow: auto;
        padding-inline: var(--ai-chat-padding, var(--spacing-8));
      }

      .empty[hidden] {
        display: none;
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }

      @container (max-width: 28rem) {
        .header,
        .composer,
        .empty {
          padding-inline: var(--ai-chat-padding, var(--spacing-4));
        }

        .header {
          padding-block-start: var(--ai-chat-padding, var(--spacing-4));
        }

        .composer {
          padding-block-end: var(--ai-chat-padding, var(--spacing-4));
        }

        shadcn-message-scroller-viewport::part(viewport) {
          padding-inline: var(--ai-chat-padding, var(--spacing-4));
        }
      }
    `,
  ];

  /** Keeps a reply in view while the reader is at the end. Turn it off with `auto-scroll="false"`. */
  @property({ attribute: 'auto-scroll', converter: onByDefault }) override autoScroll = true;

  /** `running` or `pending` while a reply is on its way. It is passed to the prompt input. */
  @property({ type: String, reflect: true }) status: AiChatStatus = '';

  /** The name of the thread. */
  @property({ type: String }) label = 'Messages';

  /** For the built-in prompt input. */
  @property({ type: String }) placeholder = '';

  /** The name of the button that goes to the latest turn. */
  @property({ type: String, attribute: 'scroll-label' }) scrollLabel = 'Scroll to end';

  @state() private hasHeader = false;
  @state() private hasTurns = false;
  @state() private announcement = '';

  private turns?: MutationObserver;
  private replyBefore?: { element: Element; text: string };

  override connectedCallback(): void {
    super.connectedCallback();
    // A part that was upgraded before this element did not find it. Connecting
    // it again makes it look once more.
    for (const part of this.querySelectorAll<HTMLElement & { connectedCallback(): void }>(`${contentTag}, ${rowTag}`)) {
      if (part.matches(':defined')) part.connectedCallback();
    }
    this.turns ??= new MutationObserver(() => this.look());
    this.turns.observe(this, { childList: true, subtree: true });
    this.look();
  }

  override disconnectedCallback(): void {
    this.turns?.disconnect();
    super.disconnectedCallback();
  }

  private get replying(): boolean {
    return this.status === 'running' || this.status === 'pending';
  }

  private look(): void {
    this.hasTurns = this.querySelector(rowTag) !== null;
    this.hasHeader = this.querySelector(':scope > [slot="header"]') !== null;
    this.markBusy();
  }

  /** While a reply streams the thread is busy and says nothing. */
  private markBusy(): void {
    for (const content of this.querySelectorAll(`:scope > ${contentTag}`)) {
      mirrorAttribute(content, 'aria-busy', this.replying ? 'true' : null);
      mirrorAttribute(content, 'aria-live', this.replying ? 'off' : null);
    }
  }

  private get reply(): AiMessage | undefined {
    const messages = [...this.querySelectorAll('shadcn-ai-message')];
    return messages.reverse().find((message) => message.from !== 'user');
  }

  private get prompts(): AiPromptInput[] {
    const own = this.renderRoot.querySelector('shadcn-ai-prompt-input');
    const slot = this.renderRoot.querySelector<HTMLSlotElement>('slot[name="input"]');
    const theirs = (slot?.assignedElements() ?? []).flatMap((element) =>
      element.matches('shadcn-ai-prompt-input')
        ? [element as AiPromptInput]
        : [...element.querySelectorAll('shadcn-ai-prompt-input')],
    );
    return theirs.length ? theirs : own ? [own] : [];
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (!changed.has('status')) return;
    const before = changed.get('status') as AiChatStatus | undefined;
    const was = before === 'running' || before === 'pending';
    if (this.replying && !was) {
      // What is there already is not announced again when this reply ends.
      const element = this.reply;
      this.replyBefore = element && { element, text: element.text };
      this.announcement = '';
    } else if (!this.replying && was) {
      const element = this.reply;
      const text = element?.text ?? '';
      const said = this.replyBefore;
      this.announcement = said && said.element === element && said.text === text ? '' : text;
    }
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    if (!changed.has('status')) return;
    this.markBusy();
    // The first, empty status leaves a prompt input of the page as it is.
    if (changed.get('status') !== undefined) this.passStatus();
  }

  private passStatus(): void {
    for (const prompt of this.prompts) prompt.status = this.status;
  }

  private handleInputSlot(): void {
    if (this.status) this.passStatus();
  }

  override render() {
    return html`<div part="header" class="header" ?hidden=${!this.hasHeader}>
        <slot name="header"></slot>
      </div>
      <div part="thread" class="thread">
        <shadcn-message-scroller>
          <shadcn-message-scroller-viewport aria-label=${this.label}>
            <slot></slot>
          </shadcn-message-scroller-viewport>
          <shadcn-message-scroller-button aria-label=${this.scrollLabel}></shadcn-message-scroller-button>
        </shadcn-message-scroller>
        <div class="empty" ?hidden=${this.hasTurns}><slot name="empty"></slot></div>
      </div>
      <div part="composer" class="composer">
        <slot name="input" @slotchange=${this.handleInputSlot}>
          <shadcn-ai-prompt-input placeholder=${this.placeholder}></shadcn-ai-prompt-input>
        </slot>
      </div>
      <div role="status" class="sr-only">${this.announcement}</div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-chat': AiChat;
  }
}
