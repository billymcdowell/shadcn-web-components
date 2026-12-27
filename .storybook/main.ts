import type { StorybookConfig } from '@storybook/web-components-vite';
import remarkGfm from 'remark-gfm';

const config: StorybookConfig = {
    stories: ['../src/**/*.mdx', '../src/**/*.stories.@(js|jsx|mjs|ts|tsx)', '../site/theme-designer/*.stories.ts'],
    staticDirs: [{ from: '../examples', to: '/examples' }, { from: '../site/static', to: '/' }],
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
