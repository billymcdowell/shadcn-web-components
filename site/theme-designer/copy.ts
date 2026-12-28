/** Copies text. The Clipboard API may be refused (an insecure page, no permission, a frame), so a hidden field and the old command stand behind it. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.setAttribute('aria-hidden', 'true');
    field.style.cssText = 'position:fixed;inset-block-start:0;inset-inline-start:0;opacity:0;pointer-events:none';
    const active = document.activeElement as HTMLElement | null;
    document.body.append(field);
    field.select();
    let done = false;
    try {
      done = document.execCommand('copy');
    } catch {
      done = false;
    }
    field.remove();
    active?.focus?.();
    return done;
  }
}

/** The link that opens the designer on a design: the short page, from this page's own origin and base path. */
export function shortLink(code: string): string {
  const base = new URL(location.pathname.replace(/[^/]*$/, ''), location.origin);
  // Storybook's page is at the base (`/`, `/shadcn-web-components/`), its frame one folder deeper in no case.
  return `${new URL(`theme/?code=${encodeURIComponent(code)}`, base).href}`;
}
