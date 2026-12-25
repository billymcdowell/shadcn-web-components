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
