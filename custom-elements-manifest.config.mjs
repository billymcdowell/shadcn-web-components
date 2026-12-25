export default {
    globs: ['src/**/*.ts'],
    exclude: [
        'src/**/*.stories.ts',
        'src/**/*.test.ts',
        // Its `customElements.define(tag, …)` would be listed as an element called "tag".
        'src/components/_internal/define.ts',
    ],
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
