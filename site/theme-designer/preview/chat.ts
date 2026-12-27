import { html, type TemplateResult } from 'lit';
import { ref } from 'lit/directives/ref.js';
import { icon } from './icons.js';
import { baseStyles, styleTag } from './styles.js';

const chatStyles = `
.pv-chat-frame {
  max-width: 54rem; height: 58rem; margin-inline: auto; overflow: hidden;
  border: 1px solid var(--border); border-radius: var(--radius-xl); background: var(--card); color: var(--card-foreground);
}
.pv-chat-frame shadcn-ai-chat { height: 100%; }
.pv-chat-head { display: flex; align-items: center; justify-content: space-between; gap: var(--spacing-3); min-width: 0; }
.pv-chat-head > div { min-width: 0; }
.pv-chat-title { font-family: var(--font-heading, var(--font-sans)); font-weight: var(--font-semibold); }
.pv-chat-turn { display: flex; flex-direction: column; gap: var(--spacing-3); font-size: var(--font-size-sm); line-height: var(--leading-relaxed); }
.pv-chat-turn p { margin: 0; }
.pv-chat-code { font-family: var(--font-mono); font-size: 0.9em; }
.pv-chat-ask { display: flex; flex-direction: column; gap: var(--spacing-2); }
`;

const sources = [
  { url: 'https://docs.example.com/builds/caching', title: 'How the build cache is keyed' },
  { url: 'https://docs.example.com/builds/images', title: 'Image optimization settings' },
  { url: 'https://status.example.com/history', title: 'Build times over the last 30 days' },
];

const models = [
  {
    name: 'Standard',
    models: [
      { id: 'quick', name: 'Quick' },
      { id: 'balanced', name: 'Balanced' },
    ],
  },
  { name: 'Careful', models: [{ id: 'deep', name: 'Deep' }] },
];

const suggestions = ['Apply the change', 'Show the slowest steps', 'Write a test for it', 'Explain the cache key'];

interface ModelSelector extends HTMLElement {
  models: unknown;
}

const setModels = (element?: Element) => {
  if (element) (element as ModelSelector).models = models;
};

const reply = html`<shadcn-ai-message>
    <shadcn-trace>
      <shadcn-ai-reasoning duration="9" open>Install takes 38s and compile takes 52s, both normal. Image optimization takes 3m 50s and reruns on every deploy, because its cache key includes the commit hash.</shadcn-ai-reasoning>
      <shadcn-ai-tool name="npm run build -- --profile" output="install     38s&#10;compile     52s&#10;images    230s&#10;upload      14s">
        <span slot="icon">${icon('terminal')}</span>
      </shadcn-ai-tool>
      <shadcn-ai-tool name="cat next.config.js" status="running"></shadcn-ai-tool>
      <shadcn-ai-sources .sources=${sources}></shadcn-ai-sources>
    </shadcn-trace>
    <p>The slow step is image optimization, at <strong>3m 50s</strong> of the 5m 14s total. Its cache key includes <code class="pv-chat-code">GIT_COMMIT</code>, so every deploy starts cold.</p>
    <p>Key it on the file contents instead:</p>
    <shadcn-code-block>
      <shadcn-code-block-header>
        <shadcn-code-block-title>${icon('file')}build/cache.js</shadcn-code-block-title>
        <shadcn-code-block-actions><shadcn-code-block-copy-button></shadcn-code-block-copy-button></shadcn-code-block-actions>
      </shadcn-code-block-header>
      <shadcn-code-block-content>
        <shadcn-code-block-line>export function cacheKey(file) {</shadcn-code-block-line>
        <shadcn-code-block-line variant="removed">  return hash(file.path + process.env.GIT_COMMIT)</shadcn-code-block-line>
        <shadcn-code-block-line variant="added">  return hash(file.path + file.contents)</shadcn-code-block-line>
        <shadcn-code-block-line>}</shadcn-code-block-line>
      </shadcn-code-block-content>
    </shadcn-code-block>
    <shadcn-ai-message-action slot="actions" label="Copy" copy></shadcn-ai-message-action>
    <shadcn-ai-message-action slot="actions" label="Good response" toggle group="feedback" value="like">${icon('check')}</shadcn-ai-message-action>
    <shadcn-ai-message-action slot="actions" label="Retry">${icon('upload')}</shadcn-ai-message-action>
</shadcn-ai-message>`;

