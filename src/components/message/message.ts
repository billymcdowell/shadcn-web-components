import { ContextConsumer, ContextProvider } from '@lit/context';
import { css, html, LitElement, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { messageContext, type MessageAlign, type MessageState, type MessageTrait } from './context.js';

const hidden = css`
  :host([hidden]) {
    display: none;
  }
`;

/**
 * Messages of one sender, stacked. Give each but the last an empty
 * `shadcn-message-avatar` to keep them in line.
 *
 * @element shadcn-message-group
 *
 * @slot - `shadcn-message` elements.
 *
 * @csspart group - The column.
 */
@customElement('shadcn-message-group')
export class MessageGroup extends LitElement {
  static override styles = [
    hidden,
    css`
      :host {
        display: block;
        min-width: 0;
      }

      .group {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-2);
      }
    `,
  ];

  override render() {
    return html`<div part="group" class="group"><slot></slot></div>`;
  }
}

/**
 * One message of a conversation: an avatar and a column beside it. Put a
 * `shadcn-bubble` in the content for the visible surface. It adds no meaning of
 * its own for assistive technology.
 *
 * @element shadcn-message
 *
 * @slot - `shadcn-message-avatar` and `shadcn-message-content`.
 *
 * @csspart message - The row.
 */
@customElement('shadcn-message')
export class Message extends LitElement {
  static override styles = [
    hidden,
    css`
      :host {
        display: block;
        position: relative;
        width: 100%;
        min-width: 0;
      }

      .message {
        display: flex;
        gap: var(--spacing-2);
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
      }

      :host([align='end']) .message {
        flex-direction: row-reverse;
      }
    `,
  ];

  /** The side of the conversation the message is on: `end` for the reader's own. */
  @property({ type: String, reflect: true }) align: MessageAlign = 'start';

  private readonly traits: Record<MessageTrait, Set<Element>> = { ghost: new Set(), footer: new Set() };
  private readonly report = (part: Element, trait: MessageTrait, present: boolean): void => {
    const parts = this.traits[trait];
    if (parts.has(part) === present) return;
    if (present) parts.add(part);
    else parts.delete(part);
    this.publish();
  };

  // After `report`, which the first state hands out.
  private readonly provider = new ContextProvider(this, { context: messageContext, initialValue: this.state() });

  private state(): MessageState {
    return {
      align: this.align ?? 'start',
      ghost: (this.traits?.ghost.size ?? 0) > 0,
      footer: (this.traits?.footer.size ?? 0) > 0,
      report: this.report,
    };
  }

  private publish(): void {
    this.provider.setValue(this.state());
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (changed.has('align')) this.publish();
  }

  override render() {
    return html`<div part="message" class="message"><slot></slot></div>`;
  }
}

/**
 * A part of a message. It follows the message through a context and marks itself
 * with what its styles need.
 */
class MessagePart extends LitElement {
  protected message?: MessageState;

  protected readonly consumer = new ContextConsumer(this, {
    context: messageContext,
    subscribe: true,
    callback: (message) => {
      this.message = message;
      this.follow(message);
    },
  });

  protected follow(message: MessageState): void {
    this.toggleAttribute('data-end', message.align === 'end');
    this.toggleAttribute('data-ghost', message.ghost);
    this.toggleAttribute('data-footer', message.footer);
  }
}

/**
 * The avatar of a message, level with the bottom of the bubble. Empty, it holds
 * the place of one.
 *
 * @element shadcn-message-avatar
 *
 * @slot - A `shadcn-avatar`, or your own picture.
 *
 * @csspart avatar - The circle behind it.
 */
@customElement('shadcn-message-avatar')
export class MessageAvatar extends MessagePart {
  static override styles = [
    hidden,
    css`
      :host {
        display: flex;
        flex-shrink: 0;
        align-self: flex-end;
      }

      /* Out of the way of the footer, to stay beside the message itself. */
      :host([data-footer]) {
        translate: 0 -2rem;
      }

      .avatar {
        display: flex;
        align-items: center;
        justify-content: center;
        min-width: 2rem;
        overflow: hidden;
        border-radius: var(--radius-full);
        background: var(--muted);
      }
    `,
  ];

  override render() {
    return html`<div part="avatar" class="avatar"><slot></slot></div>`;
  }
}

/**
 * The column of a message: header, bubbles or other content, and footer. In a
 * message with `align="end"` they sit at the end.
 *
 * @element shadcn-message-content
 *
 * @slot - What the message holds.
 *
 * @csspart content - The column.
 */
@customElement('shadcn-message-content')
export class MessageContent extends MessagePart {
  static override styles = [
    hidden,
    css`
      :host {
        display: flex;
        flex-direction: column;
        width: 100%;
        min-width: 0;
      }

      .content {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: var(--spacing-2-5);
        overflow-wrap: break-word;
      }

      :host([data-end]) ::slotted(*) {
        align-self: flex-end;
      }
    `,
  ];

  override render() {
    return html`<div part="content" class="content"><slot></slot></div>`;
  }
}

const lineStyles = css`
  :host {
    display: block;
    max-width: 100%;
    min-width: 0;
  }

  .line {
    display: flex;
    align-items: center;
    padding-inline: var(--spacing-3);
    font-size: var(--font-size-xs);
    font-weight: var(--font-medium);
    line-height: 1rem;
    color: var(--muted-foreground);
  }

  :host([data-ghost]) .line {
    padding-inline: 0;
  }
`;

/**
 * A line above the message, such as the name of the sender.
 *
 * @element shadcn-message-header
 *
 * @slot - Text.
 *
 * @csspart header - The line.
 */
@customElement('shadcn-message-header')
export class MessageHeader extends MessagePart {
  static override styles = [hidden, lineStyles];

  override render() {
    return html`<div part="header" class="line"><slot></slot></div>`;
  }
}

/**
 * A line below the message, for its state or its actions. It follows the side of
 * the message. Give each button that is only an icon an `aria-label`.
 *
 * @element shadcn-message-footer
 *
 * @slot - Text and buttons.
 *
 * @csspart footer - The line. Set `gap` here.
 */
@customElement('shadcn-message-footer')
export class MessageFooter extends MessagePart {
  static override styles = [
    hidden,
    lineStyles,
    css`
      :host([data-end]) .line {
        justify-content: flex-end;
      }
    `,
  ];

  override connectedCallback(): void {
    super.connectedCallback();
    this.message?.report(this, 'footer', true);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.message?.report(this, 'footer', false);
  }

  protected override follow(message: MessageState): void {
    super.follow(message);
    if (this.isConnected) message.report(this, 'footer', true);
  }

  override render() {
    return html`<div part="footer" class="line"><slot></slot></div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-message-group': MessageGroup;
    'shadcn-message': Message;
    'shadcn-message-avatar': MessageAvatar;
    'shadcn-message-content': MessageContent;
    'shadcn-message-header': MessageHeader;
    'shadcn-message-footer': MessageFooter;
  }
}
