import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../input/input.js';
import '../native-select/native-select.js';
import '../textarea/textarea.js';
import './field.js';

const meta: Meta = {
  title: 'Components/Field',
  component: 'shadcn-field',
  tags: ['autodocs'],
  argTypes: {
    orientation: { control: 'inline-radio', options: ['vertical', 'horizontal', 'responsive'] },
    invalid: { control: 'boolean' },
  },
  parameters: {
    docs: {
      description: {
        component: 'A control with its label, description and error, and the parts to lay out a form.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  args: { orientation: 'vertical', invalid: false },
  render: (args) => html`
    <div style="max-width: 24rem;">
      <shadcn-field orientation=${args.orientation} ?invalid=${args.invalid}>
        <shadcn-field-label>Username</shadcn-field-label>
        <shadcn-input placeholder="evilrabbit" aria-invalid=${args.invalid ? 'true' : 'false'}></shadcn-input>
        <shadcn-field-description>Shown on your profile.</shadcn-field-description>
      </shadcn-field>
    </div>
  `,
};

export const ShortForm: Story = {
  render: () => html`
    <div style="display: grid; gap: 1.5rem; max-width: 24rem;">
      <shadcn-field label="Email" helper="We will never share it." required>
        <shadcn-input type="email" required></shadcn-input>
      </shadcn-field>
      <shadcn-field label="Username" error="This username is taken.">
        <shadcn-input value="shadcn" aria-invalid="true"></shadcn-input>
      </shadcn-field>
      <shadcn-field label="Country">
        <shadcn-native-select>
          <option value="">Choose a country</option>
          <option value="gb">United Kingdom</option>
          <option value="us">United States</option>
        </shadcn-native-select>
      </shadcn-field>
    </div>
  `,
};

export const ErrorList: Story = {
  render: () => html`
    <div style="max-width: 24rem;">
      <shadcn-field data-invalid="true">
        <shadcn-field-label>Password</shadcn-field-label>
        <shadcn-input type="password" aria-invalid="true"></shadcn-input>
        <shadcn-field-error
          .errors=${[{ message: 'At least 8 characters.' }, { message: 'At least one digit.' }]}
        ></shadcn-field-error>
      </shadcn-field>
    </div>
  `,
};

export const FieldSetOfChoices: Story = {
  render: () => html`
    <shadcn-field-set style="max-width: 24rem;">
      <shadcn-field-legend variant="label">Show on the desktop</shadcn-field-legend>
      <shadcn-field-description>Choose what appears there.</shadcn-field-description>
      <shadcn-field-group data-slot="checkbox-group">
        <shadcn-field orientation="horizontal">
          <input type="checkbox" id="story-disks" checked />
          <shadcn-field-label for="story-disks">Hard disks</shadcn-field-label>
        </shadcn-field>
        <shadcn-field orientation="horizontal">
          <input type="checkbox" id="story-servers" />
          <shadcn-field-label for="story-servers">Connected servers</shadcn-field-label>
        </shadcn-field>
      </shadcn-field-group>
    </shadcn-field-set>
  `,
};

export const ChoiceCards: Story = {
  render: () => html`
    <shadcn-field-set style="max-width: 24rem;">
      <shadcn-field-legend variant="label">Compute environment</shadcn-field-legend>
      <shadcn-field-group data-slot="checkbox-group">
        ${[
          ['kubernetes', 'Kubernetes', 'Run GPU workloads on a cluster.'],
          ['vm', 'Virtual machine', 'Run them on a single host.'],
        ].map(
          ([value, title, description], index) => html`
            <shadcn-field-label for="story-${value}">
              <shadcn-field orientation="horizontal">
                <shadcn-field-content>
                  <shadcn-field-title>${title}</shadcn-field-title>
                  <shadcn-field-description>${description}</shadcn-field-description>
                </shadcn-field-content>
                <input type="radio" name="environment" id="story-${value}" value=${value!} ?checked=${index === 0} />
              </shadcn-field>
            </shadcn-field-label>
          `,
        )}
      </shadcn-field-group>
    </shadcn-field-set>
  `,
};

export const Responsive: Story = {
  render: () => html`
    <shadcn-field-group style="max-width: 40rem;">
      <shadcn-field orientation="responsive">
        <shadcn-field-content>
          <shadcn-field-label>Name</shadcn-field-label>
          <shadcn-field-description>Side by side when there is room.</shadcn-field-description>
        </shadcn-field-content>
        <shadcn-input></shadcn-input>
      </shadcn-field>
      <shadcn-field-separator>And</shadcn-field-separator>
      <shadcn-field orientation="responsive">
        <shadcn-field-label>Message</shadcn-field-label>
        <shadcn-textarea></shadcn-textarea>
      </shadcn-field>
    </shadcn-field-group>
  `,
};