/** Adds the turns as the person sends them, and answers with a short scripted reply. */
function wire(element?: Element): void {
  if (!element) return;
  const chat = element as HTMLElement & { status: string };
  const content = chat.querySelector('shadcn-message-scroller-content')!;
  let timer: number | undefined;
  let turn = 100;

  const add = (from: 'user' | 'assistant') => {
    const item = document.createElement('shadcn-message-scroller-item');
    item.setAttribute('message-id', String(turn++));
    if (from === 'user') item.setAttribute('scroll-anchor', '');
    const message = document.createElement('shadcn-ai-message');
    message.setAttribute('from', from);
    item.append(message);
    content.append(item);
    return message;
  };

  const end = () => {
    clearInterval(timer);
    content.querySelector('shadcn-ai-message[status]')?.removeAttribute('status');
    chat.status = '';
  };

  const send = (text: string) => {
    end();
    add('user').textContent = text;
    const answer = add('assistant');
    answer.setAttribute('status', 'running');
    chat.status = 'running';
    const words = 'Done. I changed the cache key and the next deploy should reuse the optimized images, which brings the build to about two minutes.'.split(' ');
    timer = window.setInterval(() => {
      if (!chat.isConnected) return end();
      answer.textContent += `${words.shift()} `;
      if (!words.length) end();
    }, 60);
  };

  chat.addEventListener('ai-prompt-input-submit', (event) => send((event as CustomEvent<{ text: string }>).detail.text));
  chat.addEventListener('ai-prompt-input-stop', end);
  chat.addEventListener('ai-suggestion-select', (event) => send((event as CustomEvent<{ value: string }>).detail.value));
}

export function renderChat(): TemplateResult {
  return html`${styleTag(baseStyles + chatStyles)}
    <div class="pv pv-chat">
      <div class="pv-page">
        <div class="pv-chat-frame">
          <shadcn-ai-chat ${ref(wire)} default-scroll-position="start" label="Conversation" placeholder="Ask the agent to change your code">
            <div slot="header" class="pv-chat-head">
              <div>
                <div class="pv-chat-title pv-truncate">Speed up the build</div>
                <div class="pv-muted pv-small pv-truncate">Started 4 minutes ago</div>
              </div>
              <shadcn-badge variant="secondary">Balanced</shadcn-badge>
            </div>
            <shadcn-message-scroller-content>
              <shadcn-message-scroller-item message-id="1" scroll-anchor>
                <shadcn-ai-message from="user">Our deploys take over five minutes. Can you find out why?</shadcn-ai-message>
              </shadcn-message-scroller-item>
              <shadcn-message-scroller-item message-id="2">${reply}</shadcn-message-scroller-item>
              <shadcn-message-scroller-item message-id="3">
                <div class="pv-chat-turn">
                  <shadcn-ai-tool name="npm run deploy" approval="requested" approval-description="It publishes to production."></shadcn-ai-tool>
                  <div class="pv-chat-ask">
                    <shadcn-ai-suggestion-group>
                      ${suggestions.map((text) => html`<shadcn-ai-suggestion>${text}</shadcn-ai-suggestion>`)}
                    </shadcn-ai-suggestion-group>
                  </div>
                </div>
              </shadcn-message-scroller-item>
            </shadcn-message-scroller-content>
            <shadcn-empty slot="empty">
              <shadcn-empty-header>
                <shadcn-empty-title>What should we build?</shadcn-empty-title>
                <shadcn-empty-description>The agent can read your code and make changes.</shadcn-empty-description>
              </shadcn-empty-header>
            </shadcn-empty>
            <shadcn-ai-prompt-input slot="input" name="message" placeholder="Ask the agent to change your code">
              <shadcn-ai-model-selector slot="tools" name="model" value="balanced" ${ref(setModels)}></shadcn-ai-model-selector>
            </shadcn-ai-prompt-input>
          </shadcn-ai-chat>
        </div>
      </div>
    </div>`;
}
