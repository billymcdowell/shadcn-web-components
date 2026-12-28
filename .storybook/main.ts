import { existsSync } from 'node:fs';
import type { StorybookConfig } from '@storybook/web-components-vite';
import remarkGfm from 'remark-gfm';

const config: StorybookConfig & { title: string } = {
    title: 'shadcn Web Components',
    stories: ['../src/**/*.mdx', '../src/**/*.stories.@(js|jsx|mjs|ts|tsx)', '../site/theme-designer/*.stories.ts'],
    // The published gallery loads the library from here. Locally it uses the source, and needs no build.
    staticDirs: [
        { from: '../examples', to: '/examples' },
        ...(existsSync('dist') ? [{ from: '../dist', to: '/dist' }] : []),
        // For coding agents, which cannot read a Storybook page.
        { from: '../llms.txt', to: '/llms.txt' },
        { from: '../custom-elements.json', to: '/custom-elements.json' },
        { from: '../registry', to: '/r' },
        // The short address of the theme designer.
        { from: '../site/static', to: '/' },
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
                'Theme Designer',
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
        // The package says only its own components have side effects, so a production build drops the
        // designer's bare imports (`import './panel.js'`) and its elements are never defined.
        config.plugins = [
            ...(config.plugins ?? []),
            {
                name: 'theme-designer-side-effects',
                enforce: 'pre',
                async resolveId(source, importer, options) {
                    const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
                    return resolved && resolved.id.includes('/site/theme-designer/') ? { ...resolved, moduleSideEffects: true } : resolved;
                },
            },
        ];
        return config;
    },
};

export default config;
