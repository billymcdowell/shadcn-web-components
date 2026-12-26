import { existsSync } from 'node:fs';
import type { StorybookConfig } from '@storybook/web-components-vite';
import remarkGfm from 'remark-gfm';

const config: StorybookConfig = {
    stories: ['../src/**/*.mdx', '../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
    // The published gallery loads the library from here. Locally it uses the source, and needs no build.
    staticDirs: [
        { from: '../examples', to: '/examples' },
        ...(existsSync('dist') ? [{ from: '../dist', to: '/dist' }] : []),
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

    async viteFinal(config, { configType }) {
        config.base = configType === 'PRODUCTION' ? '/shadcn-web-components/' : '/';
        return config;
    },
};

export default config;
