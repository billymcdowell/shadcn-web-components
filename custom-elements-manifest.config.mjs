export default {
    globs: ['src/**/*.ts'],
    exclude: ['src/**/*.stories.ts', 'src/**/*.test.ts'],
    outdir: '.',
    litelement: true,
    plugins: [
        {
            // The analyzer lists modules in the order they finish reading, which
            // changes between runs. Generated docs must not.
            name: 'stable-module-order',
            packageLinkPhase({ customElementsManifest }) {
                customElementsManifest.modules.sort((a, b) => a.path.localeCompare(b.path));
            },
        },
    ],
};
