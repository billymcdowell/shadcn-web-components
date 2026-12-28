import { css, html, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import '../../components/code-block/code-block.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { fill, fillText, formatNumber, text } from '../reasoning/format.js';
import { terminalIcon } from '../reasoning/icons.js';
import { AgentRow, rowStyles, type AiOpenChangeDetail, type AiStatus } from '../reasoning/row.js';
import { ansiHighlighter, cleanOutput, stripColors } from './ansi.js';

export type AiTerminalOpenChangeDetail = AiOpenChangeDetail;

const atEnd = (box: Element): boolean => box.scrollHeight - box.scrollTop - box.clientHeight <= 2;

/**
 * A shell command the agent runs: the command on the line, and its output under
 * it as it streams. The line opens when the first output of a running command
 * arrives. While the command runs, the output follows its end, unless the reader
 * has scrolled up; scrolling back to the end follows again.
 *
 * ANSI colour codes are shown as colours. Other escape codes are left out, and a
 * carriage return starts the line again, as a progress bar expects. The output is
 * only ever shown as text. It stays left to right.
 *
 * An `exit-code` other than 0 marks the command as failed.
 *
 * Group it with other rows in a `shadcn-trace`.
 *
 * @element shadcn-ai-terminal
 *
 * @slot actions - Buttons over the output, such as a
 * `shadcn-code-block-copy-button`.
 * @slot icon - An icon instead of the terminal.
 *
 * @fires {CustomEvent<AiTerminalOpenChangeDetail>} ai-terminal-open-change -
 * Before it opens or closes. Cancelable. Detail `{ open, reason }`.
 *
 * @csspart line - The command's line.
 * @csspart trigger - The line's button, once there is output.
 * @csspart content - The box around the output.
 * @csspart code-block - The box of the output.
 *
 * @cssproperty [--ansi-red] - Each of the sixteen colours, such as
 * `--ansi-green` or `--ansi-bright-blue`, for both themes.
 */
@customElement('shadcn-ai-terminal')
export class AiTerminal extends AgentRow {
  static override styles = [
    rowStyles,
    css`
      shadcn-code-block-content {
        max-height: 16rem;
      }
    `,
  ];

  /** The command that was run. */
  @property({ type: String }) command = 'the command';

  /** All the output so far, with its ANSI codes. */
  @property({ type: String }) output = '';

  /** What the command exited with, once it has. */
  @property({ type: Number, attribute: 'exit-code' }) exitCode?: number | null;

  @property({ type: String }) label = 'Ran {command}';

  @property({ type: String, attribute: 'running-label' }) runningLabel = 'Running {command}';

  /** The title when the exit code is not 0. */
  @property({ type: String, attribute: 'exit-label' }) exitLabel = '{command} exited with code {code}';

  /** The title when it failed without an exit code. */
  @property({ type: String, attribute: 'error-label' }) errorLabel = 'Failed to run {command}';

  @property({ type: String, attribute: 'pending-label' }) pendingLabel = 'Waiting to run {command}';

  /** The name of the box of output. */
  @property({ type: String, attribute: 'output-label' }) outputLabel = 'Output';

  protected readonly openEvent = 'ai-terminal-open-change';
  protected override readonly watches = { childList: true };

  private cleaned = '';
  private shown = false;
  private hasRun = false;
  private opened = false;

  private box?: HTMLPreElement;
  private following = true;
  private lastTop = 0;
  private sizes?: ResizeObserver;

  private get failedCode(): number | undefined {
    const code = this.exitCode;
    return typeof code === 'number' && Number.isFinite(code) && code !== 0 ? code : undefined;
  }

  protected override get shownStatus(): AiStatus | null | undefined {
    if (this.status === 'running') return 'running';
    return this.failedCode === undefined ? this.status : 'error';
  }

  private get template(): string {
    const status = this.shownStatus;
    if (status === 'running') return this.runningLabel;
    if (status === 'pending') return this.pendingLabel;
    if (status !== 'error') return this.label;
    return this.failedCode === undefined ? this.errorLabel : this.exitLabel;
  }

  private get values() {
    const code = this.failedCode;
    return { command: text(this.command), code: code === undefined ? '' : formatNumber(this.locale, code) };
  }

  protected override renderIcon() {
    return terminalIcon();
  }

  protected renderTitle() {
    const { command, code } = this.values;
    return fill(this.template, { command: html`<bdi dir="ltr">${command}</bdi>`, code });
  }

  protected override renderContent() {
    if (!this.shown) return nothing;
    return html`<shadcn-code-block size="sm" exportparts="code-block">
      ${this.hasSlotted('actions')
        ? html`<shadcn-code-block-actions><slot name="actions"></slot></shadcn-code-block-actions>`
        : nothing}
      <shadcn-code-block-content
        wrap
        language="ansi"
        label=${this.outputLabel}
        .highlighter=${ansiHighlighter}
        .code=${this.cleaned}
      ></shadcn-code-block-content>
    </shadcn-code-block>`;
  }

  protected summary(): string {
    return fillText(this.template, this.values);
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has('output')) {
      this.cleaned = cleanOutput(text(this.output));
      this.shown = stripColors(this.cleaned) !== '';
    }
    super.willUpdate(changed);
    if (this.status !== 'running') return;
    this.hasRun = true;
    if (this.shown && !this.opened) {
      this.opened = true;
      this.openItself(true);
    }
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const content = this.renderRoot.querySelector('shadcn-code-block-content');
    // It draws its box in its own turn.
    if (content) void content.updateComplete.then(() => this.watch(content.shadowRoot!.querySelector('pre')!));
  }

  override disconnectedCallback(): void {
    this.sizes?.disconnect();
    this.box = undefined;
    super.disconnectedCallback();
  }

  /** Code Block has no way to ask it to follow its end, so its box is scrolled from here. */
  private watch(box: HTMLPreElement): void {
    if (box === this.box || !this.isConnected) return;
    this.box = box;
    this.following = true;
    this.lastTop = 0;
    this.sizes?.disconnect();
    this.sizes = new ResizeObserver(() => this.follow());
    // The box, for when it is opened, and the code, for when it grows.
    this.sizes.observe(box);
    this.sizes.observe(box.firstElementChild!);
    box.addEventListener('scroll', this.onScroll, { passive: true });
  }

  private readonly onScroll = (): void => {
    const box = this.box;
    if (!box) return;
    if (atEnd(box)) this.following = true;
    else if (box.scrollTop < this.lastTop) this.following = false;
    this.lastTop = box.scrollTop;
  };

  /** Keeps the end in sight. Output that was already whole when it was shown starts at the top. */
  private follow(): void {
    const box = this.box;
    if (!box || !this.hasRun) return;
    // Scrolled up, and the event for it has not come yet.
    if (box.scrollTop < this.lastTop && !atEnd(box)) this.following = false;
    if (this.following) box.scrollTop = box.scrollHeight;
    this.lastTop = box.scrollTop;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-terminal': AiTerminal;
  }
}
