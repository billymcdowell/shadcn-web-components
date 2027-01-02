import { css, html, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { isRtl } from '../_internal/direction.js';
import { FormControl, type FormValue } from '../_internal/form-control.js';
import { inlineStyle } from '../_internal/inline-style.js';
import { mirrorAttribute, NamingController } from '../_internal/naming.js';
import { printedStyle } from '../_internal/state-styles.js';

export type SliderOrientation = 'horizontal' | 'vertical';

/** A number, a list of numbers, or either written as text such as `20,80`. */
export type SliderValueInput = number | readonly number[] | string;

export interface SliderChangeDetail {
  value: number | number[];
}

/** The numbers in `value`, or `null` if it holds none. */
function numbers(value: SliderValueInput | null | undefined): number[] | null {
  const list =
    typeof value === 'string'
      ? value.replace(/[[\]]/g, ' ').split(/[\s,]+/).filter(Boolean).map(Number)
      : [value ?? NaN].flat().map(Number);
  const finite = list.filter(Number.isFinite);
  return finite.length ? finite : null;
}

const decimals = (number: number): number => {
  const [digits, exponent = '0'] = String(number).split('e');
  return Math.max(0, (digits.split('.')[1]?.length ?? 0) - Number(exponent));
};

interface Drag {
  pointer: number;
  /** The thumb being moved. Unknown while several lie where the press was. */
  thumb: number | null;
  near: number[];
  start: number[];
}

/**
 * A slider with one thumb or several. It takes part in forms: each value is
 * submitted under `name`, and a reset returns to the `value` attribute.
 *
 * `value` is a number, or a list for several thumbs: `value="20,80"`, or an
 * array from a script. Values are kept between `min` and `max` and on a step,
 * and thumbs do not pass each other.
 *
 * Each thumb is a native range input: a slider with a name, a value and, with
 * `getValueText`, a value text. Name the slider with a `<label>`, a
 * `shadcn-label`, `aria-label` or `aria-labelledby`, and each of several thumbs
 * with `thumb-labels`. The arrow keys move one step, following the text
 * direction, Page Up and Page Down or Shift and an arrow a tenth of the range,
 * and Home and End go to the ends.
 *
 * @element shadcn-slider
 *
 * @fires input - The native event, as the value changes.
 * @fires change - The native event, when the user settles on a value.
 * @fires {CustomEvent<SliderChangeDetail>} slider-change - Deprecated: use `input`.
 *
 * @csspart slider - The area that takes presses, around the track and thumbs.
 * @csspart track - The line.
 * @csspart range - The filled part of the line.
 * @csspart thumb - Each thumb.
 *
 * @cssprop --slider-track-bg - Track background: a color or a gradient
 * @cssprop --slider-range-bg - Range background: a color or a gradient
 * @cssprop --slider-thumb-bg - Thumb background: a color or a gradient
 */
@customElement('shadcn-slider')
export class Slider extends FormControl {
  static styles = css`
    /* A width of its own, or a row that fits its content would leave it none. */
    :host {
      display: block;
      width: 100%;
    }

    :host([orientation='vertical']) {
      display: inline-flex;
      flex-direction: column;
      width: auto;
      height: 100%;
      min-height: 10rem;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    .slider {
      --_thumb: 0.75rem;
      position: relative;
      display: flex;
      align-items: center;
      width: 100%;
      height: var(--_thumb);
      touch-action: pan-y;
      -webkit-user-select: none;
      user-select: none;
    }

    .vertical {
      flex: 1;
      flex-direction: column;
      width: var(--_thumb);
      height: auto;
      touch-action: pan-x;
    }

    .track {
      position: relative;
      overflow: hidden;
      width: 100%;
      height: var(--spacing-1);
      border-radius: var(--radius-full);
      background: var(--slider-track-bg, var(--muted));
      ${printedStyle}
    }

    .vertical .track {
      flex: 1;
      width: var(--spacing-1);
      height: auto;
    }

    .range {
      position: absolute;
      height: 100%;
      background: var(--slider-range-bg, var(--primary));
    }

    .vertical .range {
      width: 100%;
      height: auto;
    }

    .thumb {
      position: absolute;
      box-sizing: border-box;
      top: 0;
      width: var(--_thumb);
      height: var(--_thumb);
      border: 1px solid var(--ring);
      border-radius: var(--radius-full);
      background: var(--slider-thumb-bg, white);
      transition: box-shadow var(--transition-fast);
    }

    .vertical .thumb {
      top: auto;
      inset-inline-start: 0;
    }

    /* A thumb is small, so it takes presses from around itself too. */
    .thumb::after {
      content: '';
      position: absolute;
      inset: calc(-1 * var(--spacing-2));
    }

    .thumb:hover,
    .thumb:active,
    .thumb:has(:focus-visible),
    .thumb.dragged {
      outline: 2px solid transparent;
      box-shadow: 0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent);
    }

    /* The semantics, the keyboard focus and what assistive technology adjusts. */
    input {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      margin: 0;
      opacity: 0;
      pointer-events: none;
    }

    .slider[aria-invalid='true'] .thumb,
    input[aria-invalid='true'] {
      border-color: var(--destructive);
    }

    .disabled {
      opacity: 0.5;
    }

    .disabled .thumb {
      box-shadow: none;
    }

    @media (forced-colors: active) {
      .track {
        outline: 1px solid CanvasText;
      }

      .range,
      .thumb {
        forced-color-adjust: none;
        background-color: Highlight;
      }
    }
  `;

  private _values: number[] | null = null;
  private _drag?: Drag;
  private readonly _namers: NamingController[] = [];

  /** The lowest value */
  @property({ type: Number }) min = 0;

  /** The highest value */
  @property({ type: Number }) max = 100;

  /** The distance between allowed values, counted from `min` */
  @property({ type: Number }) step = 1;

  /** Which way it lies. A vertical slider rises from the bottom. */
  @property({ type: String, reflect: true }) orientation: SliderOrientation = 'horizontal';

  /**
   * A name for each thumb, such as `Lowest price` and `Highest price`. The
   * attribute separates them with commas.
   */
  @property({
    attribute: 'thumb-labels',
    converter: { fromAttribute: (value) => value?.split(',').map((label) => label.trim()) ?? [] },
  })
  thumbLabels: string[] = [];

  /** Gives each thumb the text that is read for its value, such as `30 percent`. */
  @property({ attribute: false }) getValueText?: (value: number, thumb: number) => string;

  /**
   * The value, or with several thumbs the list of values. The `value` attribute
   * is what a form reset goes back to.
   */
  @property({ type: String })
  get value(): number | number[] {
    const values = this.values;
    return values.length === 1 ? values[0] : values;
  }

  set value(value: SliderValueInput) {
    this._values = numbers(value);
    this.requestUpdate('value');
    this.syncForm();
  }

  /** The values as a list, lowest first, whatever the number of thumbs. */
  get values(): number[] {
    // Worked out on reading, so that `min`, `max` and `step` can be set in any order.
    const values = this._values ?? [(this.min + this.max) / 2];
    return values.map((value) => this.snap(value)).sort((a, b) => a - b);
  }

  private snap(value: number): number {
    const step = this.step > 0 ? this.step : 1;
    const clamped = Math.min(this.max, Math.max(this.min, value));
    let snapped = this.min + Math.round((clamped - this.min) / step) * step;
    // As a native range does, the highest value is the last step that fits.
    if (snapped > this.max + step * 1e-9) snapped -= step;
    return Number(Math.max(this.min, snapped).toFixed(Math.max(decimals(step), decimals(this.min))));
  }

  /** Whether the thumbs are named apart from the slider, which is then a group. */
  private get isGroup(): boolean {
    return this.values.length > 1 || this.thumbLabels.length > 0;
  }

  private get inputs(): HTMLInputElement[] {
    return [...(this.renderRoot?.querySelectorAll('input') ?? [])];
  }

  private get area(): HTMLElement | null {
    return this.renderRoot?.querySelector('.slider') ?? null;
  }

  protected get control(): HTMLElement | null {
    return this.isGroup ? this.area : (this.inputs[0] ?? this.area);
  }

  protected override get validityAnchor(): HTMLElement | null {
    return this.inputs[0] ?? null;
  }

  protected formValue(): FormValue {
    const values = this.values.map(String);
    if (values.length === 1) return values[0];
    if (!this.name) return null;
    const data = new FormData();
    for (const value of values) data.append(this.name, value);
    return data;
  }

  protected override formState(): FormValue {
    return this.values.join(',');
  }

  protected writeControl(): void {
    const values = this.values;
    this.inputs.forEach((input, index) => {
      if (index >= values.length) return;
      // Each input is bounded by its neighbours, so that nothing moves it past them.
      input.min = String(index ? values[index - 1] : this.min);
      input.max = String(index < values.length - 1 ? values[index + 1] : this.max);
      input.step = String(this.step > 0 ? this.step : 1);
      input.value = String(values[index]);
    });
  }

  protected readControl(): void {}

  protected resetValue(): void {
    this.value = this.getAttribute('value') ?? [];
  }

  protected restoreValue(state: FormValue): void {
    if (typeof state === 'string') this.value = state;
  }

  protected override userInput(): void {
    const detail: SliderChangeDetail = { value: this.value };
    this.dispatchEvent(new CustomEvent('slider-change', { bubbles: true, composed: true, detail }));
  }

  /** Moves one thumb for the user, stopping at its neighbours. */
  private move(thumb: number, value: number): boolean {
    const values = this.values;
    const low = thumb ? values[thumb - 1] : this.min;
    const high = thumb < values.length - 1 ? values[thumb + 1] : this.max;
    const next = this.snap(Math.min(high, Math.max(low, value)));
    if (next === values[thumb]) return false;
    values[thumb] = next;
    this._values = values;
    this.requestUpdate('value');
    this.commitUserInput();
    return true;
  }

  override focus(options?: FocusOptions): void {
    this.inputs[0]?.focus(options);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    for (let index = this._namers.length; index < this.values.length; index += 1) {
      this._namers.push(
        new NamingController(this, {
          target: () => (this.isGroup && !this.thumbLabels[index] ? this.inputs[index] : null),
        }),
      );
    }
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const values = this.values;
    this.inputs.forEach((input, index) => {
      if (this.isGroup && this.thumbLabels[index]) mirrorAttribute(input, 'aria-label', this.thumbLabels[index]);
      mirrorAttribute(input, 'aria-valuetext', this.getValueText?.(values[index], index) ?? null);
      mirrorAttribute(input, 'aria-invalid', this.getAttribute('aria-invalid'));
    });
  }

  // The click is a label's, which moves focus to a thumb; the keys are on the thumbs.
  /* eslint-disable lit-a11y/click-events-have-key-events */
  override render() {
    const values = this.values;
    const vertical = this.orientation === 'vertical';
    const span = this.max - this.min;
    const fraction = (value: number) => (span > 0 ? (value - this.min) / span : 0);
    // A thumb stays inside the track, so its centre travels that much less.
    const centre = (value: number) => `calc((100% - var(--_thumb)) * ${fraction(value)} + var(--_thumb) / 2)`;
    const from = values.length > 1 ? centre(values[0]) : '0px';
    const to = centre(values[values.length - 1]);
    const start = vertical ? 'inset-block-end' : 'inset-inline-start';
    const size = vertical ? 'height' : 'width';

    return html`<div
      part="slider"
      class=${['slider', vertical ? 'vertical' : '', this.isDisabled ? 'disabled' : ''].join(' ')}
      role=${this.isGroup ? 'group' : nothing}
      @pointerdown=${this.handlePointerDown}
      @pointermove=${this.handlePointerMove}
      @pointerup=${this.endDrag}
      @lostpointercapture=${this.endDrag}
      @pointercancel=${this.cancelDrag}
      @click=${this.handleClick}
    >
      <div part="track" class="track">
        <div part="range" class="range" style=${inlineStyle({ [start]: from, [size]: `calc(${to} - ${from})` })}></div>
      </div>
      ${values.map(
        (value, index) => html`<span
          part="thumb"
          class="thumb"
          data-thumb=${index}
          style=${inlineStyle({ [start]: `calc((100% - var(--_thumb)) * ${fraction(value)})` })}
          ><input
            type="range"
            aria-orientation=${vertical ? 'vertical' : 'horizontal'}
            ?disabled=${this.isDisabled}
            @keydown=${(event: KeyboardEvent) => this.handleKeydown(event, index)}
            @input=${(event: Event) => this.handleNativeInput(event, index)}
            @change=${this.handleNativeChange}
        /></span>`,
      )}
    </div>`;
  }

  /* eslint-enable lit-a11y/click-events-have-key-events */

  private handleKeydown(event: KeyboardEvent, thumb: number): void {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const step = this.step > 0 ? this.step : 1;
    const large = Math.max(step, Math.round((this.max - this.min) / 10 / step) * step);
    const arrow = event.shiftKey ? large : step;
    const forward = isRtl(this) ? -arrow : arrow;
    const value = this.values[thumb];
    const next = {
      ArrowUp: value + arrow,
      ArrowDown: value - arrow,
      ArrowRight: value + forward,
      ArrowLeft: value - forward,
      PageUp: value + large,
      PageDown: value - large,
      Home: this.min,
      End: this.max,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    if (this.move(thumb, next)) this.commitUserCommit();
  }

  // Assistive technology adjusts the native input itself. The slider speaks for
  // it, so its own events end here.
  private handleNativeInput(event: Event, thumb: number): void {
    event.stopPropagation();
    if (!this.move(thumb, (event.target as HTMLInputElement).valueAsNumber)) this.writeControl();
  }

  private handleNativeChange(event: Event): void {
    event.stopPropagation();
    this.commitUserCommit();
  }

  private valueAt(event: PointerEvent): number {
    const box = this.area!.getBoundingClientRect();
    const thumb = this.renderRoot.querySelector<HTMLElement>('.thumb')!;
    const vertical = this.orientation === 'vertical';
    const size = vertical ? thumb.offsetHeight : thumb.offsetWidth;
    const travelled = vertical ? box.bottom - event.clientY : event.clientX - box.left;
    let fraction = (travelled - size / 2) / ((vertical ? box.height : box.width) - size);
    if (!vertical && isRtl(this)) fraction = 1 - fraction;
    return this.min + Math.min(1, Math.max(0, fraction)) * (this.max - this.min);
  }

  private grab(thumb: number): void {
    this._drag!.thumb = thumb;
    this.inputs[thumb]?.focus({ preventScroll: true });
    this.renderRoot.querySelectorAll('.thumb').forEach((each, index) => each.classList.toggle('dragged', index === thumb));
  }

  private handlePointerDown(event: PointerEvent): void {
    if (this.isDisabled || event.button !== 0 || this._drag) return;
    // No text is selected by the drag, and the focus is placed below.
    event.preventDefault();
    this.area!.setPointerCapture(event.pointerId);

    const values = this.values;
    const value = this.valueAt(event);
    const pressed = event.composedPath().find((node) => node instanceof HTMLElement && node.dataset.thumb);
    const target = pressed ? values[Number((pressed as HTMLElement).dataset.thumb)] : value;
    const nearest = Math.min(...values.map((each) => Math.abs(each - target)));
    const near = values.map((_, index) => index).filter((index) => Math.abs(values[index] - target) === nearest);
    this._drag = { pointer: event.pointerId, thumb: null, near, start: values };

    if (near.length === 1) this.grab(near[0]);
    else if (!pressed && value !== values[near[0]]) this.grab(value > values[near[0]] ? near[near.length - 1] : near[0]);
    else this.inputs[near[0]]?.focus({ preventScroll: true });
    // A press on a thumb holds it where it is; one on the track moves it there.
    if (!pressed && this._drag.thumb !== null) this.move(this._drag.thumb, value);
  }

  private handlePointerMove(event: PointerEvent): void {
    const drag = this._drag;
    if (drag?.pointer !== event.pointerId) return;
    const value = this.valueAt(event);
    if (drag.thumb === null) {
      const at = this.values[drag.near[0]];
      // Of thumbs on one spot, the one that can move this way.
      if (this.snap(value) === at) return;
      this.grab(value > at ? drag.near[drag.near.length - 1] : drag.near[0]);
    }
    this.move(drag.thumb!, value);
  }

  private finishDrag(): Drag | undefined {
    const drag = this._drag;
    this._drag = undefined;
    this.renderRoot.querySelectorAll('.thumb').forEach((each) => each.classList.remove('dragged'));
    return drag;
  }

  private moved(start: number[]): boolean {
    return this.values.join() !== start.join();
  }

  private endDrag(event: PointerEvent): void {
    if (this._drag?.pointer !== event.pointerId) return;
    if (this.moved(this.finishDrag()!.start)) this.commitUserCommit();
  }

  // The browser took the finger to scroll the page, so the press never happened.
  private cancelDrag(event: PointerEvent): void {
    if (this._drag?.pointer !== event.pointerId) return;
    const { start } = this.finishDrag()!;
    if (!this.moved(start)) return;
    this._values = start;
    this.requestUpdate('value');
    this.commitUserInput();
  }

  // A click that a label, or a script, sends to a slider with several thumbs.
  private handleClick(event: MouseEvent): void {
    if (event.target === this.area && !event.isTrusted) this.focus();
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-slider': Slider;
  }
}
