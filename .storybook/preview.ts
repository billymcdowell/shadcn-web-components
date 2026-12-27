import type { Preview } from '@storybook/web-components-vite';

// Import design tokens
import '../src/styles/tokens.css';
import '../src/styles/reset.css';
import '../src/styles/utilities.css';

const preview: Preview = {
    decorators: [
        (story, { globals }) => {
            document.documentElement.dataset.theme = globals.theme === 'dark' ? 'dark' : 'light';

            return story();
        },
    ],

    globalTypes: {
        theme: {
            description: 'Light or dark',
            toolbar: {
                title: 'Theme',
                icon: 'contrast',
                items: [
                    { value: 'light', title: 'Light', icon: 'sun' },
                    { value: 'dark', title: 'Dark', icon: 'moon' },
                ],
                dynamicTitle: true,
            },
        },
    },

    parameters: {
        controls: {
            matchers: {
                color: /(background|color)$/i,
                date: /Date$/i,
            },
        },
        // The theme paints the background; a second background control would fight it.
        backgrounds: {
            disable: true,
        },
        docs: {
            toc: true,
        },
        options: {
            storySort: {
                order: [
                    'Getting Started',
                    'Theme Designer',
                    'Guides',
                    [
                        'React',
                        'Vue',
                        'Svelte',
                        'Angular',
                        'Theming',
                        'Server rendering',
                        'Accessibility',
                        'AI elements',
                        'Migrating to 0.3',
                    ],
                    'Component Status',
                    'Components',
                    'AI',
                    'Examples',
                    '*',
                    'Component Guides',
                    ['Overview'],
                    'AI Element Guides',
                ],
            },
        },
    },

    tags: ['autodocs'],

    initialGlobals: {
        theme: 'light',
    },
};

export default preview;
