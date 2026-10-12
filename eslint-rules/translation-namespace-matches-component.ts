import type { Rule } from 'eslint';
import type { CallExpression, Node } from 'estree';

interface TranslationCall {
  node: CallExpression;
  namespace: string | null | undefined;
  enclosingComponentName: string | undefined;
}

const translationFunctions = new Set(['useTranslations', 'getTranslations']);

const isComponentName = (name: string) => /^[A-Z]/.test(name);

const getFunctionName = (
  node: Node,
  parent: Node | null | undefined,
): string | undefined => {
  if (node.type === 'FunctionDeclaration') return node.id?.name;

  const isFunctionExpression =
    node.type === 'ArrowFunctionExpression' ||
    node.type === 'FunctionExpression';

  if (
    isFunctionExpression &&
    parent?.type === 'VariableDeclarator' &&
    parent.id.type === 'Identifier'
  ) {
    return parent.id.name;
  }

  return undefined;
};

const getNamespace = (
  argument: Node | undefined,
): string | null | undefined => {
  if (!argument) return undefined;

  if (argument.type === 'Literal' && typeof argument.value === 'string') {
    return argument.value;
  }

  if (argument.type === 'ObjectExpression') {
    const namespaceProperty = argument.properties.find(
      (property) =>
        property.type === 'Property' &&
        property.key.type === 'Identifier' &&
        property.key.name === 'namespace',
    );

    if (!namespaceProperty) return undefined;

    if (
      namespaceProperty.type === 'Property' &&
      namespaceProperty.value.type === 'Literal' &&
      typeof namespaceProperty.value.value === 'string'
    ) {
      return namespaceProperty.value.value;
    }
  }

  return null;
};

const matchesComponent = (namespace: string, componentName: string) =>
  namespace === componentName || namespace.startsWith(`${componentName}.`);

export const translationNamespaceMatchesComponent: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require the useTranslations / getTranslations namespace to match the name of the component that calls it',
    },
    schema: [],
    messages: {
      mismatch:
        "Translation namespace '{{namespace}}' must match the component name '{{componentName}}'.",
      missing:
        "Pass the component name '{{componentName}}' as the translation namespace.",
      dynamic:
        'Translation namespaces must be string literals so they can be checked against the component name.',
    },
  },

  create(context) {
    const fileComponentNames: string[] = [];
    const translationCalls: TranslationCall[] = [];

    const collectComponentName = (node: Rule.Node) => {
      const name = getFunctionName(node, node.parent);
      if (name && isComponentName(name)) fileComponentNames.push(name);
    };

    return {
      FunctionDeclaration: collectComponentName,
      ArrowFunctionExpression: collectComponentName,
      FunctionExpression: collectComponentName,

      CallExpression(node) {
        if (node.callee.type !== 'Identifier') return;
        if (!translationFunctions.has(node.callee.name)) return;

        const enclosingComponentName = context.sourceCode
          .getAncestors(node)
          .map((ancestor, index, ancestors) =>
            getFunctionName(ancestor, ancestors[index - 1]),
          )
          .reverse()
          .find((name) => name !== undefined && isComponentName(name));

        const [firstArgument] = node.arguments;

        translationCalls.push({
          node,
          namespace: getNamespace(firstArgument),
          enclosingComponentName,
        });
      },

      'Program:exit'() {
        for (const call of translationCalls) {
          const candidateNames = call.enclosingComponentName
            ? [call.enclosingComponentName]
            : fileComponentNames;
          const [componentName = 'the component'] = candidateNames;
          const { node, namespace } = call;

          if (namespace === undefined) {
            context.report({
              node,
              messageId: 'missing',
              data: { componentName },
            });
            continue;
          }

          if (namespace === null) {
            context.report({ node, messageId: 'dynamic' });
            continue;
          }

          const isMatch = candidateNames.some((name) =>
            matchesComponent(namespace, name),
          );

          if (!isMatch) {
            context.report({
              node,
              messageId: 'mismatch',
              data: { namespace, componentName },
            });
          }
        }
      },
    };
  },
};
