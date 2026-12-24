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
