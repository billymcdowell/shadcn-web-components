/**
 * Whether `element` lays out right to left, from a `dir` attribute or CSS
 * anywhere above it. Read it when handling an event: an element that is not in
 * the document has no direction yet.
 */
export const isRtl = (element: Element): boolean => getComputedStyle(element).direction === 'rtl';
