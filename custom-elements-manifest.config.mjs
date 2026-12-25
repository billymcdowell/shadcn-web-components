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
        {
            // A base class that builds an event's name is listed as firing an event
            // without one. The elements built on it document theirs with `@fires`.
            name: 'named-events',
            packageLinkPhase({ customElementsManifest }) {
                for (const declaration of customElementsManifest.modules.flatMap((module) => module.declarations ?? [])) {
                    if (declaration.events) declaration.events = declaration.events.filter((event) => event.name);
                }
            },
        },
    ],
};
