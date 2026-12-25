# Angular

Import each component once, normally in `src/main.ts`. Add `dist/styles/tokens.css` to `styles` in `angular.json`, and `CUSTOM_ELEMENTS_SCHEMA` to each component (or NgModule) whose template uses the tags:

```ts
import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';

@Component({
  selector: 'app-root',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `<shadcn-button [disabled]="isSaving" (click)="save()">Save</shadcn-button>`,
})
export class App {
  isSaving = false;
  save(): void {}
}
```

- `[property]` sets a property, `[attr.name]` an attribute, `(exact-event-name)` listens. Cast `$event` to read `detail`.
- `formControlName` needs a `ControlValueAccessor`. The [Angular guide](https://billymcdowell.github.io/shadcn-web-components/?path=/docs/guides-angular--docs) has one for text fields.
- The library's tests do not run Angular.
