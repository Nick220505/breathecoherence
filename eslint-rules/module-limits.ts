import path from 'node:path';

import type { Rule } from 'eslint';
import type { Node } from 'estree';

/** Each layer may import only the ones before it. */
const LAYERS = [
  'schema',
  'validators',
  'types',
  'mappers',
  'repository',
  'service',
];
const MODULE_FILE_PATTERN = /(?:^|\/)src\/features\/([^/]+)\/(.+?)(?:\.tsx?)?$/;
const FILES_FREE_OF_LIMITS = ['service.test', 'repository.database.test'];

interface ModuleFile {
  moduleName: string;
  file: string;
}

const getModuleFile = (filePath: string): ModuleFile | undefined => {
  const [, moduleName, file] = MODULE_FILE_PATTERN.exec(filePath) ?? [];
  return moduleName && file ? { moduleName, file } : undefined;
};

const resolveImport = (importPath: string, filename: string): string => {
  if (importPath.startsWith('@/')) return `src/${importPath.slice(2)}`;
  return importPath.startsWith('.')
    ? path.posix.join(path.posix.dirname(filename), importPath)
    : importPath;
};

export const moduleLimits: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Keep the repository of a module inside its own service, and its layers in one direction.',
    },
    messages: {
      repositoryOutsideService:
        'Only services may import repositories. Add a service method and call that instead.',
      repositoryOfAnotherModule:
        'Only the service of `{{moduleName}}` may import its repository. Call `{{moduleName}}/service` instead.',
      layerAbove:
        '`{{file}}.ts` may not import `{{importedFile}}.ts`. The layers go in one direction: schema, validators, types, mappers, repository, service.',
    },
    schema: [],
  },
  create: (context) => {
    const filename = context.filename.replaceAll('\\', '/');
    const current = getModuleFile(filename);
    if (current && FILES_FREE_OF_LIMITS.includes(current.file)) return {};

    const checkImport = (node: Node, importPath: unknown) => {
      if (typeof importPath !== 'string') return;

      const imported = getModuleFile(resolveImport(importPath, filename));
      if (!imported) return;

      const { moduleName, file: importedFile } = imported;
      const isOwnModule = moduleName === current?.moduleName;
      if (importedFile === 'repository' && current?.file !== 'service') {
        context.report({ node, messageId: 'repositoryOutsideService' });
        return;
      }
      if (importedFile === 'repository' && !isOwnModule) {
        context.report({
          node,
          messageId: 'repositoryOfAnotherModule',
          data: { moduleName },
        });
        return;
      }

      const layer = LAYERS.indexOf(current?.file ?? '');
      if (isOwnModule && layer >= 0 && LAYERS.indexOf(importedFile) > layer)
        context.report({
          node,
          messageId: 'layerAbove',
          data: { file: current.file, importedFile },
        });
    };

    return {
      ImportDeclaration: (node) => checkImport(node, node.source.value),
      ExportNamedDeclaration: (node) => checkImport(node, node.source?.value),
      ExportAllDeclaration: (node) => checkImport(node, node.source.value),
      ImportExpression: (node) => {
        if (node.source.type === 'Literal')
          checkImport(node, node.source.value);
      },
    };
  },
};
