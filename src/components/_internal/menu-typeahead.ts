/** How long after a key the next one still belongs to the same word, in milliseconds. */
const pause = 750;

/**
 * Type to find. Letters typed close together match the start of an item's text;
 * one letter typed again moves on to the next item that starts with it.
 */
export class Typeahead {
  private buffer = '';
  private last = 0;

  /** A word is being typed, so Space is part of it. */
  get typing(): boolean {
    return this.buffer !== '' && performance.now() - this.last < pause;
  }

  reset(): void {
    this.buffer = '';
  }

  /** The item to move to after `key`, if one matches. */
  find<T extends { readonly textValue: string }>(key: string, items: T[], current: T | undefined): T | undefined {
    if (!this.typing) this.buffer = '';
    this.buffer += key.toLocaleLowerCase();
    this.last = performance.now();

    const letters = [...this.buffer];
    const search = letters.every((letter) => letter === letters[0]) ? letters[0] : this.buffer;
    // One letter looks past the current item; a word may still be the current one.
    const from = current ? items.indexOf(current) + ([...search].length === 1 ? 1 : 0) : 0;
    return [...items.slice(from), ...items.slice(0, from)].find((item) =>
      item.textValue.toLocaleLowerCase().startsWith(search),
    );
  }
}
