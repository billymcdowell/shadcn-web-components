/**
 * The one list of toasts behind `toast()`, `shadcn-toaster` and `shadcn-sonner`,
 * with their timers. It holds no DOM, so a toast can be made before there is a
 * toaster on the page, and waits until one shows it.
 *
 * Toasts are newest first. One that is closing stays in the list until the
 * toaster has played its exit and takes it out.
 */

export type ToastId = string | number;
export type ToastType = 'default' | 'success' | 'info' | 'warning' | 'error' | 'loading';
export type ToastPosition = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
/** `high` is announced at once, interrupting. Errors are `high` unless they say otherwise. */
export type ToastPriority = 'low' | 'high';

/** A button that closes the toast after it has run. */
export interface ToastAction {
  label: string;
  onClick: (event: MouseEvent) => void;
}

/** A button that leaves the toast open, as in current shadcn: call `toast.close()` to close it. */
export interface ToastActionProps {
  children: string | Node;
  onClick?: (event: MouseEvent) => void;
}

export interface ToastOptions {
  /** An id of your own. A toast with the same id is updated instead of added. */
  id?: ToastId;
  type?: ToastType;
  description?: string;
  /** Milliseconds before it closes. `0` or `Infinity` keeps it. */
  duration?: number;
  /** The same as `duration`, under current shadcn's name. */
  timeout?: number;
  priority?: ToastPriority;
  /** A button that closes the toast after `onClick`. */
  action?: ToastAction;
  /** A second button, which also closes it. */
  cancel?: ToastAction;
  /** A button that stays open after `onClick`. */
  actionProps?: ToastActionProps;
  /** Shows or hides the close button of this toast, whatever the toaster says. */
  closeButton?: boolean;
  /** An element of your own, shown after the title and description. Text is never read as HTML. */
  content?: Node;
  /** When the user or `toast.dismiss()` closes it. */
  onDismiss?: (toast: ToastData) => void;
  /** When its time runs out. */
  onAutoClose?: (toast: ToastData) => void;
  /** When it closes, for whatever reason. */
  onClose?: () => void;
  /** When it has left the page, after its exit animation. */
  onRemove?: () => void;
}

export interface ToastData extends ToastOptions {
  id: ToastId;
  title: string;
  type: ToastType;
  /** Goes up each time the toast is updated. */
  revision: number;
}

/** The options of `toast.add()`, current shadcn's way in. */
export interface ToastAddOptions extends ToastOptions {
  title?: string;
}

/** A string is the title; an object sets whatever it names. */
export type ToastPromiseState<T> = string | ToastAddOptions | ((value: T) => string | ToastAddOptions);

export interface ToastPromiseOptions<T> {
  loading: string | ToastAddOptions;
  success: ToastPromiseState<T>;
  error: ToastPromiseState<unknown>;
  description?: string;
  finally?: () => void;
}

export interface ToastFunction {
  /** Shows a toast. An element instead of a title is shown as its content. */
  (title: string | Node, options?: ToastOptions): ToastId;
  success(title: string | Node, options?: ToastOptions): ToastId;
  info(title: string | Node, options?: ToastOptions): ToastId;
  warning(title: string | Node, options?: ToastOptions): ToastId;
  error(title: string | Node, options?: ToastOptions): ToastId;
  loading(title: string | Node, options?: ToastOptions): ToastId;
  /** Shows a loading toast that becomes a success or an error when `promise` settles. */
  promise<T>(promise: Promise<T>, options: ToastPromiseOptions<T>): ToastId;
  /** Closes one toast, or all of them. */
  dismiss(id?: ToastId): void;
  /** Shows a toast from one object, which may have only a description. */
  add(options: ToastAddOptions): ToastId;
  /** Changes an open toast. A toast that has closed stays closed. */
  update(id: ToastId, options: ToastAddOptions): void;
  /** The same as `dismiss()`. */
  close(id?: ToastId): void;
}

export type CloseCause = 'dismiss' | 'timeout';

