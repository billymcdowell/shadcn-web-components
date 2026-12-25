import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './code-block.js';

const meta: Meta = {
  title: 'Components/Code Block',
  component: 'shadcn-code-block',
  tags: ['autodocs'],
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'destructive'] },
    size: { control: 'inline-radio', options: ['default', 'sm'] },
    wrap: { control: 'boolean' },
    lineNumbers: { control: 'boolean' },
    language: { control: 'text' },
  },
  args: { variant: 'default', size: 'default', wrap: false, lineNumbers: true, language: 'ts' },
};

export default meta;
type Story = StoryObj;

const source = `export function useDebounce<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = React.useState(value)

  React.useEffect(() => {
    const timeout = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timeout)
  }, [value, delay])

  return debounced
}`;

export const Default: Story = {
  render: ({ variant, size, wrap, lineNumbers, language }) => html`
    <shadcn-code-block variant=${variant} size=${size} style="max-width: 28rem">
      <shadcn-code-block-header>
        <shadcn-code-block-title>hooks/use-debounce.ts</shadcn-code-block-title>
        <shadcn-code-block-actions>
          <shadcn-code-block-copy-button></shadcn-code-block-copy-button>
        </shadcn-code-block-actions>
      </shadcn-code-block-header>
      <shadcn-code-block-content
        .code=${source}
        language=${language}
        ?wrap=${wrap}
        ?line-numbers=${lineNumbers}
      ></shadcn-code-block-content>
    </shadcn-code-block>
  `,
};

export const Diff: Story = {
  render: () => html`
    <shadcn-code-block style="max-width: 28rem">
      <shadcn-code-block-content
        line-numbers
        removed-lines="2"
        added-lines="3"
        .code=${'const results = useSearch(query)\nconst results = useSearch(query)\nconst results = useSearch(debounced)'}
      ></shadcn-code-block-content>
    </shadcn-code-block>
  `,
};

export const Streaming: Story = {
  render: () => {
    const start = (event: Event) => {
      const content = (event.currentTarget as HTMLElement).parentElement!.querySelector('shadcn-code-block-content')!;
      let length = 0;
      const timer = setInterval(() => {
        length += 3;
        content.code = source.slice(0, length);
        if (length >= source.length || !content.isConnected) clearInterval(timer);
      }, 16);
    };
    return html`
      <div style="max-width: 28rem">
        <shadcn-button variant="outline" size="sm" @click=${start}>Replay</shadcn-button>
        <shadcn-code-block>
          <shadcn-code-block-content language="ts" .code=${source}></shadcn-code-block-content>
        </shadcn-code-block>
      </div>
    `;
  },
};
