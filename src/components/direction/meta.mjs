export default {
  title: 'Direction',
  summary: 'Sets the reading direction, left to right or right to left, for part of a page.',
  useWhen: 'part of a page reads the other way, or a script sets the direction and needs to follow it',
  avoidWhen: 'the whole page reads one way; put `dir` on `<html>`',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: `<shadcn-direction-provider direction="rtl">
  <shadcn-input placeholder="البريد الإلكتروني"></shadcn-input>
  <shadcn-button>تسجيل الدخول</shadcn-button>
</shadcn-direction-provider>`,
  guide:
    'The provider puts `dir` on itself, so layout, `:dir()`, the library’s components and their popups agree. `dir="rtl"` on it, or on any element, does the same; the provider adds the `direction` property. It has no box. In a script, `getDirection(element)` reads the direction and `onDirectionChange(element, listener)` follows it and returns how to stop: `import { getDirection, onDirectionChange } from \'@billy_mcdowell/shadcn-web-components/direction\'`. Set `dir` on `<html>` when the whole page reads one way, so that what a script adds to `document.body` reads that way too.',
  accessibility: 'Set `lang` as well where the language changes: the direction alone does not say it.',
};
