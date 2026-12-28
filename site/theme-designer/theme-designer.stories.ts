import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { useArgs } from 'storybook/preview-api';
import { Designer as DesignerElement } from './app.js';

interface Args {
  theme: string;
}

const meta = {
  title: 'Theme Designer',
  tags: ['!autodocs'],
  parameters: {
    layout: 'fullscreen',
    // It has its own tools: nothing here to control or log.
    controls: { disable: true },
    actions: { disable: true },
    docs: { description: { story: 'Design a theme from your own colors, fonts and radius, then run one command to put it in your project.' } },
  },
  args: { theme: '' },
  argTypes: { theme: { control: 'text', description: 'The code of the design. It is also in the address, so a link keeps the design.' } },
} satisfies Meta<Args>;
export default meta;

export const Designer: StoryObj<Args> = {
  // The same as the component's name, so the sidebar shows one entry with no child.
  name: 'Theme Designer',
  render: (args) => {
    // The page is a docs tool, not part of the package, so the build would drop a bare import of it.
    if (!customElements.get(DesignerElement.tag)) throw new Error('The theme designer did not register.');
    const [, updateArgs] = useArgs<Args>();
    return html`<theme-designer-app .code=${args.theme} @code-change=${(event: CustomEvent<string>) => updateArgs({ theme: event.detail })}></theme-designer-app>`;
  },
};
