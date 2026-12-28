import { ReactiveElement } from 'lit';

/**
 * Registers the elements of a file once all its classes exist.
 *
 * Registering an element upgrades those already on the page, at once: their
 * attributes are read and `connectedCallback()` runs before the next line of the
 * file. The decorator of Lit registers a class as soon as it is defined, so an
 * element that looks for its parts (`child instanceof CollapsibleTrigger`) would
 * meet a class further down that does not exist yet, and throw.
 *
 * So this decorator only notes the class, and `defineElements()`, called after
 * the last class of the file, registers them in order.
 */
const noted: [tag: string, element: CustomElementConstructor][] = [];

/** Marks a class as the element `tag`. The file must end with `defineElements()`. */
export const customElement =
  (tag: string) =>
  (element: CustomElementConstructor): void => {
    noted.push([tag, element]);
  };

/** Registers the classes marked since the last call. */
export function defineElements(): void {
  for (const [tag, element] of noted.splice(0)) {
    if (element.prototype instanceof ReactiveElement) {
      keepEarlyProperties(element as unknown as typeof ReactiveElement);
      keepUpWithWindow(element as unknown as typeof ReactiveElement);
      if ('formAssociated' in element && globalThis.CSS?.supports('-moz-appearance', 'none')) {
        keepOwnFormState(tag, element as unknown as typeof ReactiveElement);
      }
    }
    customElements.define(tag, element);
  }
}

/**
 * A property set before its element was registered is a plain one on the element,
 * and hides the accessor of the class from then on. Lit puts the reactive ones
 * back through their accessors. This does the same for the others, such as
 * `values` beside `value`, once the element is in the page.
 */
function keepEarlyProperties(element: typeof ReactiveElement): void {
  element.addInitializer((instance) => {
    const own = instance as unknown as Record<string, unknown>;
    const early = Object.keys(own).filter((name) => hasSetter(instance, name));
    if (!early.length) return;
    const values = early.map((name) => [name, own[name]] as const);
    early.forEach((name) => delete own[name]);
    const controller = {
      hostConnected: () => {
        instance.removeController(controller);
        for (const [name, value] of values) own[name] = value;
      },
    };
    instance.addController(controller);
  });
}

function hasSetter(instance: object, name: string): boolean {
  for (let proto = Object.getPrototypeOf(instance); proto; proto = Object.getPrototypeOf(proto)) {
    const property = Object.getOwnPropertyDescriptor(proto, name);
    if (property) return Boolean(property.set);
  }
  return false;
}

/**
 * Firefox puts back what was filled in when a page is reloaded or gone back to. It
 * files that under the name of the form and the place of the control in it, counted
 * when the control is upgraded. All of one tag are upgraded before the next, so the
 * controls of the next tag do not count yet, and two controls can get the same
 * place: a text field then comes back with "checked" in it. So the form has a name
 * of the tag's own while its controls are upgraded.
 */
function keepOwnFormState(tag: string, element: typeof ReactiveElement): void {
  element.addInitializer((instance) => {
    const id = instance.getAttribute('form');
    const root = instance.getRootNode() as Document | ShadowRoot;
    const form = id === null ? instance.closest('form') : root.getElementById?.(id);
    if (!(form instanceof HTMLFormElement)) return;
    const name = form.getAttribute('name');
    form.setAttribute('name', `${name ?? ''} ${tag}`);
    const controller = {
      // Right after the upgrade, before the next element's.
      hostConnected: () => {
        instance.removeController(controller);
        if (name === null) form.removeAttribute('name');
        else form.setAttribute('name', name);
      },
    };
    instance.addController(controller);
  });
}

/** The size of the window when a stylesheet that depends on it was last used. */
const sizes = new WeakMap<CSSStyleSheet, string>();

let windowSize: string | undefined;

/** Read once for all the elements of a task: on a phone, Chromium lays out the page to answer. */
function currentWindowSize(): string {
  if (windowSize === undefined) {
    windowSize = `${globalThis.innerWidth} ${globalThis.innerHeight}`;
    setTimeout(() => {
      windowSize = undefined;
    });
  }
  return windowSize;
}

/**
 * WebKit works out the media queries of a stylesheet again only while an element
 * uses it. One added after the window was resized or turned would get the layout
 * of the old size. Changing the rules makes it look again.
 */
function keepUpWithWindow(element: typeof ReactiveElement): void {
  let sheets: CSSStyleSheet[] | undefined;
  const hostConnected = () => {
    sheets ??= element.elementStyles.flatMap((style) =>
      'styleSheet' in style && style.styleSheet && /@media[^{]*(width|height)/.test(style.cssText)
        ? [style.styleSheet]
        : [],
    );
    if (!sheets.length) return;
    const size = currentWindowSize();
    for (const sheet of sheets) {
      const before = sizes.get(sheet) ?? size;
      sizes.set(sheet, size);
      if (before !== size) sheet.deleteRule(sheet.insertRule('x{}', sheet.cssRules.length));
    }
  };
  element.addInitializer((instance) => instance.addController({ hostConnected }));
}

/**
 * Calls `callback` once the elements whose tag is not registered yet are. An
 * element that failed to start stays `:not(:defined)` although its tag is
 * registered: waiting for that one would call back at once, again and again.
 */
export function whenRegistered(elements: Iterable<Element>, callback: () => void): void {
  for (const tag of new Set([...elements].map((element) => element.localName))) {
    if (tag.includes('-') && !customElements.get(tag)) void customElements.whenDefined(tag).then(callback);
  }
}
