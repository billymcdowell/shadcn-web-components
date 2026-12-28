import { css, html, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import '../../components/button/button.js';
import '../../components/code-block/code-block.js';
import '../../components/item/item.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { deepActiveElement, flatContains } from '../../components/_internal/focus.js';
import { fill, fillText, text } from '../reasoning/format.js';
import { wrenchIcon } from '../reasoning/icons.js';
import { AgentRow, rowStyles, type AiOpenChangeDetail, type AiStatus } from '../reasoning/row.js';

export type AiToolOpenChangeDetail = AiOpenChangeDetail;
export type AiToolApproval = 'requested' | 'approved' | 'denied';

export interface AiToolApprovalDetail {
  approved: boolean;
  /** The `value` of the tool, such as the id of the approval. */
  value: string;
}

/** A value as the code block shows it: text as it is, anything else as JSON. */
function code(value: unknown): string {
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2) ?? String(value);
  } catch {
    // A cycle, or a number too large for JSON.
    return String(value);
  }
}

const given = (value: unknown) => value !== undefined && value !== null;

/**
 * A tool call the agent makes: running a command, reading a file, searching. The
 * line says what it does with `name`, "Running pnpm test", then "Ran pnpm test"
 * or "Failed to run pnpm test". What it took and returned opens under it. Until
 * there is something to open it is a plain line, which you can wrap in a link or
 * in the trigger of a sheet or a dialog.
 *
 * With `approval="requested"` it asks before the call runs, with two buttons.
 *
 * Change the words with the label attributes: `label="Read {name}"`.
 *
 * Group it with other rows in a `shadcn-trace`.
 *
 * @element shadcn-ai-tool
 *
 * @slot input - What the call took, in place of `input`.
 * @slot output - What it returned, in place of `output`.
 * @slot icon - An icon for the tool.
 * @slot trailing-icon - An icon after the title, such as a chevron for a sheet.
 *
 * @fires {CustomEvent<AiToolOpenChangeDetail>} ai-tool-open-change - Before the
 * reader opens or closes it. Cancelable. Detail `{ open, reason }`.
 * @fires {CustomEvent<AiToolApprovalDetail>} ai-tool-approval - The reader pressed
 * Approve or Deny. Cancelable: unless refused, `approval` becomes `approved`,
 * with `status` `running`, or `denied`. Detail `{ approved, value }`.
 *
 * @csspart line - The line.
 * @csspart trigger - The line's button, once there is something to open.
 * @csspart content - The box around the input and output.
 * @csspart approval - The question and its buttons.
 */
@customElement('shadcn-ai-tool')
export class AiTool extends AgentRow {
  static override styles = [
    rowStyles,
    css`
      shadcn-trace-collapsible-content::part(content) {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-2);
      }

      shadcn-code-block-content {
        max-height: 16rem;
      }

      .row:focus {
        outline: 3px solid color-mix(in oklab, var(--ring) 50%, transparent);
      }

      shadcn-item-title {
        overflow-wrap: anywhere;
      }
    `,
  ];

  /** What the call acts on: a command, a path, a query. */
  @property({ type: String }) name = 'tool';

  /** What the call took: text, or any JSON value. */
  @property() input?: unknown;

  /** What it returned: text, or any JSON value. */
  @property() output?: unknown;

  /** Why it failed, shown in place of the output. */
  @property({ type: String }) error?: string | null;

  /** `requested` asks the reader; `approved` and `denied` are their answer. */
  @property({ type: String, reflect: true }) approval?: AiToolApproval | null;

  /** Says which request it is, in `ai-tool-approval`. */
  @property({ type: String }) value = '';

  @property({ type: String, attribute: 'running-label' }) runningLabel = 'Running {name}';

  @property({ type: String }) label = 'Ran {name}';

  @property({ type: String, attribute: 'error-label' }) errorLabel = 'Failed to run {name}';

  @property({ type: String, attribute: 'pending-label' }) pendingLabel = 'Waiting to run {name}';

  @property({ type: String, attribute: 'denied-label' }) deniedLabel = 'Denied {name}';

  /** The question asked before the call runs. */
  @property({ type: String, attribute: 'approval-label' }) approvalLabel = 'Run {name}?';

  /** More about the question, under it. */
  @property({ type: String, attribute: 'approval-description' }) approvalDescription = '';

  @property({ type: String, attribute: 'approve-label' }) approveLabel = 'Approve';

  @property({ type: String, attribute: 'deny-label' }) denyLabel = 'Deny';

  @property({ type: String, attribute: 'input-label' }) inputLabel = 'Input';

  @property({ type: String, attribute: 'output-label' }) outputLabel = 'Output';

