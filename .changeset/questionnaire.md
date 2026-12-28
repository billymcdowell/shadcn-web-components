---
"@billy_mcdowell/shadcn-web-components": minor
---

Questionnaire is added, as in current shadcn, from `.../questionnaire`:
`shadcn-questionnaire` asks questions one at a time, with one choice, several or
free text, progress, previous, skip, next and submit, errors, and letter or
number shortcuts.

Each question is a form control, so a surrounding `<form>` submits, resets,
validates and restores the answers. `questionnaire-value-change` and
`questionnaire-item-change` fire before the user's change and can refuse it.
Upstream's `items` prop, which is for server rendering, has no counterpart: the
questions are read from the page.
