export default {
  title: 'Sonner',
  summary: 'A notification host for brief, non-blocking feedback.',
  useWhen: 'confirming completed actions or reporting transient application status',
  avoidWhen: 'the message must remain available or requires a blocking decision; use visible content or Alert Dialog',
  category: 'Feedback',
  gallery: 'Content and feedback',
  example: '<shadcn-sonner position="bottom-right" rich-colors close-button></shadcn-sonner>',
  accessibility: 'Mount one host. Notifications use live-region semantics; do not wrap the host in another live region. Alt+T focuses notifications and Escape dismisses the newest.',
  guide: `## Show notifications programmatically

Mount one \`<shadcn-sonner>\` host in the application, then import and call the \`toast\` API from any module. Keep the host mounted for as long as notifications should be available.

### Vanilla JavaScript with npm or a bundler

\`\`\`html
<button id="save" type="button">Save changes</button>
<shadcn-sonner position="bottom-right" rich-colors close-button></shadcn-sonner>

<script type="module">
  import { toast } from '@billy_mcdowell/shadcn-web-components/sonner';

  document.querySelector('#save').addEventListener('click', () => {
    toast.success('Changes saved', {
      description: 'Your settings are now up to date.',
    });
  });
</script>
\`\`\`

### Plain HTML from a CDN

When there is no build step, provide an import map for Lit before importing the published Sonner module:

\`\`\`html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/@billy_mcdowell/shadcn-web-components@latest/dist/styles/tokens.css"
>

<script type="importmap">
{
  "imports": {
    "lit": "https://esm.sh/lit@3.3.3",
    "lit/decorators.js": "https://esm.sh/lit@3.3.3/decorators.js"
  }
}
</script>

<button id="notify" type="button">Show notification</button>
<shadcn-sonner position="top-center" close-button></shadcn-sonner>

<script type="module">
  import { toast } from 'https://cdn.jsdelivr.net/npm/@billy_mcdowell/shadcn-web-components@latest/dist/components/sonner/sonner.js';

  document.querySelector('#notify').addEventListener('click', () => {
    toast('Hello from vanilla JavaScript');
  });
</script>
\`\`\`

### Angular

Importing the package registers the custom element. Add \`CUSTOM_ELEMENTS_SCHEMA\` to the standalone component that owns the template, mount one host, and call \`toast\` from a normal Angular event handler:

\`\`\`ts
import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { toast } from '@billy_mcdowell/shadcn-web-components/sonner';

@Component({
  selector: 'app-root',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: \`
    <button type="button" (click)="showToast()">Save changes</button>
    <shadcn-sonner position="bottom-right" rich-colors close-button></shadcn-sonner>
  \`,
})
export class AppComponent {
  showToast(): void {
    toast.success('Changes saved', {
      description: 'Your Angular settings are now up to date.',
    });
  }
}
\`\`\`

For an NgModule-based application, add \`CUSTOM_ELEMENTS_SCHEMA\` to the NgModule \`schemas\` array instead.

### Update, await, and dismiss

\`\`\`js
const id = toast.loading('Uploading file...');
toast.success('Upload complete', { id }); // Reuses and updates that toast.

toast.promise(saveProfile(), {
  loading: 'Saving profile...',
  success: 'Profile saved',
  error: (error) => \`Could not save: \${error.message}\`,
});

toast.dismiss(id); // Dismiss one toast.
toast.dismiss();   // Dismiss all toasts.
\`\`\``,
};
