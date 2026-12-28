---
'@billy_mcdowell/shadcn-web-components': patch
---

Components work on a page whose Content Security Policy is `style-src 'self'`. Aspect Ratio, Progress, Skeleton, Slider, Table and Toggle Group wrote `style` attributes, which such a policy blocks, so a slider's thumb stayed at the start and a progress bar stayed full.
