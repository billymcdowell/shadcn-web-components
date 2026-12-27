import { defaultDesign, encodeDesign, normalizeDesign, type ThemeDesign, type TokenName } from './engine.js';
import { shuffleDesign, type RowId } from './shuffle.js';

export type Mode = 'light' | 'dark';
export type PreviewTabId = 'cards' | 'dashboard' | 'chat' | 'components';

/** How long the pointer or an arrow key rests on a choice before the preview tries it. */
export const tryDelay = 50;

export type CommitKind = 'change' | 'undo' | 'redo' | 'shuffle' | 'reset' | 'load';

export interface CommitDetail {
  code: string;
  kind: CommitKind;
}

/**
 * What the page knows: the design that is committed, one that is only being tried, the
 * steps back and forward, and the rows that are locked. It has no DOM; the page listens
 * for `change` to draw and `commit` to write the address.
 */
export class DesignerState extends EventTarget {
  committed: ThemeDesign = normalizeDesign(defaultDesign);
  mode: Mode = 'light';
  tab: PreviewTabId = 'cards';
  readonly locks = new Set<RowId>();
  /** Why the code in the address could not be used, in words. */
  problem = '';

  private past: ThemeDesign[] = [];
  private future: ThemeDesign[] = [];
  /** The design while a slider or a color is being dragged: not a step yet. */
  private dragging: { from: ThemeDesign; design: ThemeDesign } | null = null;
  private tried: Partial<ThemeDesign> | null = null;
  private timer = 0;
  /** True once the person has chosen the charts themselves: then a new brand leaves them alone. */
  private chartSet = false;

  constructor(private readonly random: () => number = Math.random) {
    super();
  }

  /** What the preview draws: the committed design, or what is being dragged, with the choice under the pointer on top. */
  get shown(): ThemeDesign {
    const base = this.dragging?.design ?? this.committed;
    return this.tried ? normalizeDesign({ ...base, ...this.tried }) : base;
  }