export interface ToastRecord {
  /** Unique for each appearance, unlike an id, which can be used again. */
  readonly key: number;
  data: ToastData;
  /** Closed, and playing its exit. */
  ending: boolean;
  /** What screen readers were last told, so that it is said once. */
  announced: string;
  /** Has entered, so that a toaster that takes over does not animate it in again. */
  entered: boolean;
  /** Time left on the timer while it is not running. */
  remaining: number;
  startedAt: number;
  timer?: ReturnType<typeof setTimeout>;
}

export interface ToastView {
  /** The time toasts get that do not say. */
  readonly defaultDuration: number;
  storeChanged(): void;
}

let ids = 0;
let keys = 0;

export class ToastStore {
  records: ToastRecord[] = [];
  private readonly views: ToastView[] = [];
  private paused = false;

  /** The toaster that shows the toasts: the first of those on the page. */
  get view(): ToastView | undefined {
    return this.views[0];
  }

  attach(view: ToastView): void {
    if (this.views.includes(view)) return;
    this.views.push(view);
    if (this.view !== view) return;
    this.paused = false;
    this.restartTimers(false);
    view.storeChanged();
  }

  detach(view: ToastView): void {
    const index = this.views.indexOf(view);
    if (index < 0) return;
    this.views.splice(index, 1);
    if (index > 0) return;
    this.records.forEach((record) => this.stopTimer(record));
    // Nothing is left to play their exit.
    for (const record of this.records.filter((each) => each.ending)) this.remove(record);
    this.paused = false;
    this.restartTimers(false);
    this.view?.storeChanged();
  }

  find(id: ToastId): ToastRecord | undefined {
    return this.records.find((record) => record.data.id === id && !record.ending);
  }

  /** Adds a toast, or updates the open one with the same id. */
  add(type: ToastType, title: string, options: ToastOptions = {}): ToastId {
    const id = options.id ?? ++ids;
    const existing = this.find(id);
    if (existing) {
      const duration = options.duration ?? options.timeout ?? (existing.data.type === type ? existing.data.duration : undefined);
      this.change(existing, { ...options, id, title, type, duration });
      return id;
    }
    const ended = this.records.find((record) => record.data.id === id);
    if (ended) this.remove(ended);
    const record: ToastRecord = {
      key: ++keys,
      data: { ...options, id, title, type, duration: options.duration ?? options.timeout, revision: 1 },
      ending: false,
      announced: '',
      entered: false,
      remaining: 0,
      startedAt: 0,
    };
    this.records = [record, ...this.records];
    this.startTimer(record, true);
    this.emit();
    return id;
  }

  update(id: ToastId, options: ToastAddOptions): void {
    const record = this.find(id);
    if (!record) return;
    const given = options.duration ?? options.timeout;
    // The time a loading toast had was the time it was loading.
    const loaded = record.data.type === 'loading' && options.type !== undefined && options.type !== 'loading';
    const duration = given ?? (loaded ? undefined : record.data.duration);
    this.change(record, { ...options, id, duration }, given !== undefined || loaded);
  }

  private change(record: ToastRecord, data: Partial<ToastData>, retime = true): void {
    record.data = { ...record.data, ...data, revision: record.data.revision + 1 };
    if (retime || record.data.type === 'loading') {
      this.stopTimer(record);
      this.startTimer(record, true);
    }
    this.emit();
  }

  close(id: ToastId | undefined, cause: CloseCause = 'dismiss'): void {
    const closing = this.records.filter((record) => !record.ending && (id === undefined || record.data.id === id));
    if (!closing.length) return;
    for (const record of closing) {
      this.stopTimer(record);
      record.ending = true;
    }
    // The toaster moves focus while the toasts are still there.
    this.emit();
    for (const { data } of closing) {
      if (cause === 'timeout') data.onAutoClose?.(data);
      else data.onDismiss?.(data);
      data.onClose?.();
    }
    if (!this.view) closing.forEach((record) => this.remove(record));
  }

  /** Takes a closed toast out of the list, once its exit is over. */
  remove(record: ToastRecord): void {
    if (!this.records.includes(record)) return;
    this.stopTimer(record);
    this.records = this.records.filter((each) => each !== record);
    record.data.onRemove?.();
    this.emit();
  }

