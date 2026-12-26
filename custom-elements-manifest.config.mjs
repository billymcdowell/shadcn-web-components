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
            // without one, or one called after the variable. The elements built on
            // it document theirs with `@fires`, and a dialog that names its own
            // open event never fires the one of Dialog.
            name: 'named-events',
            packageLinkPhase({ customElementsManifest }) {
                for (const declaration of customElementsManifest.modules.flatMap((module) => module.declarations ?? [])) {
                    if (!declaration.events) continue;
                    const renamed = declaration.events.some((event) => !event.inheritedFrom && event.name?.endsWith('-open-change'));
                    declaration.events = declaration.events.filter(
                        (event) => event.name && !['name', 'type'].includes(event.name) && !(renamed && event.name === 'dialog-open-change' && event.inheritedFrom),
                    );
                }
            },
        },
        constructorDefaults(),
        namedValues(),
        {
            // The rest is the library's own business, and was 40% of the file.
            name: 'public-members',
            packageLinkPhase({ customElementsManifest }) {
                for (const declaration of customElementsManifest.modules.flatMap((module) => module.declarations ?? [])) {
                    declaration.members = declaration.members?.filter(({ privacy }) => !privacy || privacy === 'public');
                }
            },
        },
    ],
};

// An element that changes an inherited default does it in its constructor, with
// `this.variant = 'ghost'`. The analyzer would list the base class's value.
function constructorDefaults() {
    const assigned = new Map();
    return {
        name: 'constructor-defaults',
        analyzePhase({ ts, node }) {
            if (!ts.isClassDeclaration(node) || !node.name) return;
            const body = node.members.find((member) => ts.isConstructorDeclaration(member))?.body;
            for (const statement of body?.statements ?? []) {
                const expression = ts.isExpressionStatement(statement) && statement.expression;
                if (!expression || !ts.isBinaryExpression(expression) || expression.operatorToken.kind !== ts.SyntaxKind.EqualsToken) continue;
                const { left, right } = expression;
                if (!ts.isPropertyAccessExpression(left) || left.expression.kind !== ts.SyntaxKind.ThisKeyword) continue;
                const literal = ts.isStringLiteral(right) || ts.isNumericLiteral(right) || [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword].includes(right.kind);
                if (!literal) continue;
                const name = node.name.getText();
                if (!assigned.has(name)) assigned.set(name, new Map());
                assigned.get(name).set(left.name.getText(), right.getText());
            }
        },
        packageLinkPhase({ customElementsManifest }) {
            const declarations = customElementsManifest.modules.flatMap((module) => module.declarations ?? []);
            const byName = new Map(declarations.map((declaration) => [declaration.name, declaration]));
            for (const declaration of declarations) {
                const defaults = new Map();
                // The nearest class wins.
                for (let each = declaration; each; each = byName.get(each.superclass?.name)) {
                    for (const [field, value] of assigned.get(each.name) ?? []) if (!defaults.has(field)) defaults.set(field, value);
                }
                if (!defaults.size) continue;
                const apply = (item, field) => (item.default !== undefined && defaults.has(field) ? { ...item, default: defaults.get(field) } : item);
                if (declaration.members) declaration.members = declaration.members.map((member) => apply(member, member.name));
                if (declaration.attributes) declaration.attributes = declaration.attributes.map((attribute) => apply(attribute, attribute.fieldName));
            }
        },
    };
}

// `variant: ButtonVariant` tells a reader, an editor or an agent nothing about what
// to write. Where a type is a name for a set of strings, the set takes its place.
function namedValues() {
    const byModule = new Map();
    return {
        name: 'named-values',
        analyzePhase({ ts, node, moduleDoc }) {
            if (!ts.isTypeAliasDeclaration(node)) return;
            if (!byModule.has(moduleDoc.path)) byModule.set(moduleDoc.path, new Map());
            byModule.get(moduleDoc.path).set(node.name.getText(), ts.isUnionTypeNode(node.type) ? node.type.types.map((type) => type.getText()) : [node.type.getText()]);
        },
        packageLinkPhase({ customElementsManifest }) {
            // A name that two files use for different things is only known in those files.
            const find = (name, path) => {
                const files = byModule.get(path)?.has(name) ? [path] : [...byModule.keys()].filter((each) => byModule.get(each).has(name));
                const [found, ...others] = files.map((each) => ({ path: each, types: byModule.get(each).get(name) }));
                return others.every(({ types }) => String([...types].sort()) === String([...found.types].sort())) ? found : undefined;
            };
            const valuesOf = (name, path) => {
                const found = find(name, path);
                const values = found?.types.flatMap((type) => (/^'[^']*'$/.test(type) ? [type] : /^\w+$/.test(type) ? valuesOf(type, found.path) : [undefined]));
                return values?.every(Boolean) ? values : [undefined];
            };
            const expand = (item, path) => {
                const parts = item.type?.text.split(' | ');
                if (!parts?.some((part) => /^[A-Z]\w*$/.test(part))) return;
                const from = item.inheritedFrom?.module ?? path;
                item.type.text = [...new Set(parts.flatMap((part) => {
                    const values = /^[A-Z]\w*$/.test(part) ? valuesOf(part, from) : [undefined];
                    return values.every(Boolean) ? values : [part];
                }))].join(' | ');
            };
            for (const { path, declarations = [] } of customElementsManifest.modules) {
                for (const { attributes = [], members = [] } of declarations) {
                    for (const item of new Set([...attributes, ...members])) expand(item, path);
                }
            }
        },
    };
}
