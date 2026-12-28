/**
 * Whether a key belongs to an input method, as the Enter that accepts a word in
 * Japanese does. Safari ends the composition before it reports that key, which
 * only the old key code still tells apart.
 */
export const isComposing = (event: KeyboardEvent): boolean => event.isComposing || event.keyCode === 229;
