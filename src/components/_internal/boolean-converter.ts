import type { ComplexAttributeConverter } from 'lit';

/**
 * For a boolean property that is on by default. HTML cannot turn such a thing
 * off by leaving the attribute out, so the library's rule is `="false"`:
 * `<shadcn-dialog-content show-close-button="false">`.
 *
 *     @property({ attribute: 'show-close-button', converter: onByDefault })
 */
export const onByDefault: ComplexAttributeConverter<boolean> = {
  fromAttribute: (value) => value !== 'false',
  toAttribute: (value) => (value ? '' : 'false'),
};

/**
 * For a boolean property that is off by default but that some elements of the
 * same family have on, so `="false"` must mean off here too.
 */
export const offByDefault: ComplexAttributeConverter<boolean> = {
  fromAttribute: (value) => value !== null && value !== 'false',
  toAttribute: (value) => (value ? '' : null),
};
