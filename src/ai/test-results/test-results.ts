import { css, html, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import '../../components/code-block/code-block.js';
import type { TraceCollapsibleOpenChangeDetail } from '../../components/trace/trace.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { checkIcon, xIcon } from '../../components/_internal/icons.js';
import {
  countText,
  fill,
  fillText,
  formatDuration,
  formatList,
  keyed,
  objects,
  seconds,
  text,
} from '../reasoning/format.js';
import { circleDashedIcon, circleIcon, fileCodeIcon, flaskConicalIcon } from '../reasoning/icons.js';
import { AgentRow, rowStyles, statusIcon, type AiOpenChangeDetail, type AiStatus } from '../reasoning/row.js';

export type AiTestResultsOpenChangeDetail = AiOpenChangeDetail;
export type AiTestStatus = 'passed' | 'failed' | 'skipped' | 'running' | 'pending';

export interface AiTestResult {
  name: string;
  /** Without one the test is pending. */
  status?: AiTestStatus;
  /** A failed test with one opens to show it. */
  error?: string;
  /** How long it took, in seconds. */
  duration?: number;
  /** Shows the error from the start. */
  open?: boolean;
  /** Keeps the row when the results are sent again. */
  id?: string;
}

export interface AiTestSuite {
  /** Such as the file. Without one its tests are listed on their own. */
  name?: string;
  tests: AiTestResult[];
  /** Whether its tests show from the start. Without it a suite with a failure is open. */
  open?: boolean;
  id?: string;
}

interface Counts {
  total: number;
  failed: number;
  skipped: number;
}

const known: AiTestStatus[] = ['passed', 'failed', 'skipped', 'running'];
const statusOf = (test: AiTestResult): AiTestStatus => (known.includes(test.status!) ? test.status! : 'pending');
const testsOf = (suite: AiTestSuite): AiTestResult[] => objects<AiTestResult>(suite.tests);

function count(tests: AiTestResult[]): Counts {
  return {
    total: tests.length,
    failed: tests.filter((test) => statusOf(test) === 'failed').length,
    skipped: tests.filter((test) => statusOf(test) === 'skipped').length,
  };
}

/**
 * A test run by the agent: a line that counts what ran, failed and was skipped,
 * opening into the suites, their tests, and the error of each failure. The
 * counts come from the tests given, so they always agree with the list. Send the
 * whole list each time: what the reader opened stays.
 *
 * A failure marks the run as failed and opens it, unless the reader has closed it
 * themselves.
 *
 * Group it with other rows in a `shadcn-trace`.
 *
 * @element shadcn-ai-test-results
 *
 * @slot icon - An icon instead of the flask.
 *
 * @fires {CustomEvent<AiTestResultsOpenChangeDetail>} ai-test-results-open-change -
 * Before it opens or closes. Cancelable. Detail `{ open, reason }`.
 *
 * @csspart line - The line with the counts.
 * @csspart trigger - The line's button, once there are results.
 * @csspart content - The box around the suites.
 */
@customElement('shadcn-ai-test-results')
export class AiTestResults extends AgentRow {
  static override styles = [
    rowStyles,
    css`
      shadcn-code-block-content {
        max-height: 16rem;
      }
    `,
  ];

  /** The suites, each with its tests. */
  @property({ type: Array }) suites?: AiTestSuite[] | null;

  /** The command that runs the tests. */
  @property({ type: String }) command = 'tests';

  /** How long the run took, in seconds. */
  @property({ type: Number }) duration?: number | null;

  /** The title once run, with `{counts}`. */
  @property({ type: String }) label = 'Ran {counts}';

  @property({ type: String, attribute: 'running-label' }) runningLabel = 'Running {command}';

  /** The title when it failed and gave no tests. */
  @property({ type: String, attribute: 'error-label' }) errorLabel = 'Failed to run {command}';

  @property({ type: String, attribute: 'pending-label' }) pendingLabel = 'Waiting to run {command}';

  @property({ type: String, attribute: 'test-label' }) testLabel = '{count} test';

  @property({ type: String, attribute: 'tests-label' }) testsLabel = '{count} tests';

  @property({ type: String, attribute: 'failed-label' }) failedLabel = '{count} failed';

  @property({ type: String, attribute: 'skipped-label' }) skippedLabel = '{count} skipped';

  /** The title of a suite, with `{name}` and `{counts}`. */
  @property({ type: String, attribute: 'suite-label' }) suiteLabel = '{name}, {counts}';

  /** The title of a skipped test, with `{name}`. */
  @property({ type: String, attribute: 'skipped-test-label' }) skippedTestLabel = 'Skipped {name}';

  /** Read before a test that passed. */
  @property({ type: String, attribute: 'passed-test-label' }) passedTestLabel = 'Passed:';

  @property({ type: String, attribute: 'failed-test-label' }) failedTestLabel = 'Failed:';

  @property({ type: String, attribute: 'running-test-label' }) runningTestLabel = 'Running:';

  @property({ type: String, attribute: 'pending-test-label' }) pendingTestLabel = 'Waiting:';

  /** The name of the box with a failure's error. */
  @property({ type: String, attribute: 'output-label' }) outputLabel = 'Error';

  protected readonly openEvent = 'ai-test-results-open-change';

  /** What the reader opened or closed, by suite and test. */
  private readonly chosen = new Map<string, boolean>();
  private opened = false;

  private get list(): AiTestSuite[] {
    return objects<AiTestSuite>(this.suites);
  }

  private get counts(): Counts {
    return count(this.list.flatMap(testsOf));
  }

  private describeCounts({ total, failed, skipped }: Counts): string {
    const counted = (amount: number, template: string) => countText(this.locale, amount, template, template);
    return formatList(this.locale, [
      countText(this.locale, total, this.testLabel, this.testsLabel),
      ...(failed ? [counted(failed, this.failedLabel)] : []),
      ...(skipped ? [counted(skipped, this.skippedLabel)] : []),
    ]);
  }

  protected override get shownStatus(): AiStatus | null | undefined {
    if (this.status === 'running' || this.status === 'pending') return this.status;
    return this.counts.failed ? 'error' : this.status;
  }

  private get template(): string {
    if (this.status === 'running') return this.runningLabel;
    if (this.status === 'pending') return this.pendingLabel;
    return this.status === 'error' && !this.counts.total ? this.errorLabel : this.label;
  }

  private get values() {
    return { command: text(this.command), counts: this.describeCounts(this.counts) };
  }

  protected override renderIcon() {
    return flaskConicalIcon();
  }

  protected renderTitle() {
    const { command, counts } = this.values;
    return fill(this.template, { command: html`<bdi>${command}</bdi>`, counts });
  }

  protected override renderDescription() {
    const duration = seconds(this.duration);
    return duration === undefined ? nothing : formatDuration(this.locale, duration);
  }

  private choose(key: string, event: CustomEvent<TraceCollapsibleOpenChangeDetail>): void {
    // Its suite's and the element's handlers are further out.
    event.stopPropagation();
    this.chosen.set(key, event.detail.open);
  }

  private renderTest(test: AiTestResult, key: string) {
    const given = statusOf(test);
    // A test said to be running is not while the run has stopped.
    const status = given === 'running' && this.status !== 'running' ? 'pending' : given;
    const name = text(test.name);
    const [icon, said] =
      status === 'passed'
        ? [checkIcon(), this.passedTestLabel]
        : status === 'failed'
          ? [xIcon(), this.failedTestLabel]
          : status === 'skipped'
            ? [circleDashedIcon(), '']
            : status === 'running'
              ? [statusIcon('running'), this.runningTestLabel]
              : [circleIcon(), this.pendingTestLabel];
    const duration = seconds(test.duration);
    const line = html`<shadcn-trace-line
      status=${status === 'failed' ? 'error' : status === 'running' || status === 'pending' ? status : nothing}
    >
      <shadcn-trace-icon>${icon}</shadcn-trace-icon>
      <shadcn-trace-title
        >${said ? html`<span class="sr-only">${said} </span>` : nothing}${status === 'skipped'
          ? fill(this.skippedTestLabel, { name })
          : name}</shadcn-trace-title
      >
      ${duration === undefined
        ? nothing
        : html`<shadcn-trace-description>${formatDuration(this.locale, duration)}</shadcn-trace-description>`}
    </shadcn-trace-line>`;
    const error = status === 'failed' ? text(test.error) : '';
    if (!error) return line;
    return html`<shadcn-trace-collapsible
      .open=${live(this.chosen.get(key) ?? test.open === true)}
      ?disabled=${this.disabled}
      @trace-collapsible-open-change=${(event: CustomEvent<TraceCollapsibleOpenChangeDetail>) =>
        this.choose(key, event)}
    >
      <shadcn-trace-collapsible-trigger>${line}</shadcn-trace-collapsible-trigger>
      <shadcn-trace-collapsible-content>
        <shadcn-code-block size="sm"
          ><shadcn-code-block-content wrap label=${this.outputLabel} .code=${error}></shadcn-code-block-content
        ></shadcn-code-block>
      </shadcn-trace-collapsible-content>
    </shadcn-trace-collapsible>`;
  }

  private renderTests(suite: AiTestSuite, suiteKey: string) {
    return repeat(
      keyed(testsOf(suite), (test) => text(test.id) || text(test.name)),
      ({ key }) => key,
      ({ item, key }) => this.renderTest(item, JSON.stringify([suiteKey, key])),
    );
  }

  private renderSuite(suite: AiTestSuite, key: string) {
    const name = text(suite.name);
    if (!name) return this.renderTests(suite, key);
    const counts = count(testsOf(suite));
    const running =
      this.status === 'running' && testsOf(suite).some((test) => statusOf(test) === 'running');
    const chosen = JSON.stringify([key]);
    return html`<shadcn-trace-collapsible
      .open=${live(this.chosen.get(chosen) ?? suite.open ?? counts.failed > 0)}
      ?disabled=${this.disabled}
      @trace-collapsible-open-change=${(event: CustomEvent<TraceCollapsibleOpenChangeDetail>) =>
        this.choose(chosen, event)}
    >
      <shadcn-trace-collapsible-trigger>
        <shadcn-trace-line status=${counts.failed ? 'error' : running ? 'running' : nothing}>
          <shadcn-trace-icon>${fileCodeIcon()}</shadcn-trace-icon>
          <shadcn-trace-title
            >${fill(this.suiteLabel, {
              name: html`<bdi>${name}</bdi>`,
              counts: this.describeCounts(counts),
            })}</shadcn-trace-title
          >
        </shadcn-trace-line>
      </shadcn-trace-collapsible-trigger>
      <shadcn-trace-collapsible-content>
        <shadcn-trace>${this.renderTests(suite, key)}</shadcn-trace>
      </shadcn-trace-collapsible-content>
    </shadcn-trace-collapsible>`;
  }

  protected override renderContent() {
    const list = this.list;
    if (!list.some((suite) => text(suite.name) || testsOf(suite).length)) return nothing;
    return html`<shadcn-trace
      >${repeat(
        keyed(list, (suite) => text(suite.id) || text(suite.name)),
        ({ key }) => key,
        ({ item, key }) => this.renderSuite(item, key),
      )}</shadcn-trace
    >`;
  }

  protected summary(): string {
    return fillText(this.template, this.values);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (this.opened || !this.counts.failed) return;
    this.opened = true;
    this.openItself(true);
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-test-results': AiTestResults;
  }
}
