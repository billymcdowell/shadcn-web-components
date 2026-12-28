import { css, html, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import '../../components/attachment/attachment.js';
import '../../components/input-group/input-group.js';
import type { InputGroupButton, InputGroupTextarea } from '../../components/input-group/input-group.js';
import '../../components/spinner/spinner.js';
import { onByDefault } from '../../components/_internal/boolean-converter.js';
import { isComposing } from '../../components/_internal/composing.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { FormControl, type FormValue, type Validity } from '../../components/_internal/form-control.js';
import { requestSubmit } from '../../components/_internal/form-methods.js';
import { xIcon } from '../../components/_internal/icons.js';
import { arrowUpIcon, fileTextIcon, plusIcon, squareIcon } from './icons.js';

export type AiPromptInputStatus = '' | 'running' | 'pending' | 'error';

export type AiPromptInputRejectReason = 'type' | 'size' | 'count';

export interface AiPromptInputSubmitDetail {
  text: string;
  files: File[];
}

export interface AiPromptInputFilesChangeDetail {
  /** The files as they will be. */
  files: File[];
}

export interface AiPromptInputFileRejectDetail {
  file: File;
  reason: AiPromptInputRejectReason;
}

/** Whether `file` is one of what an `accept` attribute lists. */
function accepted(file: File, accept: string): boolean {
  const tokens = accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (!tokens.length) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return tokens.some((token) => {
    if (token.startsWith('.')) return name.endsWith(token);
    if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1));
    return type === token;
  });
}

const carriesFiles = (data: DataTransfer | null): boolean => !!data && [...data.types].includes('Files');

/**
 * The field a person writes to a model in: a textarea that grows, attached
 * files above it, and buttons below. Enter sends, Shift+Enter adds a line. While
 * a reply is running the send button stops it.
 *
 * It is a form control that submits, validates and resets with its form. It
 * calls nothing itself: the page listens for `ai-prompt-input-submit`.
 *
 * @element shadcn-ai-prompt-input
 *
 * @slot attach - Replaces the attach button, for example with a menu that calls `openFileDialog()`.
 * @slot tools - Before the send button, such as a model selector.
 *
 * @fires {CustomEvent<AiPromptInputSubmitDetail>} ai-prompt-input-submit - The user
 * sends. Cancelable: cancel it to keep the text and the files. Detail `{ text, files }`.
 * @fires ai-prompt-input-stop - The user presses stop.
 * @fires {CustomEvent<AiPromptInputFilesChangeDetail>} ai-prompt-input-files-change -
 * Before the user adds or removes files. Cancelable. Detail `{ files }`.
 * @fires {CustomEvent<AiPromptInputFileRejectDetail>} ai-prompt-input-file-reject -
 * A file was refused. Detail `{ file, reason }`.
 * @fires input - The user changed the text or the files.
 * @fires change - The user committed the text or changed the files.
 *
 * @csspart input-group - The bordered box.
 * @csspart textarea - The native textarea.
 *
 * @cssprop --ai-prompt-input-max-height - Where the textarea starts to scroll, 40vh by default.
 */
@customElement('shadcn-ai-prompt-input')
export class AiPromptInput extends FormControl {
  static override styles = css`
    :host {
      display: block;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    :host([data-dragging]) shadcn-input-group::part(input-group) {
      border-color: var(--ring);
      border-style: dashed;
    }

    shadcn-input-group-textarea::part(textarea) {
      max-height: var(--ai-prompt-input-max-height, 40vh);
      padding: var(--spacing-3);
      overflow-y: auto;
      text-align: start;
    }

    .files::part(addon) {
      min-width: 0;
      flex-wrap: wrap;
    }

    /* A long name is cut short instead of leaving the box. */
    shadcn-attachment {
      min-width: 0;
      max-width: 100%;
      text-align: start;
      cursor: default;
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .round {
      --button-border-radius: 9999px;
    }

    .tools {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: var(--spacing-2);
      min-width: 0;
      margin-inline-start: auto;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `;

  /** `running` or `pending` while a reply is on its way: the send button stops it. */
  @property({ type: String, reflect: true }) status: AiPromptInputStatus = '';

  /** Placeholder text */
  @property({ type: String }) placeholder = '';

  /** The name of the textarea. */
  @property({ type: String }) label = 'Message';

  /** Longest value the user can type */
  @property({ type: Number }) maxlength?: number;

  /** Whether files can be attached. Turn it off with `attachments="false"`. */
  @property({ converter: onByDefault }) attachments = true;

  /** The kinds of file, as on a file input. */
  @property({ type: String }) accept = '';

  /** Whether there can be several files. Turn it off with `multiple="false"`. */
  @property({ converter: onByDefault }) multiple = true;

