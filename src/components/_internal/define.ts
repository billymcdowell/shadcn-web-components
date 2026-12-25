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
    if (element.prototype instanceof ReactiveElement) keepUpWithWindow(element as unknown as typeof ReactiveElement);
    customElements.define(tag, element);
  }
}

/** The size of the window when a stylesheet that depends on it was last used. */
const sizes = new WeakMap<CSSStyleSheet, string>();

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
    const size = `${globalThis.innerWidth} ${globalThis.innerHeight}`;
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