  @property({ type: String, attribute: 'error-output-label' }) errorOutputLabel = 'Error';

  protected readonly openEvent = 'ai-tool-open-change';
  protected override readonly watches = { childList: true };

  protected override get shownStatus(): AiStatus | null | undefined {
    return this.approval === 'denied' ? undefined : this.status;
  }

  private get template(): string {
    if (this.approval === 'denied') return this.deniedLabel;
    if (this.status === 'running') return this.runningLabel;
    if (this.status === 'error') return this.errorLabel;
    if (this.status === 'pending') return this.pendingLabel;
    return this.label;
  }

  protected renderTitle() {
    return fill(this.template, { name: html`<bdi>${text(this.name)}</bdi>` });
  }

  protected override renderIcon() {
    return wrenchIcon();
  }

  protected summary(): string {
    return fillText(this.template, { name: text(this.name) });
  }

  private block(value: unknown, label: string, titled: boolean) {
    return html`<shadcn-code-block size="sm">
      ${titled
        ? html`<shadcn-code-block-header
            ><shadcn-code-block-title>${label}</shadcn-code-block-title></shadcn-code-block-header
          >`
        : nothing}
      <shadcn-code-block-content wrap label=${label} .code=${code(value)}></shadcn-code-block-content>
    </shadcn-code-block>`;
  }

  protected override renderContent() {
    if (this.approval === 'denied') return nothing;
    const inputSlot = this.hasSlotted('input');
    const outputSlot = this.hasSlotted('output');
    const failed = Boolean(this.error);
    const input = inputSlot || given(this.input);
    const output = failed || outputSlot || given(this.output);
    if (!input && !output) return nothing;
    const titled = input && output;
    return html`${inputSlot
      ? html`<slot name="input"></slot>`
      : input
        ? this.block(this.input, this.inputLabel, titled)
        : nothing}${failed
      ? this.block(this.error, this.errorOutputLabel, titled)
      : outputSlot
        ? html`<slot name="output"></slot>`
        : output
          ? this.block(this.output, this.outputLabel, titled)
          : nothing}`;
  }

  private answer(approved: boolean, press: MouseEvent): void {
    // The second press of a double click must not answer what only just appeared.
    if (this.disabled || this.approval !== 'requested' || press.detail > 1) return;
    const event = new CustomEvent<AiToolApprovalDetail>('ai-tool-approval', {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: { approved, value: this.value },
    });
    if (!this.dispatchEvent(event)) return;
    const focused = flatContains(this, deepActiveElement());
    this.approval = approved ? 'approved' : 'denied';
    if (approved) this.status = 'running';
    // The buttons are gone, so focus stays with what took their place.
    if (focused) void this.updateComplete.then(() => this.focusRow());
  }

  private focusRow(): void {
    const trigger = this.renderRoot.querySelector<HTMLElement>('shadcn-trace-collapsible-trigger');
    if (trigger) return trigger.focus();
    const row = this.renderRoot.querySelector<HTMLElement>('.row')!;
    row.tabIndex = -1;
    row.addEventListener('blur', () => row.removeAttribute('tabindex'), { once: true });
    row.focus();
  }

  private renderApproval() {
    const name = html`<bdi>${text(this.name)}</bdi>`;
    return html`<div part="approval" role="group" aria-label=${fillText(this.approvalLabel, { name: text(this.name) })}>
      <shadcn-item variant="outline" size="sm">
        <shadcn-item-media variant="icon"><slot name="icon">${wrenchIcon()}</slot></shadcn-item-media>
        <shadcn-item-content>
          <shadcn-item-title>${fill(this.approvalLabel, { name })}</shadcn-item-title>
          ${this.approvalDescription
            ? html`<shadcn-item-description>${this.approvalDescription}</shadcn-item-description>`
            : nothing}
        </shadcn-item-content>
        <shadcn-item-actions>
          <shadcn-button
            size="sm"
            variant="outline"
            ?disabled=${this.disabled}
            @click=${(event: MouseEvent) => this.answer(false, event)}
            >${this.denyLabel}</shadcn-button
          >
          <shadcn-button size="sm" ?disabled=${this.disabled} @click=${(event: MouseEvent) => this.answer(true, event)}
            >${this.approveLabel}</shadcn-button
          >
        </shadcn-item-actions>
      </shadcn-item>
    </div>`;
  }

  protected override renderBody() {
    return this.approval === 'requested' ? this.renderApproval() : html`<div class="row">${super.renderBody()}</div>`;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    // After the first render, so that the region is there before its text.
    if (changed.has('approval') && this.approval === 'requested') {
      void this.updateComplete.then(() => this.announce(fillText(this.approvalLabel, { name: text(this.name) })));
    }
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-tool': AiTool;
  }
}