  /** Stops or starts every timer: the toaster is being read, or the page is not looked at. */
  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    for (const record of this.records) {
      if (paused) this.stopTimer(record);
      else this.startTimer(record, false);
    }
  }

  /** Starts every timer again, as when the toaster's own duration changes. */
  restartTimers(fromStart = true): void {
    for (const record of this.records) {
      if (fromStart && record.data.duration !== undefined) continue;
      this.stopTimer(record);
      this.startTimer(record, fromStart || record.remaining <= 0);
    }
  }

  private startTimer(record: ToastRecord, fromStart: boolean): void {
    const view = this.view;
    if (fromStart) record.remaining = 0;
    if (!view || this.paused || record.ending || record.data.type === 'loading' || record.timer !== undefined) return;
    const duration = record.data.duration ?? view.defaultDuration;
    // A browser runs a timer longer than this, some 24 days, at once.
    if (duration <= 0 || !(duration < 2 ** 31)) return;
    if (record.remaining <= 0) record.remaining = duration;
    record.startedAt = Date.now();
    record.timer = setTimeout(() => {
      record.timer = undefined;
      this.close(record.data.id, 'timeout');
    }, record.remaining);
  }

  private stopTimer(record: ToastRecord): void {
    if (record.timer === undefined) return;
    clearTimeout(record.timer);
    record.timer = undefined;
    record.remaining = Math.max(record.remaining - (Date.now() - record.startedAt), 1);
  }

  private emit(): void {
    this.view?.storeChanged();
  }
}

/** Which store each `toast` function writes to. */
const stores = new WeakMap<ToastFunction, ToastStore>();

export const storeOf = (manager: ToastFunction): ToastStore => stores.get(manager)!;

/**
 * A `toast()` of its own, for a second toaster with its own toasts: set it as
 * that toaster's `manager`.
 */
export function createToastManager(): ToastFunction {
  const store = new ToastStore();
  const make = (type: ToastType, title: string | Node, options: ToastOptions = {}): ToastId =>
    typeof title === 'string'
      ? store.add(type, title, options)
      : store.add(type, '', { ...options, content: title });
  const close = (id?: ToastId) => store.close(id);

  const settled = <T>(state: ToastPromiseState<T>, value: T): ToastAddOptions => {
    const result = typeof state === 'function' ? state(value) : state;
    return typeof result === 'string' ? { title: result } : result;
  };

  const manager: ToastFunction = Object.assign(
    (title: string | Node, options?: ToastOptions) => make(options?.type ?? 'default', title, options),
    {
      success: (title: string | Node, options?: ToastOptions) => make('success', title, options),
      info: (title: string | Node, options?: ToastOptions) => make('info', title, options),
      warning: (title: string | Node, options?: ToastOptions) => make('warning', title, options),
      error: (title: string | Node, options?: ToastOptions) => make('error', title, options),
      loading: (title: string | Node, options?: ToastOptions) =>
        make('loading', title, { duration: Infinity, ...options }),
      promise: <T>(promise: Promise<T>, options: ToastPromiseOptions<T>): ToastId => {
        const { description } = options;
        const loading = typeof options.loading === 'string' ? { title: options.loading } : options.loading;
        const id = make('loading', loading.title ?? '', { description, ...loading });
        const finish = (type: ToastType, state: ToastAddOptions) => {
          // A toast that was closed in the meantime stays closed.
          if (!store.find(id)) return;
          make(type, state.title ?? '', { description, ...state, id });
        };
        void promise
          .then(
            (value) => finish('success', settled(options.success, value)),
            (error: unknown) => finish('error', settled(options.error, error)),
          )
          .finally(options.finally);
        return id;
      },
      add: (options: ToastAddOptions) => make(options.type ?? 'default', options.title ?? '', options),
      update: (id: ToastId, options: ToastAddOptions) => store.update(id, options),
      dismiss: close,
      close,
    },
  );
  stores.set(manager, store);
  return manager;
}

/** Makes, updates and closes toasts. A `shadcn-toaster` or `shadcn-sonner` on the page shows them. */
export const toast: ToastFunction = createToastManager();