  /** The most files. */
  @property({ type: Number, attribute: 'max-files' }) maxFiles?: number;

  /** The largest file, in bytes. */
  @property({ type: Number, attribute: 'max-file-size' }) maxFileSize?: number;

  /** The name the files are submitted under. */
  @property({ type: String, attribute: 'files-name' }) filesName = 'files';

  @property({ type: String, attribute: 'send-label' }) sendLabel = 'Send';

  @property({ type: String, attribute: 'stop-label' }) stopLabel = 'Stop';

  @property({ type: String, attribute: 'attach-label' }) attachLabel = 'Attach files';

  /** The name of the button that removes a file. */
  @property({ type: String, attribute: 'remove-label' }) removeLabel = 'Remove {name}';

  @property({ type: String, attribute: 'type-error' }) typeError = '{name} is not a kind of file that can be attached.';

  @property({ type: String, attribute: 'size-error' }) sizeError = '{name} is too large.';

  @property({ type: String, attribute: 'count-error' }) countError = '{name} was not attached: too many files.';

  /** The message of a required field with nothing to send. */
  @property({ type: String, attribute: 'required-message' }) requiredMessage = 'Please write a message.';

  @state() private announcement = '';

  private text = '';
  private attached: File[] = [];
  private readonly previews = new Map<File, string>();

  constructor() {
    super();
    this.addEventListener('dragover', this.handleDragOver);
    this.addEventListener('dragleave', this.handleDragLeave);
    this.addEventListener('drop', this.handleDrop);
  }

  /** The text. The `value` attribute is what a form reset goes back to. */
  @property({ type: String })
  get value(): string {
    return this.text;
  }

  set value(value: string) {
    const old = this.text;
    this.text = value ?? '';
    this.requestUpdate('value', old);
    this.syncForm();
  }

  /** The attached files. Setting them from a script checks no limits and fires nothing. */
  @property({ attribute: false })
  get files(): File[] {
    return this.attached;
  }

  set files(files: File[]) {
    const old = this.attached;
    this.attached = [...(files ?? [])];
    this.requestUpdate('files', old);
    this.syncForm();
  }

  private get textarea(): InputGroupTextarea | null {
    return this.renderRoot?.querySelector('shadcn-input-group-textarea') ?? null;
  }

  private get send(): InputGroupButton | null {
    return this.renderRoot.querySelector('.send');
  }

  private get replying(): boolean {
    return this.status === 'running' || this.status === 'pending';
  }

  private get empty(): boolean {
    return !this.text.trim() && !this.attached.length;
  }

  protected get control(): HTMLElement | null {
    return this.textarea;
  }

  // The native textarea, not the element around it: WebKit puts its message
  // inside the anchor, which hides what a custom element has rendered.
  protected override get validityAnchor(): HTMLElement | null {
    return this.textarea?.textareaElement ?? this.control;
  }

  protected formValue(): FormValue {
    if (!this.name) return null;
    if (!this.attached.length) return this.text;
    const data = new FormData();
    data.append(this.name, this.text);
    for (const file of this.attached) data.append(this.filesName, file, file.name);
    return data;
  }

  // Files cannot be restored, so only the text is kept.
  protected override formState(): FormValue {
    return this.text;
  }

  protected writeControl(): void {
    const textarea = this.textarea;
    if (textarea && textarea.value !== this.text) textarea.value = this.text;
  }

  protected readControl(): void {
    const old = this.text;
    this.text = this.textarea!.value;
    this.requestUpdate('value', old);
  }

  protected resetValue(): void {
    this.files = [];
    this.value = this.getAttribute('value') ?? '';
    this.announcement = '';
  }

  protected restoreValue(value: FormValue): void {
    if (typeof value === 'string') this.value = value;
  }

  protected override validate(): Validity {
    const base = super.validate();
    if (base.flags.customError) return base;
    if (this.required && this.empty) return { flags: { valueMissing: true }, message: this.requiredMessage };
    return { flags: {}, message: '' };
  }

  /** Opens the browser's file picker. */
  openFileDialog(): void {
    if (this.attachments && !this.isDisabled) this.renderRoot.querySelector('input')?.click();
  }

