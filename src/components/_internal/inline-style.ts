import { noChange } from 'lit';
import { directive, Directive, PartType, type AttributePart, type PartInfo } from 'lit/directive.js';

/** CSS property names, as CSS writes them, and their values. One without a value is left out. */
export type InlineStyle = Record<string, string | undefined>;

class InlineStyleDirective extends Directive {
  private readonly current = new Map<string, string>();

  constructor(part: PartInfo) {
    super(part);
    if (part.type !== PartType.ATTRIBUTE || part.name !== 'style' || (part.strings?.length ?? 0) > 2) {
      throw new Error('inlineStyle() must be the whole value of a style attribute');
    }
  }

  /** On a server, where there is no element yet. */
  render(style: InlineStyle): string {
    return Object.entries(style)
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => `${name}: ${value}`)
      .join('; ');
  }

  override update(part: AttributePart, [next]: [InlineStyle]): typeof noChange {
    const { style } = part.element as HTMLElement;
    for (const name of this.current.keys()) {
      if (next[name] !== undefined) continue;
      style.removeProperty(name);
      this.current.delete(name);
    }
    for (const [name, value] of Object.entries(next)) {
      if (value === undefined || value === this.current.get(name)) continue;
      // The browser ignores a value it cannot read, and the old one would stay.
      style.removeProperty(name);
      style.setProperty(name, value);
      this.current.set(name, value);
    }
    return noChange;
  }
}

/**
 * Styles that depend on data, for a `style` attribute: `style=${inlineStyle({ width })}`.
 *
 * A strict Content Security Policy (`style-src 'self'`) blocks every style
 * attribute, and Lit's own `styleMap` writes one the first time it renders. This
 * sets each property from script, which such a policy allows.
 */
export const inlineStyle = directive(InlineStyleDirective);
