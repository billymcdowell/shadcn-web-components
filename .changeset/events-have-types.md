---
"@billy_mcdowell/shadcn-web-components": patch
---

In React, Vue and Svelte, `event.detail` has a type for `sheet-open-change`, `drawer-open-change`, `alert-dialog-open-change` and `input-otp-complete`, and a button's `click` is a `MouseEvent`. Reading them was a type error.