  /**
   * Sends what is there, as Enter does. Returns whether it was sent: nothing is
   * while a reply is running, or while the field is empty or invalid.
   */
  submit(): boolean {
    if (this.isDisabled || this.replying) return false;
    if (this.empty) {
      if (this.required) this.reportValidity();
      return false;
    }
    if (!this.checkValidity()) {
      this.reportValidity();
      return false;
    }
    const { text } = this;
    const files = this.attached;
    const submit = new CustomEvent<AiPromptInputSubmitDetail>('ai-prompt-input-submit', {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: { text, files: [...files] },
    });
    if (!this.dispatchEvent(submit)) return false;

    const { form } = this;
    if (form) {
      // The form may refuse, for another field's sake: then nothing is cleared.
      let sent = false;
      const note = () => (sent = true);
      form.addEventListener('submit', note, { capture: true, once: true });
      requestSubmit(form);
      form.removeEventListener('submit', note, { capture: true });
      if (!sent) return false;
    }
    // Unless a listener has written something else meanwhile.
    if (this.text === text) this.value = '';
    if (this.attached === files) this.files = [];
    this.announcement = '';
    return true;
  }

  /** The user picked, pasted or dropped these. */
  private attach(list: Iterable<File>): void {
    if (!this.attachments || this.isDisabled) return;
    const next = this.multiple ? [...this.attached] : [];
    const most = this.multiple ? (this.maxFiles ?? Infinity) : Math.min(this.maxFiles ?? 1, 1);
    const refused: AiPromptInputFileRejectDetail[] = [];
    let added = 0;
    for (const file of list) {
      if (!accepted(file, this.accept)) refused.push({ file, reason: 'type' });
      else if (this.maxFileSize !== undefined && file.size > this.maxFileSize) refused.push({ file, reason: 'size' });
      else if (next.length >= most) refused.push({ file, reason: 'count' });
      else {
        next.push(file);
        added += 1;
      }
    }

    const messages = { type: this.typeError, size: this.sizeError, count: this.countError };
    this.announcement = refused.map(({ file, reason }) => messages[reason].replace('{name}', () => file.name)).join(' ');
    for (const detail of refused) {
      this.dispatchEvent(
        new CustomEvent<AiPromptInputFileRejectDetail>('ai-prompt-input-file-reject', {
          bubbles: true,
          composed: true,
          detail,
        }),
      );
    }
    if (added) this.changeFiles(next);
  }

  private changeFiles(files: File[]): boolean {
    const change = new CustomEvent<AiPromptInputFilesChangeDetail>('ai-prompt-input-files-change', {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: { files: [...files] },
    });
    if (!this.dispatchEvent(change)) return false;
    this.files = files;
    this.commitUserChange();
    return true;
  }