  get code(): string {
    return encodeDesign(this.committed);
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  get trying(): boolean {
    return this.tried !== null || this.timer !== 0;
  }

  private changed(): void {
    this.dispatchEvent(new Event('change'));
  }

  announce(message: string): void {
    this.dispatchEvent(new CustomEvent('announce', { detail: message }));
  }

  /** Charts that are neither the default nor the brand's own were picked by a person. */
  private chartChosen(design: ThemeDesign): boolean {
    return design.chart !== 'default' && design.chart !== 'brand';
  }

  private same(a: ThemeDesign, b: ThemeDesign): boolean {
    return encodeDesign(a) === encodeDesign(b);
  }

  /** A new brand takes the charts with it, unless the person chose the charts. Same patch, so one undo step. */
  private follow(patch: Partial<ThemeDesign>): Partial<ThemeDesign> {
    if (!('brand' in patch) || 'chart' in patch || this.chartSet) return patch;
    return { ...patch, chart: patch.brand === 'base' ? 'default' : 'brand' };
  }

  /** Tries a choice in the preview once the pointer or key has rested on it. */
  tryOut(patch: Partial<ThemeDesign>): void {
    patch = this.follow(patch);
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.timer = 0;
      this.tried = patch;
      this.changed();
    }, tryDelay);
  }

  /** Puts the preview back at once. */
  clearTry(): void {
    window.clearTimeout(this.timer);
    this.timer = 0;
    if (!this.tried) return;
    this.tried = null;
    this.changed();
  }

  private push(next: ThemeDesign, kind: CommitKind, from = this.committed): boolean {
    next = normalizeDesign(next);
    window.clearTimeout(this.timer);
    this.timer = 0;
    this.tried = null;
    this.dragging = null;
    if (this.same(from, next)) {
      this.changed();
      return false;
    }
    this.past.push(from);
    this.future = [];
    this.committed = next;
    this.problem = '';
    this.changed();
    this.dispatchEvent(new CustomEvent<CommitDetail>('commit', { detail: { code: this.code, kind } }));
    return true;
  }

  /** One undo step. */
  commit(patch: Partial<ThemeDesign>, kind: CommitKind = 'change'): boolean {
    if (kind === 'change' && 'chart' in patch) this.chartSet = true;
    patch = this.follow(patch);
    const from = this.dragging?.from ?? this.committed;
    return this.push({ ...(this.dragging?.design ?? this.committed), ...patch }, kind, from);
  }

  /** Follows a slider or a drag: the preview moves, and nothing is a step until `settle`. */
  drag(patch: Partial<ThemeDesign>): void {
    patch = this.follow(patch);
    const from = this.dragging?.from ?? this.committed;
    this.tried = null;
    this.dragging = { from, design: normalizeDesign({ ...(this.dragging?.design ?? this.committed), ...patch }) };
    this.changed();
  }

  /** The end of a drag: the whole of it is one step. */
  settle(): void {
    if (!this.dragging) return;
    const { from, design } = this.dragging;
    this.push(design, 'change', from);
  }

  setToken(mode: Mode, name: TokenName, color: string | null, live = false): void {
    const base = this.dragging?.design ?? this.committed;
    const colors = { light: { ...base.colors.light }, dark: { ...base.colors.dark } };
    if (color) colors[mode][name] = color;
    else delete colors[mode][name];
    this.mode = mode;
    if (live) this.drag({ colors });
    else this.commit({ colors });
  }

  undo(): boolean {
    this.settle();
    const back = this.past.pop();
    if (!back) return false;
    this.future.push(this.committed);
    this.take(back, 'undo');
    return true;
  }

  redo(): boolean {
    this.settle();
    const forward = this.future.pop();
    if (!forward) return false;
    this.past.push(this.committed);
    this.take(forward, 'redo');
    return true;
  }

  private take(design: ThemeDesign, kind: CommitKind): void {
    window.clearTimeout(this.timer);
    this.timer = 0;
    this.tried = null;
    this.committed = design;
    this.changed();
    this.dispatchEvent(new CustomEvent<CommitDetail>('commit', { detail: { code: this.code, kind } }));
  }

  reset(): boolean {
    this.chartSet = false;
    return this.push(defaultDesign, 'reset');
  }

  shuffle(): boolean {
    const base = this.dragging?.design ?? this.committed;
    for (let attempt = 0; attempt < 5; attempt++) {
      const next = normalizeDesign(shuffleDesign(base, this.locks, this.random));
      if (!this.same(next, base)) return this.push(next, 'shuffle', this.dragging?.from ?? this.committed);
    }
    return false;
  }

  /** A design that came from outside: a pasted code, the address, Back or Forward. It is a step, so undo goes back to what was there. */
  load(design: ThemeDesign, kind: CommitKind = 'load'): boolean {
    this.chartSet = this.chartChosen(normalizeDesign(design));
    return this.push(design, kind);
  }

  /** The first design of the page, from the address: no step, nothing to undo. */
  adopt(design: ThemeDesign): void {
    this.committed = normalizeDesign(design);
    this.chartSet = this.chartChosen(this.committed);
    this.past = [];
    this.future = [];
    this.problem = '';
    this.changed();
  }

  /** The code in the address was no good: the default shows, with the reason. */
  fail(message: string, first = false): void {
    if (first) this.adopt(defaultDesign);
    else this.push(defaultDesign, 'load');
    this.problem = message;
    this.changed();
  }

  toggleLock(row: RowId): void {
    if (!this.locks.delete(row)) this.locks.add(row);
    this.changed();
  }

  setMode(mode: Mode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.changed();
  }

  setTab(tab: PreviewTabId): void {
    this.tab = tab;
    this.changed();
  }

  handSet(): number {
    return Object.keys(this.committed.colors.light).length + Object.keys(this.committed.colors.dark).length;
  }
}
