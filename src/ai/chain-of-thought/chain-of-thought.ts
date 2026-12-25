import { css, html, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { countText, formatList } from '../reasoning/format.js';
import { AgentRow, rowStyles, type AiOpenChangeDetail, type AiStatus } from '../reasoning/row.js';

export type AiChainOfThoughtOpenChangeDetail = AiOpenChangeDetail;

/** The status of a step: an AI element's, else that of its own line. */
function statusOf(step: Element): string | null | undefined {
  return (
    step.getAttribute('data-status') ??
    step.getAttribute('status') ??
    step.querySelector('shadcn-trace-line')?.getAttribute('status')
  );
}

/**
 * A summary of the steps an agent took, such as "Researched in 3 steps", that
 * opens into them. It opens while `status` is `running` and closes when it is
 * done, until the reader has opened or closed it themselves.
 *
 * Put a `shadcn-trace` of the steps inside: lines, collapsible lines, links
 * around lines and other AI elements. The summary counts them, and counts those
 * that failed, from their `status`.
 *
 * Group it with other rows in a `shadcn-trace`.
 *
 * @element shadcn-ai-chain-of-thought
 *
 * @slot - A `shadcn-trace` with the steps, or anything else.
 * @slot icon - An icon instead of the one that shows the status.
 *
 * @fires {CustomEvent<AiChainOfThoughtOpenChangeDetail>} ai-chain-of-thought-open-change -
 * Before it opens or closes, by the reader or with the status. Cancelable.
 * Detail `{ open, reason }`.
 *
 * @csspart line - The summary's line.
 * @csspart trigger - The summary's button, once there are steps.
 * @csspart content - The box around the steps.
 */
@customElement('shadcn-ai-chain-of-thought')
export class AiChainOfThought extends AgentRow {
  static override styles = [
    rowStyles,
    css`
      shadcn-trace-collapsible-content::part(content) {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-2);
      }
    `,
  ];

  /** The title once done, for any number of steps but one. */
  @property({ type: String }) label = 'Researched in {count} steps';

  @property({ type: String, attribute: 'one-label' }) oneLabel = 'Researched in {count} step';

  /** Added to the title when steps failed. */
  @property({ type: String, attribute: 'failed-label' }) failedLabel = '{count} failed';

  @property({ type: String, attribute: 'running-label' }) runningLabel = 'Researching';

  /** The title when `status` is `error` and no step says it failed. */
  @property({ type: String, attribute: 'error-label' }) errorLabel = 'Research failed';

  @property({ type: String, attribute: 'pending-label' }) pendingLabel = 'Waiting to research';

  protected readonly openEvent = 'ai-chain-of-thought-open-change';
  protected override readonly followsStatus = true;
  protected override readonly watches = {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['status', 'data-status', 'slot'],
  };

  /** The steps: the lines of a trace put inside, and anything else beside it. */
  private get steps(): Element[] {
    return [...this.children]
      .filter((child) => !child.slot)
      .flatMap((child) => (child.localName === 'shadcn-trace' ? [...child.children] : [child]))
      .filter((step) => !step.matches('script, style, template'));
  }

  private get failed(): number {
    return this.steps.filter((step) => statusOf(step) === 'error').length;
  }

  protected override get shownStatus(): AiStatus | null | undefined {
    return this.status ?? (this.failed ? 'error' : undefined);
  }

  private get heading(): string {
    if (this.status === 'running') return this.runningLabel;
    if (this.status === 'pending') return this.pendingLabel;
    const { failed } = this;
    if (this.status === 'error' && !failed) return this.errorLabel;
    const done = countText(this.locale, this.steps.length, this.oneLabel, this.label);
    if (!failed) return done;
    return formatList(this.locale, [done, countText(this.locale, failed, this.failedLabel, this.failedLabel)]);
  }

  protected renderTitle() {
    return this.heading;
  }

  protected override renderContent() {
    return this.hasSlotted() ? html`<slot></slot>` : nothing;
  }

  protected summary(): string {
    return this.heading;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-chain-of-thought': AiChainOfThought;
  }
}