  private async removeFile(index: number): Promise<void> {
    if (this.isDisabled || !this.changeFiles(this.attached.filter((_, each) => each !== index))) return;
    await this.updateComplete;
    // Focus was on the button that is gone: to the next one, or back to the text.
    const buttons = this.renderRoot.querySelectorAll('shadcn-attachment-action');
    const next = buttons[Math.min(index, buttons.length - 1)];
    if (next) next.focus();
    else this.textarea?.focus();
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.shiftKey || event.altKey || event.defaultPrevented) return;
    // Enter that ends an input method's composition. Safari reports it by the code alone.
    if (isComposing(event)) return;
    event.preventDefault();
    if (!event.repeat) this.submit();
  }

  private handleSendClick(event: MouseEvent): void {
    if (!this.replying) {
      this.submit();
      return;
    }
    // The second half of a double click that sent must not stop the reply.
    if (event.detail > 1) return;
    this.dispatchEvent(new CustomEvent('ai-prompt-input-stop', { bubbles: true, composed: true }));
  }

  // A key held down repeats its click, which would send and then stop.
  private handleSendKey(event: KeyboardEvent): void {
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
  }

  private handlePaste(event: ClipboardEvent): void {
    const data = event.clipboardData;
    const files = [...(data?.files ?? [])];
    if (!files.length || !this.attachments || this.isDisabled) return;
    // Copied files often bring their names as text. Anything else that comes
    // with text, such as a picture of a selection, is pasted as the text.
    const lines = (data!.getData('text/plain') || '').split(/\r?\n/).filter(Boolean);
    if (!lines.every((line) => files.some((file) => line.endsWith(file.name)))) return;
    event.preventDefault();
    this.attach(files);
  }

  private handlePicked(event: Event): void {
    event.stopPropagation();
    const input = event.target as HTMLInputElement;
    this.attach([...(input.files ?? [])]);
    // The same file can be picked again.
    input.value = '';
  }

  private get takesDrop(): boolean {
    return this.attachments && !this.isDisabled;
  }

  private handleDragOver = (event: DragEvent): void => {
    if (!this.takesDrop || !carriesFiles(event.dataTransfer)) return;
    event.preventDefault();
    this.toggleAttribute('data-dragging', true);
  };

  private handleDragLeave = (event: DragEvent): void => {
    const to = event.relatedTarget as Node | null;
    if (to && (this.contains(to) || this.shadowRoot!.contains(to))) return;
    this.removeAttribute('data-dragging');
  };

  private handleDrop = (event: DragEvent): void => {
    this.removeAttribute('data-dragging');
    if (!this.takesDrop || !carriesFiles(event.dataTransfer)) return;
    event.preventDefault();
    this.attach([...event.dataTransfer!.files]);
  };

  private stop(event: Event): void {
    event.stopPropagation();
  }

  private preview(file: File): string {
    let url = this.previews.get(file);
    if (!url) {
      url = URL.createObjectURL(file);
      this.previews.set(file, url);
    }
    return url;
  }

  /** Lets go of the pictures of files that are not shown any more. */
  private release(keep: File[]): void {
    for (const [file, url] of this.previews) {
      if (keep.includes(file)) continue;
      URL.revokeObjectURL(url);
      this.previews.delete(file);
    }
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // The pictures were let go of when it was taken out.
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.release([]);
  }

  private sendHadFocus = false;

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.sendHadFocus = !!this.shadowRoot?.activeElement?.matches('.send');
  }

  protected override firstUpdated(): void {
    // The textarea renders after this element: then it can be the anchor.
    void this.textarea!.updateComplete.then(() => this.syncForm());
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.release(this.attached);
    this.textarea?.textareaElement?.toggleAttribute('aria-required', this.required);
    // A disabled button cannot keep the focus it had.
    if (this.sendHadFocus && this.send?.hasAttribute('disabled')) this.textarea?.focus();
  }

  private renderFile(file: File, index: number) {
    const image = file.type.startsWith('image/');
    return html`<shadcn-attachment size="sm">
      <shadcn-attachment-media variant=${image ? 'image' : 'icon'}>
        ${image ? html`<img src=${this.preview(file)} alt="" />` : fileTextIcon()}
      </shadcn-attachment-media>
      <shadcn-attachment-content>
        <shadcn-attachment-title><bdi>${file.name}</bdi></shadcn-attachment-title>
      </shadcn-attachment-content>
      <shadcn-attachment-actions>
        <shadcn-attachment-action
          aria-label=${this.removeLabel.replace('{name}', () => file.name)}
          ?disabled=${this.isDisabled}
          @button-click=${this.stop}
          @click=${() => this.removeFile(index)}
          >${xIcon()}</shadcn-attachment-action
        >
      </shadcn-attachment-actions>
    </shadcn-attachment>`;
  }

  override render() {
    const replying = this.replying;
    return html`<shadcn-input-group exportparts="input-group">
        ${this.attached.length
          ? html`<shadcn-input-group-addon align="block-start" class="files">
              ${repeat(
                this.attached,
                (file) => file,
                (file, index) => this.renderFile(file, index),
              )}
            </shadcn-input-group-addon>`
          : nothing}
        <shadcn-input-group-textarea
          exportparts="textarea"
          aria-label=${this.label}
          placeholder=${this.placeholder}
          enterkeyhint="send"
          .maxlength=${this.maxlength}
          ?disabled=${this.isDisabled}
          @keydown=${this.handleKeyDown}
          @paste=${this.handlePaste}
          @textarea-change=${this.stop}
          @textarea-focus=${this.stop}
          @textarea-blur=${this.stop}
        ></shadcn-input-group-textarea>
        <shadcn-input-group-addon align="block-end">
          <slot name="attach">
            ${this.attachments
              ? html`<shadcn-input-group-button
                  class="round"
                  variant="outline"
                  size="icon-sm"
                  aria-label=${this.attachLabel}
                  ?disabled=${this.isDisabled}
                  @button-click=${this.stop}
                  @click=${this.openFileDialog}
                  >${plusIcon()}</shadcn-input-group-button
                >`
              : nothing}
          </slot>
          <div class="tools"><slot name="tools"></slot></div>
          <shadcn-input-group-button
            class="round send"
            variant="default"
            size="icon-sm"
            aria-label=${replying ? this.stopLabel : this.sendLabel}
            ?disabled=${this.isDisabled || (!replying && this.empty)}
            @button-click=${this.stop}
            @keydown=${this.handleSendKey}
            @click=${this.handleSendClick}
            >${this.status === 'pending'
              ? html`<shadcn-spinner decorative></shadcn-spinner>`
              : replying
                ? squareIcon()
                : arrowUpIcon()}</shadcn-input-group-button
          >
        </shadcn-input-group-addon>
      </shadcn-input-group>
      <input
        type="file"
        hidden
        accept=${this.accept || nothing}
        ?multiple=${this.multiple}
        @change=${this.handlePicked}
        @input=${this.stop}
        @click=${this.stop}
      />
      <div role="status" class="sr-only">${this.announcement}</div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-prompt-input': AiPromptInput;
  }
}
