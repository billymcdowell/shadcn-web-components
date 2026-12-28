import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/index.js';
import './index.js';
import { createToastManager, type ToastFunction, type ToastPosition } from './index.js';

interface Args {
  position: ToastPosition;
  timeout: number;
  limit: number;
  expand: boolean;
  richColors: boolean;
  closeButton: boolean;
}

const meta: Meta<Args> = {
  title: 'Components/Toast',
  component: 'shadcn-toaster',
  tags: ['autodocs'],
  argTypes: {
    position: {
      control: 'select',
      options: ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'],
    },
    timeout: { control: 'number' },
    limit: { control: 'number' },
    expand: { control: 'boolean' },
    richColors: { control: 'boolean' },
    closeButton: { control: 'boolean' },
  },
  args: { position: 'bottom-right', timeout: 5000, limit: 3, expand: false, richColors: false, closeButton: true },
};

export default meta;
type Story = StoryObj<Args>;

const wrapper = 'display:flex;flex-wrap:wrap;align-items:start;gap:.5rem;padding:2rem;min-height:14rem';

/** Each story has toasts of its own, so that several stories on a page do not share them. */
function story(buttons: (toast: ToastFunction) => [string, () => void][]): Story['render'] {
  const toast = createToastManager();
  return (args) => html`
    <div style=${wrapper}>
      ${buttons(toast).map(([label, show]) => html`<shadcn-button variant="outline" @click=${show}>${label}</shadcn-button>`)}
    </div>
    <shadcn-toaster
      .manager=${toast}
      position=${args.position}
      timeout=${args.timeout}
      limit=${args.limit}
      ?expand=${args.expand}
      ?rich-colors=${args.richColors}
      close-button=${args.closeButton ? '' : 'false'}
    ></shadcn-toaster>
  `;
}

export const Default: Story = {
  render: story((toast) => [
    ['Show toast', () => toast('Event created', { description: 'Sunday, December 3 at 9:00 AM' })],
  ]),
};

export const Types: Story = {
  args: { richColors: true },
  render: story((toast) => [
    ['Default', () => toast.add({ description: 'Event has been created.' })],
    ['Success', () => toast.success('Event has been created.')],
    ['Info', () => toast.info('Arrive 10 minutes before the event.')],
    ['Warning', () => toast.warning('The event cannot start before 8:00 AM.')],
    ['Error', () => toast.error('The event could not be created.')],
  ]),
};

export const Action: Story = {
  render: story((toast) => [
    [
      'Toast with an action',
      () => {
        const id = toast.add({ title: 'Event created', actionProps: { children: 'Undo', onClick: () => toast.close(id) } });
      },
    ],
  ]),
};

export const PromiseToast: Story = {
  render: story((toast) => [
    [
      'Create event',
      () =>
        toast.promise(new Promise<string>((resolve) => window.setTimeout(() => resolve('Event'), 2000)), {
          loading: 'Creating event…',
          success: (name) => `${name} created.`,
          error: 'Could not create event.',
        }),
    ],
  ]),
};

export const Parts: Story = {
  render: () => html`
    <shadcn-toast type="success" style="max-width: 24rem">
      <shadcn-toast-content>
        <shadcn-toast-title>Saved</shadcn-toast-title>
        <shadcn-toast-description>All changes are stored.</shadcn-toast-description>
        <shadcn-toast-action>Undo</shadcn-toast-action>
        <shadcn-toast-close></shadcn-toast-close>
      </shadcn-toast-content>
    </shadcn-toast>
  `,
};
