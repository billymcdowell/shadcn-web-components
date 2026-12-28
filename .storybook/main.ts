import { existsSync } from 'node:fs';
import type { StorybookConfig } from '@storybook/web-components-vite';
import remarkGfm from 'remark-gfm';

const config: StorybookConfig & { title: string } = {
    title: 'shadcn Web Components',
    stories: ['../src/**/*.mdx', '../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
    // The published gallery loads the library from here. Locally it uses the source, and needs no build.
    staticDirs: [
        { from: '../examples', to: '/examples' },
        ...(existsSync('dist') ? [{ from: '../dist', to: '/dist' }] : []),
        // For coding agents, which cannot read a Storybook page.
        { from: '../llms.txt', to: '/llms.txt' },
        { from: '../custom-elements.json', to: '/custom-elements.json' },
        { from: '../registry', to: '/r' },
    ],
    addons: ['@storybook/addon-a11y', {
        name: '@storybook/addon-docs',
        options: {
            mdxPluginOptions: {
                mdxCompileOptions: {
                    remarkPlugins: [remarkGfm],
                },
            },
        },
    },],
    framework: {
        name: '@storybook/web-components-vite',
        options: {},
    },
    docs: {},

    storySorts: [
        {
            order: [
                'Getting Started',
                'Guides',
                [
                    'Coming from React',
                    'React',
                    'Vue',
                    'Svelte',
                    'Angular',
                    'Tailwind CSS',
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
    ],

    async viteFinal(config, { configType }) {
        config.base = configType === 'PRODUCTION' ? '/shadcn-web-components/' : '/';
        return config;
    },
};

export default config;
