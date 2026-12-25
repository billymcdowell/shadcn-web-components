import { css, html, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import '../../components/code-block/code-block.js';
import type { TraceCollapsibleOpenChangeDetail } from '../../components/trace/trace.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { countText, fill, fillText, keyed, text } from '../reasoning/format.js';
import { circleXIcon, fileCodeIcon, layersIcon } from '../reasoning/icons.js';
import { AgentRow, rowStyles, type AiOpenChangeDetail, type AiStatus } from '../reasoning/row.js';
import { parseStackTrace, type AiParsedStackTrace, type AiStackFrame } from './parse.js';

export type AiStackTraceOpenChangeDetail = AiOpenChangeDetail;

export type AiStackTraceFrameClickDetail = AiStackFrame;

/**
 * A failed call and its stack trace. The error is the title, "Failed:
 * TypeError: …", and the line opens into the whole message and the frames. The
 * app's own frames are buttons, each firing an event, so the page decides what
 * opens. Frames of the runtime and of dependencies are folded into one line.
 *
 * Stacks as Node, Chrome, Firefox and Safari write them are read. One that has
 * no frame it can read is shown as it is. All of it stays left to right.
 *
 * Group it with other rows in a `shadcn-trace`.
 *
 * @element shadcn-ai-stack-trace
 *
 * @slot icon - An icon instead of the cross.
 *
 * @fires {CustomEvent<AiStackTraceFrameClickDetail>} ai-stack-trace-frame-click -
 * A frame was pressed. Detail `{ functionName, file, line, column, internal, raw }`.
 * @fires {CustomEvent<AiStackTraceOpenChangeDetail>} ai-stack-trace-open-change -
 * Before the reader opens or closes it. Cancelable. Detail `{ open, reason }`.
 *
 * @csspart line - The line with the error.
 * @csspart trigger - The line's button.
 * @csspart content - The box around the message and frames.
 * @csspart message - The whole message.
 * @csspart frames - The list of frames.
 */
@customElement('shadcn-ai-stack-trace')
export class AiStackTrace extends AgentRow {
  static override styles = [
    rowStyles,
    css`
      shadcn-trace-collapsible-content::part(content) {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-2);
      }

      .message,
      .notes,
      ol {
        margin: 0;
        font-family: var(--font-mono);
        font-size: var(--font-size-xs);
        line-height: 1rem;
        text-align: left;
      }

      .message,
      .notes {
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }

      .message {
        color: var(--destructive);
      }

      .notes {
        color: var(--muted-foreground);
      }

      ol {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-1);
        max-width: 100%;
        padding: var(--spacing-3);
        overflow-x: auto;
        list-style: none;
        border-radius: var(--radius-md);
        background: var(--muted);
        /* Muted text on the muted fill is under 4.5:1. */
        color: color-mix(in oklab, var(--muted-foreground) 70%, var(--foreground));
      }

      ol button {
        display: block;
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: var(--radius-sm);
        background: transparent;
        color: inherit;
        font: inherit;
        white-space: nowrap;
        cursor: pointer;
        outline: none;
      }

      ol button:hover {
        color: var(--foreground);
      }

      ol button:focus-visible {
        outline: 2px solid var(--ring);
      }

      shadcn-code-block-content {
        max-height: 16rem;
      }
    `,
  ];

  /** The text of `error.stack`. */
  @property({ type: String }) stack = '';

  /** The error's message, for a stack that does not begin with it, as Firefox's and Safari's do not. */
  @property({ type: String }) error = '';

  /** The title, with `{error}`, the first line of the message. */
  @property({ type: String }) label = 'Failed: {error}';

  /** The title when there is no message. */
  @property({ type: String, attribute: 'empty-label' }) emptyLabel = 'Failed';

  /** The title of a frame, with `{function}` and `{location}`. */
  @property({ type: String, attribute: 'frame-label' }) frameLabel = '{function} in {location}';

  /** The folded line, for any number of frames but one. */
  @property({ type: String, attribute: 'framework-label' }) frameworkLabel = '{count} framework frames';

  @property({ type: String, attribute: 'framework-one-label' }) frameworkOneLabel = '{count} framework frame';

  /** The name of the box that shows a stack as it is. */
  @property({ type: String, attribute: 'raw-label' }) rawLabel = 'Stack trace';

  protected readonly openEvent = 'ai-stack-trace-open-change';

  private parsed: AiParsedStackTrace = { message: '', frames: [], notes: [] };
  private frameworkOpen = false;

  protected override get shownStatus(): AiStatus {
    return this.status ?? 'error';
  }

  private get message(): string {
    const given = text(this.error).trim();
    // With no frame read, what was taken for the message is the whole stack.
    return this.parsed.frames.length ? this.parsed.message || given : given || this.parsed.message;
  }

  protected override renderIcon() {
    return circleXIcon();
  }

  protected renderTitle() {
    const [first] = this.message.split('\n');
    return first ? fill(this.label, { error: html`<bdi>${first}</bdi>` }) : this.emptyLabel;
  }

  private choose(frame: AiStackFrame): void {
    this.dispatchEvent(
      new CustomEvent<AiStackTraceFrameClickDetail>('ai-stack-trace-frame-click', {
        bubbles: true,
        composed: true,
        detail: { ...frame },
      }),
    );
  }

  private frameTitle(frame: AiStackFrame): string {
    const location = frame.line === undefined ? frame.file : `${frame.file}:${frame.line}`;
    if (!location) return frame.functionName ?? frame.raw;
    return frame.functionName
      ? fillText(this.frameLabel, { function: frame.functionName, location })
      : location;
  }

  private renderFrame(frame: AiStackFrame) {
    return html`<button type="button" title=${frame.raw} @click=${() => this.choose(frame)}>
      <shadcn-trace-line>
        <shadcn-trace-icon>${fileCodeIcon()}</shadcn-trace-icon>
        <shadcn-trace-title dir="ltr">${this.frameTitle(frame)}</shadcn-trace-title>
      </shadcn-trace-line>
    </button>`;
  }

  private toggleFramework(event: CustomEvent<TraceCollapsibleOpenChangeDetail>): void {
    event.stopPropagation();
    this.frameworkOpen = event.detail.open;
  }

  private renderFramework(frames: AiStackFrame[]) {
    if (!frames.length) return nothing;
    return html`<shadcn-trace-collapsible
      .open=${live(this.frameworkOpen)}
      @trace-collapsible-open-change=${this.toggleFramework}
    >
      <shadcn-trace-collapsible-trigger>
        <shadcn-trace-line>
          <shadcn-trace-icon>${layersIcon()}</shadcn-trace-icon>
          <shadcn-trace-title
            >${countText(this.locale, frames.length, this.frameworkOneLabel, this.frameworkLabel)}</shadcn-trace-title
          >
        </shadcn-trace-line>
      </shadcn-trace-collapsible-trigger>
      <shadcn-trace-collapsible-content>
        <ol dir="ltr">
          ${repeat(
            keyed(frames, (frame) => frame.raw),
            ({ key }) => key,
            ({ item }) => html`<li><button type="button" @click=${() => this.choose(item)}>${item.raw}</button></li>`,
          )}
        </ol>
      </shadcn-trace-collapsible-content>
    </shadcn-trace-collapsible>`;
  }

  protected override renderContent() {
    const { frames, notes } = this.parsed;
    const stack = text(this.stack);
    const message = this.message;
    if (!message && !stack.trim()) return nothing;
    if (!frames.length) {
      // Nothing to read in it, so it is shown as it came.
      return stack.trim()
        ? html`<shadcn-code-block size="sm" variant="destructive"
            ><shadcn-code-block-content wrap label=${this.rawLabel} .code=${stack}></shadcn-code-block-content
          ></shadcn-code-block>`
        : html`<p part="message" class="message" dir="ltr">${message}</p>`;
    }
    const own = frames.filter((frame) => !frame.internal);
    return html`${message ? html`<p part="message" class="message" dir="ltr">${message}</p>` : nothing}
      <shadcn-trace part="frames"
        >${repeat(
          keyed(own, (frame) => frame.raw),
          ({ key }) => key,
          ({ item }) => this.renderFrame(item),
        )}${this.renderFramework(frames.filter((frame) => frame.internal))}</shadcn-trace
      >
      ${notes.length ? html`<p class="notes" dir="ltr">${notes.join('\n')}</p>` : nothing}`;
  }

  protected summary(): string {
    const [first] = this.message.split('\n');
    return first ? fillText(this.label, { error: first }) : this.emptyLabel;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has('stack')) this.parsed = parseStackTrace(text(this.stack));
    super.willUpdate(changed);
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-stack-trace': AiStackTrace;
  }
}
