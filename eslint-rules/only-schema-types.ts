import type { Rule } from 'eslint';
import type { ImportDeclaration } from 'estree';

const SCHEMA_PATTERN = /(?:^|\/)schema(?:\.ts)?$/;

const hasImportKind = (node: object): node is { importKind: string } =>
  'importKind' in node;

const isType = (node: object) =>
  hasImportKind(node) && node.importKind === 'type';

const importsOnlyTypes = (node: ImportDeclaration) =>
  isType(node) || (node.specifiers.length > 0 && node.specifiers.every(isType));

export const onlySchemaTypes: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Keep the tables out of the browser: only the database layer may import more than their types.',
    },
    messages: {
      schemaValue:
        'Import only types from a schema. A value brings Drizzle and every related table with it, even to the browser. Keep the value in `constants.ts` and let `schema.ts` import it.',
    },
    schema: [],
  },
  create: (context) => ({
    ImportDeclaration: (node) => {
      if (
        typeof node.source.value === 'string' &&
        SCHEMA_PATTERN.test(node.source.value) &&
        !importsOnlyTypes(node)
      )
        context.report({ node, messageId: 'schemaValue' });
    },
  }),
};
